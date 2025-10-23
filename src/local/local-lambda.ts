// Local Lambda function implementations with mocked AWS services
import { APIGatewayProxyEvent, APIGatewayProxyResult, S3Event, SNSEvent } from 'aws-lambda';
import { MockBedrock, MockDynamoDB, MockS3, MockSNS, MockTranscribe } from './mock-aws-services';

// Mock environment variables
process.env.MEETING_STATE_TABLE = 'mock-meeting-state';
process.env.ARTIFACTS_TABLE = 'mock-artifacts';
process.env.RAW_RECORDINGS_BUCKET = 'mock-raw-recordings';
process.env.CURATED_DATA_BUCKET = 'mock-curated-data';
process.env.NOTIFICATION_TOPIC_ARN = 'arn:aws:sns:ca-central-1:123456789012:mock-topic';
process.env.ENCRYPTION_KEY_ID = 'mock-key-id';
process.env.BEDROCK_MODEL_ID = 'anthropic.claude-3-sonnet-20240229-v1:0';

// Local webhook handler
export const localWebhookHandler = async (
  event: APIGatewayProxyEvent
): Promise<APIGatewayProxyResult> => {
  console.log('🔔 Local webhook received:', JSON.stringify(event, null, 2));

  try {
    const body = JSON.parse(event.body || '{}');
    
    // Handle webhook validation
    if (body.validationToken) {
      console.log('✅ Webhook validation request');
      return {
        statusCode: 200,
        body: body.validationToken,
        headers: { 'Content-Type': 'text/plain' },
      };
    }

    // Process webhook notifications
    if (body.value && Array.isArray(body.value)) {
      for (const notification of body.value) {
        await processLocalNotification(notification);
      }
    }

    return {
      statusCode: 200,
      body: JSON.stringify({ message: 'Webhook processed successfully' }),
    };
  } catch (error) {
    console.error('❌ Webhook error:', error);
    return {
      statusCode: 500,
      body: JSON.stringify({ 
        error: 'Internal server error',
        message: error instanceof Error ? error.message : 'Unknown error'
      }),
    };
  }
};

// Local download handler
export const localDownloadHandler = async (event: S3Event): Promise<void> => {
  console.log('📥 Local download event received:', JSON.stringify(event, null, 2));

  for (const record of event.Records) {
    await processLocalS3Record(record);
  }
};

// Local agent handler
export const localAgentHandler = async (event: SNSEvent): Promise<void> => {
  console.log('🤖 Local agent event received:', JSON.stringify(event, null, 2));

  for (const record of event.Records) {
    await processLocalAgentMessage(record);
  }
};

