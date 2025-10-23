import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { GetObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { PublishCommand, SNSClient } from '@aws-sdk/client-sns';
import { DynamoDBDocumentClient, UpdateCommand } from '@aws-sdk/lib-dynamodb';
import { S3Event, S3EventRecord } from 'aws-lambda';
import { v4 as uuidv4 } from 'uuid';

const s3Client = new S3Client({});
const dynamoClient = new DynamoDBClient({});
const docClient = DynamoDBDocumentClient.from(dynamoClient);
const snsClient = new SNSClient({});

interface MeetingState {
  meetingId: string;
  timestamp: number;
  status: string;
  driveId: string;
  itemId: string;
  resourceUrl: string;
  createdAt: string;
  updatedAt: string;
}

export const handler = async (event: S3Event): Promise<void> => {
  console.log('Processing S3 event:', JSON.stringify(event, null, 2));

  for (const record of event.Records) {
    await processS3Record(record);
  }
};

async function processS3Record(record: S3EventRecord): Promise<void> {
  const bucketName = record.s3.bucket.name;
  const objectKey = record.s3.object.key;

  console.log(`Processing file: ${bucketName}/${objectKey}`);

  try {
    // Get the file from S3
    const getObjectResponse = await s3Client.send(new GetObjectCommand({
      Bucket: bucketName,
      Key: objectKey,
    }));

    if (!getObjectResponse.Body) {
      throw new Error('No file content received from S3');
    }

    // Convert stream to buffer
    const chunks: Uint8Array[] = [];
    const stream = getObjectResponse.Body as NodeJS.ReadableStream;
    
    for await (const chunk of stream) {
      chunks.push(chunk as Uint8Array);
    }
    
    const fileBuffer = Buffer.concat(chunks);
    const fileSize = fileBuffer.length;

    console.log(`Downloaded file size: ${fileSize} bytes`);

    // Generate a unique meeting ID for this recording
    const meetingId = uuidv4();
    const recordingKey = `recordings/${meetingId}/original-recording.mp4`;

    // Upload to curated data bucket
    await s3Client.send(new PutObjectCommand({
      Bucket: process.env.CURATED_DATA_BUCKET!,
      Key: recordingKey,
      Body: fileBuffer,
      ContentType: 'video/mp4',
      Metadata: {
        'meeting-id': meetingId,
        'original-bucket': bucketName,
        'original-key': objectKey,
        'file-size': fileSize.toString(),
        'uploaded-at': new Date().toISOString(),
      },
    }));

    // Update meeting state
    await docClient.send(new UpdateCommand({
      TableName: process.env.MEETING_STATE_TABLE!,
      Key: {
        meetingId,
        timestamp: Date.now(),
      },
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
        ':fileSize': fileSize,
        ':updatedAt': new Date().toISOString(),
      },
    }));

    // Store artifact information
    await docClient.send(new UpdateCommand({
      TableName: process.env.ARTIFACTS_TABLE!,
      Key: {
        meetingId,
        artifactType: 'original_recording',
      },
      UpdateExpression: 'SET #s3Key = :s3Key, #fileSize = :fileSize, #contentType = :contentType, #createdAt = :createdAt',
      ExpressionAttributeNames: {
        '#s3Key': 's3Key',
        '#fileSize': 'fileSize',
        '#contentType': 'contentType',
        '#createdAt': 'createdAt',
      },
      ExpressionAttributeValues: {
        ':s3Key': recordingKey,
        ':fileSize': fileSize,
        ':contentType': 'video/mp4',
        ':createdAt': new Date().toISOString(),
      },
    }));

    // Publish notification to trigger Bedrock agent
    await snsClient.send(new PublishCommand({
      TopicArn: process.env.NOTIFICATION_TOPIC_ARN!,
      Message: JSON.stringify({
        meetingId,
        action: 'recording_ready',
        recordingKey,
        fileSize,
      }),
        Subject: 'EchoNote: Recording ready for processing',
    }));

    console.log(`Meeting ${meetingId} recording processed and ready for AI processing`);

  } catch (error) {
    console.error('Error processing recording:', error);
    
    // Publish error notification
    await snsClient.send(new PublishCommand({
      TopicArn: process.env.NOTIFICATION_TOPIC_ARN!,
      Message: JSON.stringify({
        error: 'recording_processing_failed',
        bucket: bucketName,
        key: objectKey,
        errorMessage: error instanceof Error ? error.message : 'Unknown error',
      }),
      Subject: 'EchoNote: Recording processing failed',
    }));
  }
}
