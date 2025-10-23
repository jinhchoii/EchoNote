// Local development server for EchoNote
import { APIGatewayProxyEvent, APIGatewayProxyResult } from 'aws-lambda';
import express from 'express';
import { handler as agentHandler } from '../lambda/bedrock-agent';
import { handler as downloadHandler } from '../lambda/download-recording';
import { handler as webhookHandler } from '../lambda/msgraph-webhook';

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// CORS middleware
app.use((req, res, next) => {
  res.header('Access-Control-Allow-Origin', '*');
  res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.header('Access-Control-Allow-Headers', 'Origin, X-Requested-With, Content-Type, Accept, Authorization');
  if (req.method === 'OPTIONS') {
    res.sendStatus(200);
  } else {
    next();
  }
});

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({ 
    status: 'healthy', 
    timestamp: new Date().toISOString(),
    service: 'EchoNote Local Server'
  });
});

// Microsoft Graph webhook endpoint
app.post('/webhooks/msgraph', async (req, res) => {
  try {
    const event: APIGatewayProxyEvent = {
      body: JSON.stringify(req.body),
      headers: req.headers as any,
      multiValueHeaders: {},
      httpMethod: 'POST',
      isBase64Encoded: false,
      path: '/webhooks/msgraph',
      pathParameters: null,
      queryStringParameters: null,
      multiValueQueryStringParameters: null,
      requestContext: {} as any,
      resource: '/webhooks/msgraph',
      stageVariables: null,
    };

    const result: APIGatewayProxyResult = await webhookHandler(event);
    res.status(result.statusCode).json(JSON.parse(result.body));
  } catch (error) {
    console.error('Webhook error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Mock S3 event endpoint
app.post('/mock/s3-event', async (req, res) => {
  try {
    const mockS3Event = {
      Records: [{
        eventVersion: '2.1',
        eventSource: 'aws:s3',
        awsRegion: 'ca-central-1',
        eventTime: new Date().toISOString(),
        eventName: 'ObjectCreated:Put',
        userIdentity: { principalId: 'mock-user' },
        requestParameters: { sourceIPAddress: '127.0.0.1' },
        responseElements: { 
          'x-amz-request-id': 'mock-request-id',
          'x-amz-id-2': 'mock-id-2'
        },
        s3: {
          s3SchemaVersion: '1.0',
          configurationId: 'mock-config',
          bucket: {
            name: 'mock-bucket',
            ownerIdentity: { principalId: 'mock-owner' },
            arn: 'arn:aws:s3:::mock-bucket'
          },
          object: {
            key: 'recordings/mock-meeting/original-recording.mp4',
            size: 1024000,
            eTag: 'mock-etag',
            sequencer: 'mock-sequencer'
          }
        }
      }]
    };

    await downloadHandler(mockS3Event);
    res.json({ message: 'S3 event processed', event: mockS3Event });
  } catch (error) {
    console.error('S3 event error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Mock SNS event endpoint
app.post('/mock/sns-event', async (req, res) => {
  try {
    const mockSNSEvent = {
      Records: [{
        EventVersion: '1.0',
        EventSource: 'aws:sns',
        EventSubscriptionArn: 'arn:aws:sns:ca-central-1:123456789012:mock-topic',
        Sns: {
          Type: 'Notification',
          MessageId: 'mock-message-id',
          TopicArn: 'arn:aws:sns:ca-central-1:123456789012:mock-topic',
          Subject: 'EchoNote: Recording ready for processing',
          Message: JSON.stringify({
            meetingId: 'mock-meeting-id',
            action: 'recording_ready',
            recordingKey: 'recordings/mock-meeting/original-recording.mp4',
            fileSize: 1024000
          }),
          Timestamp: new Date().toISOString(),
          SignatureVersion: '1',
          Signature: 'mock-signature',
          SigningCertUrl: 'https://sns.ca-central-1.amazonaws.com/mock-cert.pem',
          UnsubscribeUrl: 'https://sns.ca-central-1.amazonaws.com/mock-unsubscribe',
          MessageAttributes: {}
        }
      }]
    };

    await agentHandler(mockSNSEvent);
    res.json({ message: 'SNS event processed', event: mockSNSEvent });
  } catch (error) {
    console.error('SNS event error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Test endpoints
app.get('/test/webhook', (req, res) => {
  res.json({
    message: 'Webhook endpoint is working',
    timestamp: new Date().toISOString(),
    endpoints: {
      webhook: 'POST /webhooks/msgraph',
      s3Event: 'POST /mock/s3-event',
      snsEvent: 'POST /mock/sns-event'
    }
  });
});

// Start server
app.listen(PORT, () => {
  console.log(`🚀 EchoNote Local Server running on port ${PORT}`);
  console.log(`📡 Webhook endpoint: http://localhost:${PORT}/webhooks/msgraph`);
  console.log(`🧪 Test endpoint: http://localhost:${PORT}/test/webhook`);
  console.log(`❤️  Health check: http://localhost:${PORT}/health`);
  console.log('');
  console.log('📋 Available endpoints:');
  console.log('  POST /webhooks/msgraph - Microsoft Graph webhook');
  console.log('  POST /mock/s3-event - Mock S3 event');
  console.log('  POST /mock/sns-event - Mock SNS event');
  console.log('  GET  /test/webhook - Test webhook');
  console.log('  GET  /health - Health check');
});

export default app;