// Helper functions
async function processLocalNotification(notification: any): Promise<void> {
  console.log('📋 Processing notification:', JSON.stringify(notification, null, 2));

  const meetingId = `local-${Date.now()}`;
  
  // Store in mock DynamoDB
  await MockDynamoDB.put({
    TableName: process.env.MEETING_STATE_TABLE!,
    Item: {
      meetingId,
      timestamp: Date.now(),
      status: 'webhook_received',
      driveId: 'mock-drive-id',
      itemId: 'mock-item-id',
      resourceUrl: notification.resource,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
  });

  // Publish to mock SNS
  await MockSNS.publish({
    TopicArn: process.env.NOTIFICATION_TOPIC_ARN!,
    Message: JSON.stringify({
      meetingId,
      action: 'webhook_received',
      driveId: 'mock-drive-id',
      itemId: 'mock-item-id',
      resourceUrl: notification.resource,
    }),
    Subject: 'EchoNote: New meeting recording detected',
  });

  console.log(`✅ Meeting ${meetingId} queued for processing`);
}

async function processLocalS3Record(record: any): Promise<void> {
  console.log('📁 Processing S3 record:', record.s3.object.key);

  const meetingId = `local-${Date.now()}`;
  const recordingKey = `recordings/${meetingId}/original-recording.mp4`;

  // Mock file download
  const mockFileContent = Buffer.from('Mock video file content');
  
  // Upload to mock S3
  await MockS3.putObject({
    Bucket: process.env.CURATED_DATA_BUCKET!,
    Key: recordingKey,
    Body: mockFileContent,
    ContentType: 'video/mp4',
  });

  // Update mock DynamoDB
  await MockDynamoDB.update({
    TableName: process.env.MEETING_STATE_TABLE!,
    Key: { meetingId, timestamp: Date.now() },
    UpdateExpression: 'SET #status = :status, #recordingKey = :recordingKey, #fileSize = :fileSize, #updatedAt = :updatedAt',
    ExpressionAttributeNames: {
      '#status': 'status',
      '#recordingKey': 'recordingKey',
      '#fileSize': 'fileSize',
      '#updatedAt': 'updatedAt',
    },
    ExpressionAttributeValues: {
      ':status': 'recording_downloaded',
      ':recordingKey': recordingKey,
      ':fileSize': mockFileContent.length,
      ':updatedAt': new Date().toISOString(),
    },
  });

  // Store artifact
  await MockDynamoDB.put({
    TableName: process.env.ARTIFACTS_TABLE!,
    Item: {
      meetingId,
      artifactType: 'original_recording',
      s3Key: recordingKey,
      fileSize: mockFileContent.length,
      contentType: 'video/mp4',
      createdAt: new Date().toISOString(),
    },
  });

  // Publish to mock SNS
  await MockSNS.publish({
    TopicArn: process.env.NOTIFICATION_TOPIC_ARN!,
    Message: JSON.stringify({
      meetingId,
      action: 'recording_ready',
      recordingKey,
      fileSize: mockFileContent.length,
    }),
    Subject: 'EchoNote: Recording ready for processing',
  });

  console.log(`✅ Meeting ${meetingId} recording processed`);
}

async function processLocalAgentMessage(record: any): Promise<void> {
  const message = JSON.parse(record.Sns.Message);
  const { meetingId, action } = message;

  console.log(`🤖 Processing agent message for meeting ${meetingId}, action: ${action}`);

  try {
    // Update meeting state
    await MockDynamoDB.update({
      TableName: process.env.MEETING_STATE_TABLE!,
      Key: { meetingId, timestamp: Date.now() },
      UpdateExpression: 'SET #status = :status, #updatedAt = :updatedAt',
      ExpressionAttributeNames: {
        '#status': 'status',
        '#updatedAt': 'updatedAt',
      },
      ExpressionAttributeValues: {
        ':status': 'ai_processing_started',
        ':updatedAt': new Date().toISOString(),
      },
    });

    // Execute AI processing pipeline
    const results = await executeLocalAIProcessingPipeline(meetingId, message);

    // Update final status
    await MockDynamoDB.update({
      TableName: process.env.MEETING_STATE_TABLE!,
      Key: { meetingId, timestamp: Date.now() },
      UpdateExpression: 'SET #status = :status, #results = :results, #updatedAt = :updatedAt',
      ExpressionAttributeNames: {
        '#status': 'status',
        '#results': 'results',
        '#updatedAt': 'updatedAt',
      },
      ExpressionAttributeValues: {
        ':status': 'ai_processing_completed',
        ':results': JSON.stringify(results),
        ':updatedAt': new Date().toISOString(),
      },
    });

    console.log(`✅ AI processing completed for meeting ${meetingId}`);
    console.log('📊 Results:', JSON.stringify(results, null, 2));

  } catch (error) {
    console.error(`❌ Error processing meeting ${meetingId}:`, error);
  }
}

async function executeLocalAIProcessingPipeline(meetingId: string, message: any): Promise<any> {
  const results: any = {};

  try {
    // Step 1: Start transcription
    console.log('🎙️ Step 1: Starting transcription...');
    const transcriptionResult = await MockTranscribe.startTranscriptionJob({
      TranscriptionJobName: `local-${meetingId}-${Date.now()}`,
      Media: { MediaFileUri: `s3://mock-bucket/${message.recordingKey}` },
      MediaFormat: 'mp4',
      LanguageCode: 'en-US',
    });
    results.transcription = transcriptionResult;

    // Step 2: Wait and get transcription result
    console.log('⏳ Step 2: Waiting for transcription...');
    await new Promise(resolve => setTimeout(resolve, 2000)); // 2 second delay

    const transcriptResult = await MockTranscribe.getTranscriptionJob({
      TranscriptionJobName: transcriptionResult.TranscriptionJob.TranscriptionJobName,
    });
    results.transcript = transcriptResult;

    // Step 3: Generate notes
    console.log('📝 Step 3: Generating notes...');
    const mockTranscript = {
      results: {
        transcripts: [{
          transcript: "This is a mock meeting transcript. We discussed project updates, timeline changes, and resource allocation. Key decisions were made about the budget and next steps."
        }]
      }
    };

    const notesResult = await MockBedrock.invokeModel({
      modelId: process.env.BEDROCK_MODEL_ID!,
      body: JSON.stringify({
        anthropic_version: 'bedrock-2023-05-31',
        max_tokens: 4000,
        messages: [{
          role: 'user',
          content: `Please analyze this meeting transcript and generate structured notes: ${JSON.stringify(mockTranscript, null, 2)}`
        }],
      }),
    });

    const notesContent = JSON.parse(new TextDecoder().decode(notesResult.body));
    const notesData = JSON.parse(notesContent.content[0].text);
    results.notes = notesData;

    // Step 4: Save notes
    console.log('💾 Step 4: Saving notes...');
    const notesKey = `notes/${meetingId}/generated-notes.json`;
    await MockS3.putObject({
      Bucket: process.env.CURATED_DATA_BUCKET!,
      Key: notesKey,
      Body: JSON.stringify(notesData, null, 2),
      ContentType: 'application/json',
    });

    // Store in artifacts
    await MockDynamoDB.put({
      TableName: process.env.ARTIFACTS_TABLE!,
      Item: {
        meetingId,
        artifactType: 'generated_notes',
        s3Key: notesKey,
        content: notesData,
        createdAt: new Date().toISOString(),
      },
    });

    // Step 5: Finalize
    console.log('✅ Step 5: Finalizing...');
    const finalKey = `notes/${meetingId}/final-notes.md`;
    const markdownContent = generateMarkdownNotes(notesData);
    
    await MockS3.putObject({
      Bucket: process.env.CURATED_DATA_BUCKET!,
      Key: finalKey,
      Body: markdownContent,
      ContentType: 'text/markdown',
    });

    results.finalNotes = {
      key: finalKey,
      content: markdownContent,
    };

    return results;

  } catch (error) {
    console.error('❌ Error in AI processing pipeline:', error);
    throw error;
  }
}

function generateMarkdownNotes(notes: any): string {
  return `# Meeting Notes

## Summary
${notes.summary || 'No summary available'}

## Topics Discussed
${notes.topics?.map((topic: string) => `- ${topic}`).join('\n') || 'No topics listed'}

## Action Items
${notes.actionItems?.map((item: any) => 
  `- [ ] **${item.item}** (Assigned to: ${item.assignee}, Due: ${item.dueDate}, Priority: ${item.priority})`
).join('\n') || 'No action items'}

## Decisions Made
${notes.decisions?.map((decision: string) => `- ${decision}`).join('\n') || 'No decisions recorded'}

## Next Steps
${notes.nextSteps?.map((step: string) => `- ${step}`).join('\n') || 'No next steps defined'}

## Key Quotes
${notes.keyQuotes?.map((quote: string) => `> "${quote}"`).join('\n\n') || 'No key quotes captured'}

## Participants
${notes.participants?.map((participant: string) => `- ${participant}`).join('\n') || 'Participants not identified'}

---
*Generated by EchoNote AI Assistant on ${new Date().toISOString()}*`;
}
