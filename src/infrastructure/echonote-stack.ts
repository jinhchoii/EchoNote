import * as cdk from 'aws-cdk-lib';
import * as apigateway from 'aws-cdk-lib/aws-apigateway';
import * as dynamodb from 'aws-cdk-lib/aws-dynamodb';
import * as iam from 'aws-cdk-lib/aws-iam';
import * as kms from 'aws-cdk-lib/aws-kms';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import * as s3 from 'aws-cdk-lib/aws-s3';
import * as s3n from 'aws-cdk-lib/aws-s3-notifications';
import * as sns from 'aws-cdk-lib/aws-sns';
import { Construct } from 'constructs';

export class EchoNoteStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props?: cdk.StackProps) {
    super(scope, id, props);

    // KMS key for encryption
    const encryptionKey = new kms.Key(this, 'EchoNoteEncryptionKey', {
      description: 'KMS key for EchoNote data encryption',
      enableKeyRotation: true,
    });

    // S3 buckets
    const rawRecordingsBucket = new s3.Bucket(this, 'RawRecordingsBucket', {
      bucketName: `echonote-raw-recordings-${this.account}-${this.region}`,
      encryption: s3.BucketEncryption.KMS,
      encryptionKey,
      versioned: true,
      lifecycleRules: [
        {
          id: 'DeleteIncompleteMultipartUploads',
          abortIncompleteMultipartUploadAfter: cdk.Duration.days(1),
        },
      ],
      blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
    });

    const curatedDataBucket = new s3.Bucket(this, 'CuratedDataBucket', {
      bucketName: `echonote-curated-data-${this.account}-${this.region}`,
      encryption: s3.BucketEncryption.KMS,
      encryptionKey,
      versioned: true,
      blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
    });

    // DynamoDB tables
    const meetingStateTable = new dynamodb.Table(this, 'MeetingStateTable', {
      tableName: 'EchoNote-MeetingState',
      partitionKey: { name: 'meetingId', type: dynamodb.AttributeType.STRING },
      sortKey: { name: 'timestamp', type: dynamodb.AttributeType.NUMBER },
      billingMode: dynamodb.BillingMode.PAY_PER_REQUEST,
      encryption: dynamodb.TableEncryption.CUSTOMER_MANAGED,
      encryptionKey,
      pointInTimeRecovery: true,
    });

    const artifactsTable = new dynamodb.Table(this, 'ArtifactsTable', {
      tableName: 'EchoNote-Artifacts',
      partitionKey: { name: 'meetingId', type: dynamodb.AttributeType.STRING },
      sortKey: { name: 'artifactType', type: dynamodb.AttributeType.STRING },
      billingMode: dynamodb.BillingMode.PAY_PER_REQUEST,
      encryption: dynamodb.TableEncryption.CUSTOMER_MANAGED,
      encryptionKey,
      pointInTimeRecovery: true,
    });

    // SNS topic for notifications
    const notificationTopic = new sns.Topic(this, 'NotificationTopic', {
      topicName: 'EchoNote-Notifications',
      displayName: 'EchoNote Processing Notifications',
    });

    // IAM role for Lambda functions
    const lambdaRole = new iam.Role(this, 'LambdaExecutionRole', {
      assumedBy: new iam.ServicePrincipal('lambda.amazonaws.com'),
      managedPolicies: [
        iam.ManagedPolicy.fromAwsManagedPolicyName('service-role/AWSLambdaBasicExecutionRole'),
      ],
      inlinePolicies: {
        BedrockAccess: new iam.PolicyDocument({
          statements: [
            new iam.PolicyStatement({
              effect: iam.Effect.ALLOW,
              actions: [
                'bedrock:InvokeModel',
                'bedrock:InvokeModelWithResponseStream',
                'bedrock:GetFoundationModel',
                'bedrock:ListFoundationModels',
              ],
              resources: ['*'],
            }),
          ],
        }),
        S3Access: new iam.PolicyDocument({
          statements: [
            new iam.PolicyStatement({
              effect: iam.Effect.ALLOW,
              actions: ['s3:GetObject', 's3:PutObject', 's3:DeleteObject'],
              resources: [
                rawRecordingsBucket.bucketArn + '/*',
                curatedDataBucket.bucketArn + '/*',
              ],
            }),
            new iam.PolicyStatement({
              effect: iam.Effect.ALLOW,
              actions: ['s3:ListBucket'],
              resources: [rawRecordingsBucket.bucketArn, curatedDataBucket.bucketArn],
            }),
          ],
        }),
        DynamoDBAccess: new iam.PolicyDocument({
          statements: [
            new iam.PolicyStatement({
              effect: iam.Effect.ALLOW,
              actions: [
                'dynamodb:GetItem',
                'dynamodb:PutItem',
                'dynamodb:UpdateItem',
                'dynamodb:DeleteItem',
                'dynamodb:Query',
                'dynamodb:Scan',
              ],
              resources: [meetingStateTable.tableArn, artifactsTable.tableArn],
            }),
          ],
        }),
        TranscribeAccess: new iam.PolicyDocument({
          statements: [
            new iam.PolicyStatement({
              effect: iam.Effect.ALLOW,
              actions: [
                'transcribe:StartTranscriptionJob',
                'transcribe:GetTranscriptionJob',
                'transcribe:ListTranscriptionJobs',
              ],
              resources: ['*'],
            }),
          ],
        }),
        SNSPublish: new iam.PolicyDocument({
          statements: [
            new iam.PolicyStatement({
              effect: iam.Effect.ALLOW,
              actions: ['sns:Publish'],
              resources: [notificationTopic.topicArn],
            }),
          ],
        }),
      },
    });

