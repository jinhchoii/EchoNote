import { APIGatewayProxyEvent, APIGatewayProxyResult } from 'aws-lambda';
import { handler } from '../../lambda/msgraph-webhook';

// Mock AWS SDK
jest.mock('@aws-sdk/lib-dynamodb');
jest.mock('@aws-sdk/client-sns');

describe('MsgraphWebhook Lambda', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should handle webhook validation', async () => {
    const event: APIGatewayProxyEvent = {
      body: JSON.stringify({ validationToken: 'test-token' }),
      headers: {},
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

    const result: APIGatewayProxyResult = await handler(event);

    expect(result.statusCode).toBe(200);
    expect(result.body).toBe('test-token');
    expect(result.headers?.['Content-Type']).toBe('text/plain');
  });

  it('should process webhook notifications', async () => {
    const event: APIGatewayProxyEvent = {
      body: JSON.stringify({
        value: [
          {
            subscriptionId: 'test-subscription',
            changeType: 'created',
            resource: '/drives/test-drive/items/test-item',
            resourceData: {
              '@odata.type': '#Microsoft.Graph.driveItem',
              '@odata.id': 'drives/test-drive/items/test-item',
              id: 'test-item',
            },
          },
        ],
      }),
      headers: {},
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

    const result: APIGatewayProxyResult = await handler(event);

    expect(result.statusCode).toBe(200);
    expect(JSON.parse(result.body)).toEqual({
      message: 'Webhook processed successfully',
    });
  });

  it('should handle invalid JSON', async () => {
    const event: APIGatewayProxyEvent = {
      body: 'invalid-json',
      headers: {},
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

    const result: APIGatewayProxyResult = await handler(event);

    expect(result.statusCode).toBe(500);
    expect(JSON.parse(result.body)).toHaveProperty('error');
  });
});




