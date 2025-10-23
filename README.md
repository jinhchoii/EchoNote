# EchoNote - AI-Powered Meeting Notes

EchoNote is an intelligent meeting notes system that automatically processes Microsoft Teams recordings and generates comprehensive notes using AWS microservices.

## Architecture Overview

```
Microsoft 365 (Teams/Graph)                         AWS (ca-central-1)
┌─────────────────────────────────┐                  ┌───────────────────────────────┐
│  Teams meeting recording        │   notify (Graph) │ API Gateway (HTTP)            │
│  → OneDrive/SharePoint          ├──────────────────▶│  /webhooks/msgraph            │
└─────────────────────────────────┘                  └─────────────┬─────────────────┘
                                                                  │
                                                        Lambda: msgraph_webhook
                                                                  │  (validates token, extracts drive/item IDs)
                                                                  ▼
                                                        Lambda: download_recording  ──► S3 (raw, KMS)
                                                                  │                        └─ ObjectCreated
                                                                  ▼
                                               Bedrock AgentCore (Nova/Claude)  ◀───────┐
                                               (planning + tools registry)              │
                                                                  │                       │
     Tools (executed by AgentCore)                              │ invoke tools          │ feedback loop
     ┌──────────────────────────────────────────────────────────┴───────────────────────┴───────────┐
     │ 1) start_transcribe  → Amazon Transcribe (async → S3 curated)                                  │
     │ 2) load_transcript   → read transcript JSON from S3 curated                                     │
     │ 3) generate_notes_v1 → Bedrock LLM (extraction JSON)                                            │
     │ 4) evaluate_notes    → rule checks (Python)                                                      │
     │ 5) refine_notes_v2   → Bedrock LLM (optional, based on eval)                                     │
     │ 6) finalize_publish  → save Markdown/JSON to S3 curated + post to Teams (Graph)                 │
     └─────────────────────────────────────────────────────────────────────────────────────────────────┘
                                                                  │
                                                              DynamoDB
                                                           (meeting state,
                                                         versions, artifacts)
```

## Features

- **Automatic Processing**: Triggers on Microsoft Teams recording uploads
- **AI-Powered Transcription**: Uses Amazon Transcribe for accurate speech-to-text
- **Intelligent Note Generation**: Leverages Bedrock LLMs for structured note extraction
- **Quality Evaluation**: Rule-based and AI evaluation of generated notes
- **Iterative Refinement**: Optional refinement based on evaluation results
- **Teams Integration**: Posts final notes back to Teams channels
- **Secure Storage**: Encrypted storage with KMS and proper access controls

## Prerequisites

- AWS CLI configured with appropriate permissions
- Node.js 18+ and npm
- Microsoft 365 tenant with Graph API access
- CDK v2 installed globally

## Setup

1. Install dependencies:
```bash
npm install
```

2. Configure environment variables:
```bash
cp .env.example .env
# Edit .env with your configuration
```

3. Deploy infrastructure:
```bash
npm run deploy
```

## Configuration

### Microsoft Graph Setup

1. Register an application in Azure AD
2. Configure API permissions for Microsoft Graph
3. Set up webhook subscriptions for OneDrive/SharePoint changes
4. Configure authentication and authorization

### AWS Configuration

1. Set up Bedrock access for Claude/Nova models
2. Configure S3 buckets with appropriate encryption
3. Set up DynamoDB tables for state management
4. Configure IAM roles and policies

## Development

```bash
# Build the project
npm run build

# Run tests
npm test

# Lint code
npm run lint

# Format code
npm run format
```

## Deployment

The project uses AWS CDK for infrastructure as code. Deploy with:

```bash
npm run deploy
```

## Monitoring

- CloudWatch logs for Lambda functions
- X-Ray tracing for distributed tracing
- CloudWatch metrics for performance monitoring
- S3 access logs for file operations

## Security

- All data encrypted at rest and in transit
- IAM roles with least privilege access
- VPC endpoints for private communication
- Secrets Manager for sensitive configuration