    // Lambda functions
    const msgraphWebhookLambda = new lambda.Function(this, 'MsgraphWebhookLambda', {
      functionName: 'EchoNote-MsgraphWebhook',
      runtime: lambda.Runtime.NODEJS_18_X,
      handler: 'msgraph-webhook.handler',
      code: lambda.Code.fromAsset('dist/lambda'),
      role: lambdaRole,
      timeout: cdk.Duration.seconds(30),
      environment: {
        MEETING_STATE_TABLE: meetingStateTable.tableName,
        ARTIFACTS_TABLE: artifactsTable.tableName,
        RAW_RECORDINGS_BUCKET: rawRecordingsBucket.bucketName,
        CURATED_DATA_BUCKET: curatedDataBucket.bucketName,
        NOTIFICATION_TOPIC_ARN: notificationTopic.topicArn,
        ENCRYPTION_KEY_ID: encryptionKey.keyId,
      },
    });

    const downloadRecordingLambda = new lambda.Function(this, 'DownloadRecordingLambda', {
      functionName: 'EchoNote-DownloadRecording',
      runtime: lambda.Runtime.NODEJS_18_X,
      handler: 'download-recording.handler',
      code: lambda.Code.fromAsset('dist/lambda'),
      role: lambdaRole,
      timeout: cdk.Duration.minutes(5),
      environment: {
        MEETING_STATE_TABLE: meetingStateTable.tableName,
        ARTIFACTS_TABLE: artifactsTable.tableName,
        RAW_RECORDINGS_BUCKET: rawRecordingsBucket.bucketName,
        CURATED_DATA_BUCKET: curatedDataBucket.bucketName,
        NOTIFICATION_TOPIC_ARN: notificationTopic.topicArn,
        ENCRYPTION_KEY_ID: encryptionKey.keyId,
      },
    });

    const bedrockAgentLambda = new lambda.Function(this, 'BedrockAgentLambda', {
      functionName: 'EchoNote-BedrockAgent',
      runtime: lambda.Runtime.NODEJS_18_X,
      handler: 'bedrock-agent.handler',
      code: lambda.Code.fromAsset('dist/lambda'),
      role: lambdaRole,
      timeout: cdk.Duration.minutes(15),
      environment: {
        MEETING_STATE_TABLE: meetingStateTable.tableName,
        ARTIFACTS_TABLE: artifactsTable.tableName,
        RAW_RECORDINGS_BUCKET: rawRecordingsBucket.bucketName,
        CURATED_DATA_BUCKET: curatedDataBucket.bucketName,
        NOTIFICATION_TOPIC_ARN: notificationTopic.topicArn,
        ENCRYPTION_KEY_ID: encryptionKey.keyId,
      },
    });

    // API Gateway
    const api = new apigateway.RestApi(this, 'EchoNoteApi', {
      restApiName: 'EchoNote API',
      description: 'API Gateway for EchoNote webhooks',
      defaultCorsPreflightOptions: {
        allowOrigins: apigateway.Cors.ALL_ORIGINS,
        allowMethods: apigateway.Cors.ALL_METHODS,
        allowHeaders: ['Content-Type', 'Authorization'],
      },
    });

    const webhookResource = api.root.addResource('webhooks');
    const msgraphResource = webhookResource.addResource('msgraph');
    
    msgraphResource.addMethod('POST', new apigateway.LambdaIntegration(msgraphWebhookLambda));

    // S3 event triggers
    rawRecordingsBucket.addEventNotification(
      s3.EventType.OBJECT_CREATED,
      new s3n.LambdaDestination(downloadRecordingLambda),
      { prefix: 'recordings/' }
    );

    // Outputs
    new cdk.CfnOutput(this, 'ApiGatewayUrl', {
      value: api.url,
      description: 'API Gateway URL for webhooks',
    });

    new cdk.CfnOutput(this, 'RawRecordingsBucketName', {
      value: rawRecordingsBucket.bucketName,
      description: 'S3 bucket for raw recordings',
    });

    new cdk.CfnOutput(this, 'CuratedDataBucketName', {
      value: curatedDataBucket.bucketName,
      description: 'S3 bucket for curated data',
    });

    new cdk.CfnOutput(this, 'MeetingStateTableName', {
      value: meetingStateTable.tableName,
      description: 'DynamoDB table for meeting state',
    });

    new cdk.CfnOutput(this, 'ArtifactsTableName', {
      value: artifactsTable.tableName,
      description: 'DynamoDB table for artifacts',
    });
  }
}




