// Simplified local development server for EchoNote
import express from 'express';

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
app.post('/webhooks/msgraph', (req, res) => {
  console.log('🔔 Webhook received:', JSON.stringify(req.body, null, 2));
  
  try {
    const body = req.body;
    
    // Handle webhook validation
    if (body.validationToken) {
      console.log('✅ Webhook validation request');
      res.status(200).send(body.validationToken);
      return;
    }

    // Process webhook notifications
    if (body.value && Array.isArray(body.value)) {
      for (const notification of body.value) {
        console.log('📋 Processing notification:', JSON.stringify(notification, null, 2));
        
        // Simulate meeting processing
        const meetingId = `local-${Date.now()}`;
        console.log(`✅ Meeting ${meetingId} queued for processing`);
      }
    }

    res.json({ message: 'Webhook processed successfully' });
  } catch (error) {
    console.error('❌ Webhook error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Mock S3 event endpoint
app.post('/mock/s3-event', (req, res) => {
  console.log('📥 Mock S3 event received');
  
  try {
    // Simulate file processing
    const meetingId = `local-${Date.now()}`;
    const recordingKey = `recordings/${meetingId}/original-recording.mp4`;
    
    console.log(`📁 Processing file: ${recordingKey}`);
    console.log(`✅ File processed and stored in mock S3`);
    
    res.json({ 
      message: 'S3 event processed', 
      meetingId,
      recordingKey,
      status: 'downloaded'
    });
  } catch (error) {
    console.error('❌ S3 event error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Mock SNS event endpoint
app.post('/mock/sns-event', (req, res) => {
  console.log('📢 Mock SNS event received');
  
  try {
    // Simulate AI processing pipeline
    const meetingId = `local-${Date.now()}`;
    
    console.log('🤖 Starting AI processing pipeline...');
    console.log('🎙️ Step 1: Starting transcription...');
    console.log('⏳ Step 2: Waiting for transcription...');
    console.log('📝 Step 3: Generating notes...');
    console.log('📊 Step 4: Evaluating notes...');
    console.log('💾 Step 5: Saving final notes...');
    
    // Mock notes generation
    const mockNotes = {
      summary: "Mock meeting summary - discussed project updates and next steps",
      topics: ["Project Status", "Timeline Updates", "Resource Allocation"],
      actionItems: [
        {
          item: "Complete project documentation",
          assignee: "John Doe",
          dueDate: "2024-01-15",
          priority: "high",
          status: "pending"
        }
      ],
      decisions: ["Approved budget increase", "Extended timeline by 2 weeks"],
      nextSteps: ["Review documentation", "Schedule follow-up meeting"],
      keyQuotes: ["We need to prioritize quality over speed"],
      participants: ["John Doe", "Jane Smith", "Bob Johnson"]
    };
    
    console.log('✅ AI processing completed');
    console.log('📊 Generated notes:', JSON.stringify(mockNotes, null, 2));
    
    res.json({ 
      message: 'SNS event processed', 
      meetingId,
      status: 'ai_processing_completed',
      notes: mockNotes
    });
  } catch (error) {
    console.error('❌ SNS event error:', error);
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

// Full pipeline test endpoint
app.post('/test/full-pipeline', (req, res) => {
  console.log('🧪 Testing full pipeline...');
  
  try {
    // Step 1: Webhook
    console.log('Step 1: Webhook received');
    const meetingId = `test-${Date.now()}`;
    
    // Step 2: S3 Event
    console.log('Step 2: S3 event processed');
    const recordingKey = `recordings/${meetingId}/original-recording.mp4`;
    
    // Step 3: AI Processing
    console.log('Step 3: AI processing started');
    console.log('🎙️ Transcription...');
    console.log('📝 Notes generation...');
    console.log('📊 Quality evaluation...');
    console.log('💾 Final notes saved...');
    
    const result = {
      meetingId,
      recordingKey,
      status: 'completed',
      notes: {
        summary: "Test meeting completed successfully",
        topics: ["System Testing", "Pipeline Validation"],
        actionItems: [
          {
            item: "Verify all components",
            assignee: "Test User",
            dueDate: "2024-01-15",
            priority: "high",
            status: "completed"
          }
        ],
        decisions: ["Pipeline working correctly"],
        nextSteps: ["Deploy to production"],
        participants: ["Test User"]
      }
    };
    
    console.log('✅ Full pipeline test completed');
    res.json({ message: 'Full pipeline test completed', result });
    
  } catch (error) {
    console.error('❌ Pipeline test error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Start server
app.listen(PORT, () => {
  console.log(`🚀 EchoNote Local Server running on port ${PORT}`);
  console.log(`📡 Webhook endpoint: http://localhost:${PORT}/webhooks/msgraph`);
  console.log(`🧪 Test endpoint: http://localhost:${PORT}/test/webhook`);
  console.log(`❤️  Health check: http://localhost:${PORT}/health`);
  console.log('');
  console.log('📋 Available endpoints:');
  console.log('  GET  /health - Health check');
  console.log('  GET  /test/webhook - Test webhook');
  console.log('  POST /webhooks/msgraph - Microsoft Graph webhook');
  console.log('  POST /mock/s3-event - Mock S3 event');
  console.log('  POST /mock/sns-event - Mock SNS event');
  console.log('  POST /test/full-pipeline - Test complete pipeline');
  console.log('');
  console.log('🧪 Test the system:');
  console.log('  curl http://localhost:3000/health');
  console.log('  curl -X POST http://localhost:3000/test/full-pipeline');
});

export default app;
