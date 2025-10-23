import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { PublishCommand, SNSClient } from '@aws-sdk/client-sns';
import { DynamoDBDocumentClient, PutCommand } from '@aws-sdk/lib-dynamodb';
import { APIGatewayProxyEvent, APIGatewayProxyResult } from 'aws-lambda';
import { v4 as uuidv4 } from 'uuid';

const dynamoClient = new DynamoDBClient({});
const docClient = DynamoDBDocumentClient.from(dynamoClient);
const snsClient = new SNSClient({});

interface GraphWebhookNotification {
  subscriptionId: string;
  changeType: string;
  resource: string;
  resourceData: {
    '@odata.type': string;
    '@odata.id': string;
    id: string;
  };
}

interface WebhookValidation {
  validationToken?: string;
  value?: GraphWebhookNotification[];
}

export const handler = async (
  event: APIGatewayProxyEvent
): Promise<APIGatewayProxyResult> => {
  console.log('Received webhook:', JSON.stringify(event, null, 2));

  try {
    const body = JSON.parse(event.body || '{}');
    
    // Handle webhook validation
    if (body.validationToken) {
      console.log('Webhook validation request');
      return {
        statusCode: 200,
        body: body.validationToken,
        headers: {
          'Content-Type': 'text/plain',
        },
      };
    }

    // Process webhook notifications
    if (body.value && Array.isArray(body.value)) {
      const notifications: GraphWebhookNotification[] = body.value;
      
      for (const notification of notifications) {
        await processNotification(notification);
      }
    }

    return {
      statusCode: 200,
      body: JSON.stringify({ message: 'Webhook processed successfully' }),
    };
  } catch (error) {
    console.error('Error processing webhook:', error);
    return {
      statusCode: 500,
      body: JSON.stringify({ 
        error: 'Internal server error',
        message: error instanceof Error ? error.message : 'Unknown error'
      }),
    };
  }
};

async function processNotification(notification: GraphWebhookNotification): Promise<void> {
  console.log('Processing notification:', JSON.stringify(notification, null, 2));

  const { changeType, resource, resourceData } = notification;

  // Only process file creation events
  if (changeType !== 'created') {
    console.log(`Skipping notification with changeType: ${changeType}`);
    return;
  }

  // Extract drive and item IDs from the resource URL
  const resourceMatch = resource.match(/\/drives\/([^\/]+)\/items\/([^\/]+)/);
  if (!resourceMatch) {
    console.log('Resource URL does not match expected pattern:', resource);
    return;
  }

  const [, driveId, itemId] = resourceMatch;
  const meetingId = uuidv4();

  // Store meeting state in DynamoDB
  await docClient.send(new PutCommand({
    TableName: process.env.MEETING_STATE_TABLE!,
    Item: {
      meetingId,
      timestamp: Date.now(),
      status: 'webhook_received',
      driveId,
      itemId,
      resourceUrl: resource,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
  }));

  // Publish notification to SNS
  await snsClient.send(new PublishCommand({
    TopicArn: process.env.NOTIFICATION_TOPIC_ARN!,
    Message: JSON.stringify({
      meetingId,
      action: 'webhook_received',
      driveId,
      itemId,
      resourceUrl: resource,
    }),
    Subject: 'EchoNote: New meeting recording detected',
  }));

  console.log(`Meeting ${meetingId} queued for processing`);
}
