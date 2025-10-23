// EchoNote Type Definitions

export interface MeetingState {
  meetingId: string;
  timestamp: number;
  status: MeetingStatus;
  driveId?: string;
  itemId?: string;
  resourceUrl?: string;
  recordingKey?: string;
  fileSize?: number;
  results?: any;
  error?: string;
  createdAt: string;
  updatedAt: string;
}

export type MeetingStatus = 
  | 'webhook_received'
  | 'recording_downloaded'
  | 'ai_processing_started'
  | 'ai_processing_completed'
  | 'ai_processing_failed'
  | 'notes_published'
  | 'error';

export interface Artifact {
  meetingId: string;
  artifactType: ArtifactType;
  s3Key: string;
  contentType?: string;
  fileSize?: number;
  content?: any;
  metadata?: Record<string, string>;
  createdAt: string;
}

export type ArtifactType = 
  | 'original_recording'
  | 'transcription_job'
  | 'transcript'
  | 'generated_notes'
  | 'refined_notes'
  | 'final_notes'
  | 'evaluation_report';

export interface GraphWebhookNotification {
  subscriptionId: string;
  changeType: 'created' | 'updated' | 'deleted';
  resource: string;
  resourceData: {
    '@odata.type': string;
    '@odata.id': string;
    id: string;
  };
}

export interface TranscriptionJob {
  jobName: string;
  status: 'IN_PROGRESS' | 'COMPLETED' | 'FAILED';
  transcriptUri?: string;
  transcript?: any;
}

export interface GeneratedNotes {
  summary: string;
  topics: string[];
  actionItems: ActionItem[];
  decisions: string[];
  nextSteps: string[];
  keyQuotes?: string[];
  participants?: string[];
}

export interface ActionItem {
  item: string;
  assignee: string;
  dueDate: string;
  priority?: 'high' | 'medium' | 'low';
  status?: 'pending' | 'in-progress' | 'completed';
}

export interface EvaluationCriteria {
  completeness: number;
  clarity: number;
  actionability: number;
  accuracy: number;
  overall: number;
}

export interface EvaluationResult {
  criteria: EvaluationCriteria;
  feedback: string[];
  recommendations: string[];
  needsRefinement: boolean;
  confidence: number;
}

export interface TeamsPostConfig {
  meetingId: string;
  channelId: string;
  teamId: string;
  notesContent: string;
  attachments?: string[];
}

export interface TeamsPostResult {
  messageId: string;
  webUrl: string;
  success: boolean;
  error?: string;
}

export interface BedrockModelConfig {
  modelId: string;
  maxTokens: number;
  temperature: number;
  topP?: number;
  stopSequences?: string[];
}

export interface ProcessingPipeline {
  meetingId: string;
  steps: ProcessingStep[];
  currentStep: number;
  status: 'running' | 'completed' | 'failed';
  results: Record<string, any>;
}

export interface ProcessingStep {
  name: string;
  status: 'pending' | 'running' | 'completed' | 'failed';
  startTime?: string;
  endTime?: string;
  error?: string;
  result?: any;
}

export interface SNSEventMessage {
  meetingId: string;
  action: string;
  [key: string]: any;
}

export interface LambdaContext {
  functionName: string;
  functionVersion: string;
  invokedFunctionArn: string;
  memoryLimitInMB: string;
  awsRequestId: string;
  logGroupName: string;
  logStreamName: string;
  remainingTimeInMillis: number;
}

export interface APIGatewayEvent {
  resource: string;
  path: string;
  httpMethod: string;
  headers: Record<string, string>;
  multiValueHeaders: Record<string, string[]>;
  queryStringParameters: Record<string, string> | null;
  multiValueQueryStringParameters: Record<string, string[]> | null;
  pathParameters: Record<string, string> | null;
  stageVariables: Record<string, string> | null;
  requestContext: any;
  body: string | null;
  isBase64Encoded: boolean;
}

export interface S3Event {
  Records: S3EventRecord[];
}

export interface S3EventRecord {
  eventVersion: string;
  eventSource: string;
  awsRegion: string;
  eventTime: string;
  eventName: string;
  userIdentity: {
    principalId: string;
  };
  requestParameters: {
    sourceIPAddress: string;
  };
  responseElements: {
    'x-amz-request-id': string;
    'x-amz-id-2': string;
  };
  s3: {
    s3SchemaVersion: string;
    configurationId: string;
    bucket: {
      name: string;
      ownerIdentity: {
        principalId: string;
      };
      arn: string;
    };
    object: {
      key: string;
      size: number;
      eTag: string;
      sequencer: string;
    };
  };
}

export interface CloudWatchLogEvent {
  timestamp: number;
  message: string;
}

export interface MonitoringMetrics {
  lambdaInvocations: number;
  lambdaErrors: number;
  lambdaDuration: number;
  dynamoDBReads: number;
  dynamoDBWrites: number;
  s3Requests: number;
  apiGatewayRequests: number;
  apiGatewayErrors: number;
}

export interface HealthCheckResult {
  component: string;
  status: 'healthy' | 'degraded' | 'unhealthy';
  message: string;
  timestamp: string;
  metrics?: Record<string, number>;
}

export interface SystemHealth {
  overall: 'healthy' | 'degraded' | 'unhealthy';
  components: HealthCheckResult[];
  lastUpdated: string;
}

