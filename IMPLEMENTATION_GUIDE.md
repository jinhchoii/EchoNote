# EchoNote Implementation Guide

This guide provides step-by-step instructions to implement EchoNote on AWS and Microsoft Teams.

## 🚀 **AWS Implementation**

### **Step 1: Prerequisites Setup**

1. **Install AWS CLI and CDK:**
```bash
# Install AWS CLI (if not already installed)
# Download from: https://aws.amazon.com/cli/

# Install AWS CDK globally
npm install -g aws-cdk

# Verify installations
aws --version
cdk --version
```

2. **Configure AWS CLI:**
```bash
aws configure
# Enter your AWS Access Key ID
# Enter your AWS Secret Access Key  
# Enter your default region (ca-central-1)
# Enter your default output format (json)
```

3. **Bootstrap CDK (first time only):**
```bash
cdk bootstrap --region ca-central-1
```

### **Step 2: Deploy Infrastructure**

1. **Deploy the stack:**
```bash
npm run deploy
```

2. **Note the outputs:**
The deployment will show important URLs and resource names. Save these:
- API Gateway URL
- S3 bucket names
- DynamoDB table names
- SNS topic ARN

### **Step 3: Configure Environment Variables**

1. **Create .env file:**
```bash
cp env.example .env
```

2. **Edit .env with your values:**
```bash
# AWS Configuration
AWS_REGION=ca-central-1
AWS_ACCOUNT_ID=your-account-id

# Microsoft Graph Configuration (get these from Azure Portal)
GRAPH_TENANT_ID=your-tenant-id
GRAPH_CLIENT_ID=your-client-id
GRAPH_CLIENT_SECRET=your-client-secret
GRAPH_WEBHOOK_SECRET=your-webhook-secret

# API Gateway URL (from deployment output)
API_GATEWAY_URL=https://your-api-gateway-url.amazonaws.com
```

## 🔗 **Microsoft Teams Implementation**

### **Step 1: Azure AD App Registration**

