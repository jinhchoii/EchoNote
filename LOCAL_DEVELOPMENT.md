# EchoNote Local Development Guide

This guide shows you how to build and test EchoNote locally without AWS Builder tools or cloud deployment.

## 🏠 **Local Development Setup**

### **Prerequisites**
- Node.js 18+
- npm or yarn
- No AWS account required!

### **Quick Start**

1. **Install dependencies:**
```bash
npm install
```

2. **Start local development server:**
```bash
npm run dev
```

3. **Test the system:**
```bash
./scripts/test-local.sh
```

## 🚀 **What You Get**

### **Local Development Server**
- Express.js server running on `http://localhost:3000`
- Mock AWS services (DynamoDB, S3, SNS, Bedrock, Transcribe)
- Full processing pipeline simulation
- Real-time logging and monitoring

### **Available Endpoints**

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/health` | GET | Health check |
| `/test/webhook` | GET | Test webhook status |
| `/webhooks/msgraph` | POST | Microsoft Graph webhook |
| `/mock/s3-event` | POST | Mock S3 event trigger |
| `/mock/sns-event` | POST | Mock SNS event trigger |

## 🧪 **Testing the System**

### **Test 1: Health Check**
```bash
curl http://localhost:3000/health
```

### **Test 2: Webhook Validation**
```bash
curl -X POST http://localhost:3000/webhooks/msgraph \
  -H "Content-Type: application/json" \
  -d '{"validationToken": "test-token"}'
```

### **Test 3: Full Pipeline Test**
```bash
# Step 1: Trigger webhook
curl -X POST http://localhost:3000/webhooks/msgraph \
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

# Step 2: Trigger S3 event
curl -X POST http://localhost:3000/mock/s3-event

# Step 3: Trigger AI processing
curl -X POST http://localhost:3000/mock/sns-event
```

## 🔧 **How It Works**

### **Mock Services**

1. **Mock DynamoDB** - In-memory storage for meeting state and artifacts
2. **Mock S3** - In-memory file storage for recordings and notes
3. **Mock SNS** - Console logging for notifications
4. **Mock Bedrock** - AI responses based on prompt content
5. **Mock Transcribe** - Simulated transcription processing

### **Processing Pipeline**

1. **Webhook Received** → Mock DynamoDB stores meeting state
2. **S3 Event** → Mock file download and storage
3. **SNS Event** → AI processing pipeline:
   - Transcription (simulated)
   - Notes generation (mock AI)
   - Quality evaluation
   - Final notes creation

### **Real-time Monitoring**

Watch the console logs to see:
- Webhook processing
- File downloads
- AI processing steps
- Notes generation
- Final results

## 📊 **Local Development Features**

### **No Cloud Dependencies**
- ✅ No AWS account required
- ✅ No API keys needed
- ✅ No external services
- ✅ Offline development

### **Full Functionality**
- ✅ Complete processing pipeline
- ✅ Mock AI responses
- ✅ Simulated file handling
- ✅ Real-time logging

### **Easy Testing**
- ✅ Automated test scripts
- ✅ Manual endpoint testing
- ✅ Pipeline simulation
- ✅ Error handling

## 🛠️ **Development Workflow**

### **1. Start Development**
```bash
npm run dev
```

### **2. Test Individual Components**
```bash
# Test webhook
curl -X POST http://localhost:3000/webhooks/msgraph \
  -H "Content-Type: application/json" \
  -d '{"validationToken": "test"}'

# Test S3 event
curl -X POST http://localhost:3000/mock/s3-event

# Test AI processing
curl -X POST http://localhost:3000/mock/sns-event
```

### **3. Monitor Processing**
Watch the console for:
- Webhook validation
- File processing
- AI generation
- Notes creation

### **4. Debug Issues**
- Check console logs
- Test individual endpoints
- Verify mock data
- Review processing steps

## 🔍 **Debugging**

### **Common Issues**

1. **Server not starting:**
   - Check if port 3000 is available
   - Verify Node.js version (18+)
   - Check for missing dependencies

2. **Tests failing:**
   - Ensure server is running
   - Check endpoint URLs
   - Verify JSON formatting

3. **Processing issues:**
   - Check console logs
   - Verify mock data
   - Review processing steps

### **Debug Commands**

```bash
# Check server status
curl http://localhost:3000/health

# Test webhook
curl -X POST http://localhost:3000/webhooks/msgraph \
  -H "Content-Type: application/json" \
  -d '{"validationToken": "debug"}'

# Run all tests
./scripts/test-local.sh
```

## 📝 **Customization**

### **Modify Mock Responses**

Edit `src/local/mock-aws-services.ts` to customize:
- AI responses
- File processing
- Database operations
- Notification handling

### **Add New Endpoints**

Edit `src/local/local-server.ts` to add:
- New API endpoints
- Custom processing logic
- Additional test routes

### **Extend Mock Services**

Add new mock services in `src/local/mock-aws-services.ts`:
- Additional AWS services
- Custom business logic
- Enhanced data handling

## 🚀 **Production Deployment**

When ready for production:

1. **Deploy to AWS:**
```bash
npm run deploy
```

2. **Configure Microsoft Graph:**
```bash
./scripts/setup-graph-webhook.sh
```

3. **Test with real services:**
```bash
./scripts/test-webhook.sh
```

## 📚 **Additional Resources**

- **README.md** - Project overview
- **IMPLEMENTATION_GUIDE.md** - AWS setup
- **DEPLOYMENT.md** - Production deployment
- **src/local/** - Local development code

## 🎯 **Benefits of Local Development**

### **Fast Iteration**
- No cloud deployment delays
- Instant feedback
- Easy debugging

### **Cost Effective**
- No AWS charges
- No API usage costs
- Free development

### **Learning**
- Understand the architecture
- Test different scenarios
- Experiment with features

### **Team Collaboration**
- Share local setup
- Consistent environment
- Easy onboarding

---

Start your local development server with `npm run dev` and begin building EchoNote without any cloud dependencies! 🚀
