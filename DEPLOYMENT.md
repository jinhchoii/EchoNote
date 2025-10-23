# EchoNote Deployment Guide

This guide walks you through deploying EchoNote to AWS and configuring Microsoft Graph integration.

## Prerequisites

### AWS Requirements
- AWS CLI configured with appropriate permissions
- AWS CDK v2 installed globally: `npm install -g aws-cdk`
- Node.js 18+ and npm
- AWS account with permissions for:
  - Lambda, S3, DynamoDB, API Gateway, SNS, KMS, Transcribe, Bedrock

### Microsoft 365 Requirements
- Microsoft 365 tenant with admin access
- Azure AD app registration permissions
- Teams integration capabilities

## Step 1: Environment Setup

1. **Clone and setup the project:**
```bash
git clone <repository-url>
cd EchoNote
npm install
```

2. **Configure environment variables:**
```bash
cp env.example .env
# Edit .env with your configuration
```

Required environment variables:
```bash
# AWS Configuration
AWS_REGION=ca-central-1
AWS_ACCOUNT_ID=your-account-id

# Microsoft Graph Configuration
GRAPH_TENANT_ID=your-tenant-id
GRAPH_CLIENT_ID=your-client-id
GRAPH_CLIENT_SECRET=your-client-secret
GRAPH_WEBHOOK_SECRET=your-webhook-secret
```

## Step 2: AWS Infrastructure Deployment

1. **Bootstrap CDK (if first time):**
```bash
cdk bootstrap --region ca-central-1
```

2. **Deploy the infrastructure:**
```bash
npm run deploy
```

3. **Note the outputs:**
The deployment will output important URLs and resource names. Save these for configuration.

## Step 3: Microsoft Graph Setup

### 3.1 Create Azure AD App Registration

1. Go to [Azure Portal](https://portal.azure.com)
2. Navigate to "Azure Active Directory" > "App registrations"
3. Click "New registration"
4. Configure:
   - Name: "EchoNote"
   - Supported account types: "Accounts in this organizational directory only"
   - Redirect URI: Web - `https://your-api-gateway-url.amazonaws.com/webhooks/msgraph`

### 3.2 Configure API Permissions

Add the following Microsoft Graph permissions:
- `Files.Read.All` (Application)
- `Sites.Read.All` (Application)
- `User.Read.All` (Application)
- `Team.ReadBasic.All` (Application)
- `Channel.ReadBasic.All` (Application)
- `ChannelMessage.Send` (Application)

Grant admin consent for all permissions.

### 3.3 Create Client Secret

1. Go to "Certificates & secrets"
2. Click "New client secret"
3. Add description: "EchoNote Webhook Secret"
4. Set expiration (recommend 24 months)
5. Copy the secret value to your `.env` file

### 3.4 Configure Webhook Subscriptions

Run the webhook setup script:
```bash
./scripts/setup-graph-webhook.sh
```

This will create webhook subscriptions for:
- OneDrive file changes
- SharePoint document changes

## Step 4: Teams Integration Setup

### 4.1 Create Teams App

1. Go to [Teams Developer Portal](https://dev.teams.microsoft.com/)
2. Create a new app
3. Configure app manifest with:
   - Bot capabilities
   - Messaging extensions
   - Permissions for file access

### 4.2 Configure Bot Framework

1. Create a Bot Framework registration
2. Configure messaging endpoint
3. Set up OAuth2 connection for Microsoft Graph

## Step 5: Testing and Validation

### 5.1 Test Webhook Endpoint

```bash
./scripts/test-webhook.sh
```

### 5.2 Monitor System Health

```bash
./scripts/monitor.sh
```

### 5.3 End-to-End Test

1. Upload a test video file to OneDrive or SharePoint
2. Check CloudWatch logs for processing
3. Verify notes are generated and posted to Teams

## Step 6: Production Configuration

### 6.1 Security Hardening

1. **Enable VPC endpoints** for private communication
2. **Configure WAF** for API Gateway protection
3. **Set up CloudTrail** for audit logging
4. **Enable GuardDuty** for threat detection

### 6.2 Monitoring and Alerting

1. **CloudWatch Alarms:**
   - Lambda function errors
   - DynamoDB throttling
   - S3 access patterns
   - API Gateway 4xx/5xx errors

2. **SNS Notifications:**
   - Critical system failures
   - Processing completion
   - Security events

### 6.3 Backup and Recovery

1. **S3 Cross-Region Replication** for critical data
2. **DynamoDB Point-in-Time Recovery**
3. **Lambda function versioning**
4. **Infrastructure as Code** with CDK

## Step 7: Maintenance and Operations

### 7.1 Regular Tasks

- **Webhook Renewal:** Microsoft Graph webhooks expire every 3 days
- **Security Updates:** Regular dependency updates
- **Performance Monitoring:** CloudWatch dashboards
- **Cost Optimization:** Regular resource review

### 7.2 Troubleshooting

Common issues and solutions:

1. **Webhook not triggering:**
   - Check subscription status
   - Verify endpoint URL
   - Check Lambda function logs

2. **Transcription failures:**
   - Verify file format support
   - Check Transcribe service limits
   - Review IAM permissions

3. **Notes generation issues:**
   - Check Bedrock model access
   - Verify input data format
   - Review prompt engineering

### 7.3 Scaling Considerations

- **Lambda concurrency limits**
- **DynamoDB read/write capacity**
- **S3 request rates**
- **API Gateway throttling**

## Security Considerations

### Data Protection
- All data encrypted at rest (KMS)
- Data encrypted in transit (TLS)
- PII data handling compliance
- GDPR/CCPA considerations

### Access Control
- IAM roles with least privilege
- Resource-based policies
- Cross-account access controls
- API Gateway authentication

### Compliance
- SOC 2 Type II considerations
- HIPAA compliance (if applicable)
- Industry-specific requirements
- Data residency

## Cost Optimization

### Resource Right-Sizing
- Lambda memory allocation
- DynamoDB capacity planning
- S3 storage class optimization
- API Gateway caching

### Monitoring Costs
- AWS Cost Explorer
- Budget alerts
- Resource tagging
- Reserved capacity planning

## Support and Documentation

### Internal Documentation
- Architecture diagrams
- API documentation
- Runbooks and procedures
- Incident response plans

### External Resources
- AWS Well-Architected Framework
- Microsoft Graph documentation
- Teams development guides
- Security best practices

---

For additional support, refer to the main README.md or contact the development team.