1. **Go to Azure Portal:**
   - Navigate to [Azure Portal](https://portal.azure.com)
   - Go to "Azure Active Directory" > "App registrations"
   - Click "New registration"

2. **Configure the app:**
   - Name: "EchoNote"
   - Supported account types: "Accounts in this organizational directory only"
   - Redirect URI: Web - `https://your-api-gateway-url.amazonaws.com/webhooks/msgraph`

3. **Get credentials:**
   - Copy "Application (client) ID" → `GRAPH_CLIENT_ID`
   - Copy "Directory (tenant) ID" → `GRAPH_TENANT_ID`

### **Step 2: Create Client Secret**

1. **Go to "Certificates & secrets"**
2. **Click "New client secret"**
3. **Add description: "EchoNote Webhook Secret"**
4. **Set expiration (recommend 24 months)**
5. **Copy the secret value** → `GRAPH_CLIENT_SECRET`

### **Step 3: Configure API Permissions**

Add these Microsoft Graph permissions:

**Application Permissions:**
- `Files.Read.All` - Read files in all site collections
- `Sites.Read.All` - Read items in all site collections  
- `User.Read.All` - Read all users' full profiles
- `Team.ReadBasic.All` - Read basic team information
- `Channel.ReadBasic.All` - Read basic channel information
- `ChannelMessage.Send` - Send messages to channels

**Grant admin consent** for all permissions.

### **Step 4: Setup Webhook Subscriptions**

1. **Run the webhook setup script:**
```bash
./scripts/setup-graph-webhook.sh
```

This creates webhook subscriptions for:
- OneDrive file changes
- SharePoint document changes

2. **Verify subscriptions:**
```bash
# Check the created subscriptions
cat webhook-subscriptions.json
```

### **Step 5: Test the System**

1. **Test webhook endpoint:**
```bash
./scripts/test-webhook.sh
```

2. **Test end-to-end:**
   - Upload a test video file to OneDrive or SharePoint
   - Check CloudWatch logs for processing
   - Verify notes are generated

3. **Monitor system health:**
```bash
./scripts/monitor.sh
```

## 📋 **Teams App Configuration (Optional)**

### **Step 1: Create Teams App**

1. **Go to [Teams Developer Portal](https://dev.teams.microsoft.com/)**
2. **Create a new app**
3. **Configure app manifest:**
   - Bot capabilities
   - Messaging extensions
   - Permissions for file access

### **Step 2: Configure Bot Framework**

1. **Create Bot Framework registration**
2. **Configure messaging endpoint**
3. **Set up OAuth2 connection for Microsoft Graph**

## 🔧 **Advanced Configuration**

### **Bedrock Model Access**

1. **Request Bedrock access:**
   - Go to AWS Console > Bedrock
   - Request access to Claude models
   - Wait for approval (can take 24-48 hours)

2. **Configure model permissions:**
   - Add Bedrock permissions to Lambda execution role
   - Test model access in Bedrock console

### **Transcribe Service Setup**

1. **Enable Amazon Transcribe:**
   - Go to AWS Console > Transcribe
   - No additional setup required for basic usage

2. **Configure IAM permissions:**
   - Lambda execution role already has Transcribe permissions
   - Test with a sample audio file

### **Monitoring and Alerting**

1. **Set up CloudWatch alarms:**
```bash
# Create alarms for Lambda errors
aws cloudwatch put-metric-alarm \
  --alarm-name "EchoNote-Lambda-Errors" \
  --alarm-description "Alert on Lambda function errors" \
  --metric-name Errors \
  --namespace AWS/Lambda \
  --statistic Sum \
  --period 300 \
  --threshold 1 \
  --comparison-operator GreaterThanOrEqualToThreshold
```

2. **Configure SNS notifications:**
   - Set up email notifications for critical events
   - Configure Slack/Teams notifications for alerts

## 🧪 **Testing the Implementation**

### **Test 1: Webhook Validation**
```bash
curl -X POST https://your-api-gateway-url/webhooks/msgraph \
  -H "Content-Type: application/json" \
  -d '{"validationToken": "test-token"}'
```

Expected response: `test-token`

### **Test 2: Mock Notification**
```bash
curl -X POST https://your-api-gateway-url/webhooks/msgraph \
  -H "Content-Type: application/json" \
  -d '{
    "value": [
      {
        "subscriptionId": "test-subscription",
        "changeType": "created",
        "resource": "/drives/test-drive/items/test-item",
        "resourceData": {
          "@odata.type": "#Microsoft.Graph.driveItem",
          "@odata.id": "drives/test-drive/items/test-item",
          "id": "test-item"
        }
      }
    ]
  }'
```

Expected response: `{"message": "Webhook processed successfully"}`

### **Test 3: End-to-End Test**
1. Upload a test video file to OneDrive
2. Check CloudWatch logs for processing
3. Verify DynamoDB tables have new entries
4. Check S3 buckets for processed files

## 🚨 **Troubleshooting**

### **Common Issues**

1. **Webhook not triggering:**
   - Check subscription status in Azure Portal
   - Verify endpoint URL is correct
   - Check Lambda function logs

2. **Transcription failures:**
   - Verify file format is supported (MP4, WAV, etc.)
   - Check Transcribe service limits
   - Review IAM permissions

3. **Notes generation issues:**
   - Check Bedrock model access
   - Verify input data format
   - Review prompt engineering

4. **Teams integration issues:**
   - Verify Graph API permissions
   - Check authentication tokens
   - Review Teams app configuration

### **Debug Commands**

```bash
# Check Lambda function logs
aws logs tail /aws/lambda/EchoNote-MsgraphWebhook --follow

# Check DynamoDB tables
aws dynamodb scan --table-name EchoNote-MeetingState

# Check S3 buckets
aws s3 ls s3://echonote-curated-data-your-account-ca-central-1 --recursive

# Test API Gateway
aws apigateway get-rest-apis --query 'items[?name==`EchoNote API`]'
```

## 📊 **Monitoring**

### **Key Metrics to Monitor**

1. **Lambda Functions:**
   - Invocations
   - Errors
   - Duration
   - Throttles

2. **DynamoDB:**
   - Read/Write capacity
   - Throttled requests
   - Item count

3. **S3:**
   - Request count
   - Data transfer
   - Storage usage

4. **API Gateway:**
   - Request count
   - 4xx/5xx errors
   - Latency

### **CloudWatch Dashboards**

Create custom dashboards for:
- System health overview
- Processing pipeline status
- Error rates and trends
- Cost monitoring

## 🔒 **Security Considerations**

### **Data Protection**
- All data encrypted at rest (KMS)
- Data encrypted in transit (TLS)
- PII data handling compliance
- GDPR/CCPA considerations

### **Access Control**
- IAM roles with least privilege
- Resource-based policies
- Cross-account access controls
- API Gateway authentication

### **Compliance**
- SOC 2 Type II considerations
- HIPAA compliance (if applicable)
- Industry-specific requirements
- Data residency

## 💰 **Cost Optimization**

### **Resource Right-Sizing**
- Lambda memory allocation
- DynamoDB capacity planning
- S3 storage class optimization
- API Gateway caching

### **Monitoring Costs**
- AWS Cost Explorer
- Budget alerts
- Resource tagging
- Reserved capacity planning

## 🚀 **Production Deployment**

### **Pre-Production Checklist**
- [ ] All tests passing
- [ ] Security review completed
- [ ] Performance testing done
- [ ] Monitoring configured
- [ ] Backup strategy implemented
- [ ] Documentation updated
- [ ] Team training completed

### **Go-Live Steps**
1. Deploy to production environment
2. Configure production webhooks
3. Set up monitoring and alerting
4. Conduct user acceptance testing
5. Create runbooks and procedures
6. Train support team

---

For additional support, refer to the main README.md or contact the development team.




