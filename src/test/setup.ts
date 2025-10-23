// Test setup and configuration
import { jest } from '@jest/globals';

// Mock AWS SDK
jest.mock('@aws-sdk/client-dynamodb');
jest.mock('@aws-sdk/lib-dynamodb');
jest.mock('@aws-sdk/client-s3');
jest.mock('@aws-sdk/client-sns');
jest.mock('@aws-sdk/client-bedrock-runtime');
jest.mock('@aws-sdk/client-transcribe');
jest.mock('@microsoft/microsoft-graph-client');

// Set test environment variables
process.env.MEETING_STATE_TABLE = 'test-meeting-state';
process.env.ARTIFACTS_TABLE = 'test-artifacts';
process.env.RAW_RECORDINGS_BUCKET = 'test-raw-recordings';
process.env.CURATED_DATA_BUCKET = 'test-curated-data';
process.env.NOTIFICATION_TOPIC_ARN = 'arn:aws:sns:us-east-1:123456789012:test-topic';
process.env.ENCRYPTION_KEY_ID = 'test-key-id';
process.env.BEDROCK_MODEL_ID = 'anthropic.claude-3-sonnet-20240229-v1:0';

// Global test timeout
jest.setTimeout(30000);




