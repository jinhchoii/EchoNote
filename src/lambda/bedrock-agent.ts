import { BedrockRuntimeClient, InvokeModelCommand } from '@aws-sdk/client-bedrock-runtime';
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { GetObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { PublishCommand, SNSClient } from '@aws-sdk/client-sns';
import { StartTranscriptionJobCommand, TranscribeClient } from '@aws-sdk/client-transcribe';
import { DynamoDBDocumentClient, UpdateCommand } from '@aws-sdk/lib-dynamodb';
import { SNSEvent, SNSEventRecord } from 'aws-lambda';

const bedrockClient = new BedrockRuntimeClient({});
const dynamoClient = new DynamoDBClient({});
const docClient = DynamoDBDocumentClient.from(dynamoClient);
const snsClient = new SNSClient({});
const transcribeClient = new TranscribeClient({});
const s3Client = new S3Client({});

interface AgentMessage {
  meetingId: string;
  action: string;
  recordingKey?: string;
  fileSize?: number;
}

interface ToolResult {
  success: boolean;
  data?: any;
  error?: string;
}

export const handler = async (event: SNSEvent): Promise<void> => {
  console.log('Bedrock Agent received event:', JSON.stringify(event, null, 2));

  for (const record of event.Records) {
    await processAgentMessage(record);
  }
};

async function processAgentMessage(record: SNSEventRecord): Promise<void> {
  const message: AgentMessage = JSON.parse(record.Sns.Message);
  const { meetingId, action } = message;

  console.log(`Processing agent message for meeting ${meetingId}, action: ${action}`);

  try {
    // Update meeting state
    await docClient.send(new UpdateCommand({
      TableName: process.env.MEETING_STATE_TABLE!,
      Key: {
        meetingId,
        timestamp: Date.now(),
      },
      UpdateExpression: 'SET #status = :status, #updatedAt = :updatedAt',
      ExpressionAttributeNames: {
        '#status': 'status',
        '#updatedAt': 'updatedAt',
      },
      ExpressionAttributeValues: {
        ':status': 'ai_processing_started',
        ':updatedAt': new Date().toISOString(),
      },
    }));

    // Execute the AI processing pipeline
    const results = await executeAIProcessingPipeline(meetingId, message);

    // Update final status
    await docClient.send(new UpdateCommand({
      TableName: process.env.MEETING_STATE_TABLE!,
      Key: {
        meetingId,
        timestamp: Date.now(),
      },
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
    }));

    console.log(`AI processing completed for meeting ${meetingId}`);

  } catch (error) {
    console.error(`Error processing meeting ${meetingId}:`, error);
    
    // Update status to failed
    await docClient.send(new UpdateCommand({
      TableName: process.env.MEETING_STATE_TABLE!,
      Key: {
        meetingId,
        timestamp: Date.now(),
      },
      UpdateExpression: 'SET #status = :status, #error = :error, #updatedAt = :updatedAt',
      ExpressionAttributeNames: {
        '#status': 'status',
        '#error': 'error',
        '#updatedAt': 'updatedAt',
      },
      ExpressionAttributeValues: {
        ':status': 'ai_processing_failed',
        ':error': error instanceof Error ? error.message : 'Unknown error',
        ':updatedAt': new Date().toISOString(),
      },
    }));
  }
}

async function executeAIProcessingPipeline(meetingId: string, message: AgentMessage): Promise<any> {
  const results: any = {};

  try {
    // Step 1: Start transcription
    console.log('Step 1: Starting transcription...');
    const transcriptionResult = await startTranscription(meetingId, message.recordingKey!);
    results.transcription = transcriptionResult;

    if (!transcriptionResult.success) {
      throw new Error(`Transcription failed: ${transcriptionResult.error}`);
    }

    // Wait for transcription to complete (in a real implementation, you'd poll or use step functions)
    console.log('Step 2: Waiting for transcription to complete...');
    await new Promise(resolve => setTimeout(resolve, 30000)); // 30 second delay for demo

    // Step 3: Load transcript
    console.log('Step 3: Loading transcript...');
    const transcriptResult = await loadTranscript(meetingId);
    results.transcript = transcriptResult;

    if (!transcriptResult.success) {
      throw new Error(`Transcript loading failed: ${transcriptResult.error}`);
    }

    // Step 4: Generate notes
    console.log('Step 4: Generating notes...');
    const notesResult = await generateNotes(meetingId, transcriptResult.data);
    results.notes = notesResult;

    if (!notesResult.success) {
      throw new Error(`Notes generation failed: ${notesResult.error}`);
    }

    // Step 5: Evaluate notes
    console.log('Step 5: Evaluating notes...');
    const evaluationResult = await evaluateNotes(meetingId, notesResult.data);
    results.evaluation = evaluationResult;

    // Step 6: Refine notes if needed
    if (evaluationResult.data && evaluationResult.data.needsRefinement) {
      console.log('Step 6: Refining notes...');
      const refinementResult = await refineNotes(meetingId, notesResult.data, evaluationResult.data);
      results.refinement = refinementResult;
    }

    // Step 7: Finalize and publish
    console.log('Step 7: Finalizing and publishing...');
    const publishResult = await finalizeAndPublish(meetingId, results);
    results.publish = publishResult;

    return results;

  } catch (error) {
    console.error('Error in AI processing pipeline:', error);
    throw error;
  }
}

async function startTranscription(meetingId: string, recordingKey: string): Promise<ToolResult> {
  try {
    const jobName = `echonote-${meetingId}-${Date.now()}`;
    
    const command = new StartTranscriptionJobCommand({
      TranscriptionJobName: jobName,
      Media: {
        MediaFileUri: `s3://${process.env.CURATED_DATA_BUCKET}/${recordingKey}`,
      },
      MediaFormat: 'mp4',
      LanguageCode: 'en-US',
      OutputBucketName: process.env.CURATED_DATA_BUCKET!,
      OutputKey: `transcripts/${meetingId}/transcript.json`,
      Settings: {
        ShowSpeakerLabels: true,
        MaxSpeakerLabels: 10,
      },
    });

    await transcribeClient.send(command);

    // Store transcription job info
    await docClient.send(new UpdateCommand({
      TableName: process.env.ARTIFACTS_TABLE!,
      Key: {
        meetingId,
        artifactType: 'transcription_job',
      },
      UpdateExpression: 'SET #jobName = :jobName, #status = :status, #createdAt = :createdAt',
      ExpressionAttributeNames: {
        '#jobName': 'jobName',
        '#status': 'status',
        '#createdAt': 'createdAt',
      },
      ExpressionAttributeValues: {
        ':jobName': jobName,
        ':status': 'started',
        ':createdAt': new Date().toISOString(),
      },
    }));

    return {
      success: true,
      data: { jobName, status: 'started' },
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    };
  }
}

async function loadTranscript(meetingId: string): Promise<ToolResult> {
  try {
    const transcriptKey = `transcripts/${meetingId}/transcript.json`;
    
    const response = await s3Client.send(new GetObjectCommand({
      Bucket: process.env.CURATED_DATA_BUCKET!,
      Key: transcriptKey,
    }));

    if (!response.Body) {
      throw new Error('No transcript content found');
    }

    const chunks: Uint8Array[] = [];
    const stream = response.Body as NodeJS.ReadableStream;
    
    for await (const chunk of stream) {
      chunks.push(chunk as Uint8Array);
    }
    
    const transcriptData = JSON.parse(Buffer.concat(chunks).toString());

    return {
      success: true,
      data: transcriptData,
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    };
  }
}

async function generateNotes(meetingId: string, transcriptData: any): Promise<ToolResult> {
  try {
    const prompt = `Please analyze the following meeting transcript and generate structured meeting notes. 
    
    Transcript:
    ${JSON.stringify(transcriptData, null, 2)}
    
    Please provide:
    1. Meeting summary
    2. Key topics discussed
    3. Action items
    4. Decisions made
    5. Next steps
    
    Format the response as JSON with the following structure:
    {
      "summary": "Brief meeting summary",
      "topics": ["topic1", "topic2", ...],
      "actionItems": [{"item": "description", "assignee": "name", "dueDate": "date"}],
      "decisions": ["decision1", "decision2", ...],
      "nextSteps": ["step1", "step2", ...]
    }`;

    const command = new InvokeModelCommand({
      modelId: 'anthropic.claude-3-sonnet-20240229-v1:0',
      body: JSON.stringify({
        anthropic_version: 'bedrock-2023-05-31',
        max_tokens: 4000,
        messages: [
          {
            role: 'user',
            content: prompt,
          },
        ],
      }),
    });

    const response = await bedrockClient.send(command);
    const responseBody = JSON.parse(new TextDecoder().decode(response.body));
    const notesContent = responseBody.content[0].text;

    // Parse the JSON response
    const notesData = JSON.parse(notesContent);

    // Save notes to S3
    const notesKey = `notes/${meetingId}/generated-notes.json`;
    await s3Client.send(new PutObjectCommand({
      Bucket: process.env.CURATED_DATA_BUCKET!,
      Key: notesKey,
      Body: JSON.stringify(notesData, null, 2),
      ContentType: 'application/json',
    }));

    // Store in artifacts table
    await docClient.send(new UpdateCommand({
      TableName: process.env.ARTIFACTS_TABLE!,
      Key: {
        meetingId,
        artifactType: 'generated_notes',
      },
      UpdateExpression: 'SET #s3Key = :s3Key, #content = :content, #createdAt = :createdAt',
      ExpressionAttributeNames: {
        '#s3Key': 's3Key',
        '#content': 'content',
        '#createdAt': 'createdAt',
      },
      ExpressionAttributeValues: {
        ':s3Key': notesKey,
        ':content': notesData,
        ':createdAt': new Date().toISOString(),
      },
    }));

    return {
      success: true,
      data: notesData,
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    };
  }
}

async function evaluateNotes(meetingId: string, notesData: any): Promise<ToolResult> {
  try {
    // Simple rule-based evaluation
    const evaluation = {
      completeness: evaluateCompleteness(notesData),
      clarity: evaluateClarity(notesData),
      actionItems: evaluateActionItems(notesData),
      needsRefinement: false,
    };

    // Determine if refinement is needed
    if (evaluation.completeness < 0.7 || evaluation.clarity < 0.7 || evaluation.actionItems < 0.5) {
      evaluation.needsRefinement = true;
    }

    return {
      success: true,
      data: evaluation,
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    };
  }
}

async function refineNotes(meetingId: string, originalNotes: any, evaluation: any): Promise<ToolResult> {
  try {
    const refinementPrompt = `Please refine the following meeting notes based on the evaluation feedback.
    
    Original Notes:
    ${JSON.stringify(originalNotes, null, 2)}
    
    Evaluation:
    ${JSON.stringify(evaluation, null, 2)}
    
    Please improve the notes to address the identified issues while maintaining the same JSON structure.`;

    const command = new InvokeModelCommand({
      modelId: 'anthropic.claude-3-sonnet-20240229-v1:0',
      body: JSON.stringify({
        anthropic_version: 'bedrock-2023-05-31',
        max_tokens: 4000,
        messages: [
          {
            role: 'user',
            content: refinementPrompt,
          },
        ],
      }),
    });

    const response = await bedrockClient.send(command);
    const responseBody = JSON.parse(new TextDecoder().decode(response.body));
    const refinedContent = responseBody.content[0].text;
    const refinedNotes = JSON.parse(refinedContent);

    // Save refined notes
    const refinedKey = `notes/${meetingId}/refined-notes.json`;
    await s3Client.send(new PutObjectCommand({
      Bucket: process.env.CURATED_DATA_BUCKET!,
      Key: refinedKey,
      Body: JSON.stringify(refinedNotes, null, 2),
      ContentType: 'application/json',
    }));

    return {
      success: true,
      data: refinedNotes,
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    };
  }
}

async function finalizeAndPublish(meetingId: string, results: any): Promise<ToolResult> {
  try {
    // Generate final markdown notes
    const finalNotes = results.refinement?.data || results.notes?.data;
    const markdownContent = generateMarkdownNotes(finalNotes);

    // Save final notes
    const finalKey = `notes/${meetingId}/final-notes.md`;
    await s3Client.send(new PutObjectCommand({
      Bucket: process.env.CURATED_DATA_BUCKET!,
      Key: finalKey,
      Body: markdownContent,
      ContentType: 'text/markdown',
    }));

    // Store final artifact
    await docClient.send(new UpdateCommand({
      TableName: process.env.ARTIFACTS_TABLE!,
      Key: {
        meetingId,
        artifactType: 'final_notes',
      },
      UpdateExpression: 'SET #s3Key = :s3Key, #content = :content, #createdAt = :createdAt',
      ExpressionAttributeNames: {
        '#s3Key': 's3Key',
        '#content': 'content',
        '#createdAt': 'createdAt',
      },
      ExpressionAttributeValues: {
        ':s3Key': finalKey,
        ':content': finalNotes,
        ':createdAt': new Date().toISOString(),
      },
    }));

    // Publish completion notification
    await snsClient.send(new PublishCommand({
      TopicArn: process.env.NOTIFICATION_TOPIC_ARN!,
      Message: JSON.stringify({
        meetingId,
        action: 'notes_completed',
        finalNotesKey: finalKey,
      }),
      Subject: 'EchoNote: Meeting notes completed',
    }));

    return {
      success: true,
      data: { finalKey, markdownContent },
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    };
  }
}

// Helper functions for evaluation
function evaluateCompleteness(notes: any): number {
  let score = 0;
  if (notes.summary && notes.summary.length > 50) score += 0.3;
  if (notes.topics && notes.topics.length > 0) score += 0.2;
  if (notes.actionItems && notes.actionItems.length > 0) score += 0.3;
  if (notes.decisions && notes.decisions.length > 0) score += 0.2;
  return score;
}

function evaluateClarity(notes: any): number {
  let score = 0;
  if (notes.summary && notes.summary.length > 100) score += 0.4;
  if (notes.actionItems && notes.actionItems.every((item: any) => item.item && item.assignee)) score += 0.3;
  if (notes.nextSteps && notes.nextSteps.length > 0) score += 0.3;
  return score;
}

function evaluateActionItems(notes: any): number {
  if (!notes.actionItems || notes.actionItems.length === 0) return 0;
  const completeItems = notes.actionItems.filter((item: any) => item.item && item.assignee && item.dueDate);
  return completeItems.length / notes.actionItems.length;
}

function generateMarkdownNotes(notes: any): string {
  return `# Meeting Notes

## Summary
${notes.summary || 'No summary available'}

## Topics Discussed
${notes.topics?.map((topic: string) => `- ${topic}`).join('\n') || 'No topics listed'}

## Action Items
${notes.actionItems?.map((item: any) => 
  `- [ ] ${item.item} (Assigned to: ${item.assignee}, Due: ${item.dueDate})`
).join('\n') || 'No action items'}

## Decisions Made
${notes.decisions?.map((decision: string) => `- ${decision}`).join('\n') || 'No decisions recorded'}

## Next Steps
${notes.nextSteps?.map((step: string) => `- ${step}`).join('\n') || 'No next steps defined'}

---
*Generated by EchoNote AI Assistant*
`;
}
