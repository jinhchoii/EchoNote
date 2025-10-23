// Standalone local server - no AWS dependencies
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

// In-memory storage
const mockData = {
  meetings: new Map(),
  artifacts: new Map(),
  files: new Map()
};

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({ 
    status: 'healthy', 
    timestamp: new Date().toISOString(),
    service: 'EchoNote Standalone Server',
    meetings: mockData.meetings.size,
    artifacts: mockData.artifacts.size,
    files: mockData.files.size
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
        
        // Create meeting record
        const meetingId = `meeting-${Date.now()}`;
        const meeting = {
          meetingId,
          timestamp: Date.now(),
          status: 'webhook_received',
          driveId: notification.resourceData?.id || 'mock-drive-id',
          itemId: notification.resourceData?.id || 'mock-item-id',
          resourceUrl: notification.resource,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        };
        
        mockData.meetings.set(meetingId, meeting);
        console.log(`✅ Meeting ${meetingId} created and queued for processing`);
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
    const meetingId = `meeting-${Date.now()}`;
    const recordingKey = `recordings/${meetingId}/original-recording.mp4`;
    
    // Create mock file
    const mockFile = {
      key: recordingKey,
      content: 'Mock video file content',
      size: 1024000,
      contentType: 'video/mp4',
      uploadedAt: new Date().toISOString()
    };
    
    mockData.files.set(recordingKey, mockFile);
    
    // Update meeting status
    const meeting = mockData.meetings.get(meetingId) || {
      meetingId,
      timestamp: Date.now(),
      status: 'recording_downloaded',
      createdAt: new Date().toISOString()
    };
    
    (meeting as any).status = 'recording_downloaded';
    (meeting as any).recordingKey = recordingKey;
    (meeting as any).fileSize = mockFile.size;
    (meeting as any).updatedAt = new Date().toISOString();
    
    mockData.meetings.set(meetingId, meeting);
    
    console.log(`📁 Processing file: ${recordingKey}`);
    console.log(`✅ File processed and stored (${mockFile.size} bytes)`);
    
    res.json({ 
      message: 'S3 event processed', 
      meetingId,
      recordingKey,
      fileSize: mockFile.size,
      status: 'downloaded'
    });
  } catch (error) {
    console.error('❌ S3 event error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Mock SNS event endpoint (AI Processing)
app.post('/mock/sns-event', (req, res) => {
  console.log('📢 Mock SNS event received');
  
  try {
    const meetingId = `meeting-${Date.now()}`;
    
    console.log('🤖 Starting AI processing pipeline...');
    console.log('🎙️ Step 1: Starting transcription...');
    
    // Simulate transcription delay
    setTimeout(() => {
      console.log('⏳ Step 2: Transcription completed');
      console.log('📝 Step 3: Generating notes...');
      
      // Generate mock notes
      const mockNotes = {
        summary: "Mock meeting summary - discussed project updates, timeline changes, and resource allocation. Key decisions were made about budget and next steps.",
        topics: [
          "Project Status Update",
          "Timeline Changes", 
          "Resource Allocation",
          "Budget Approval",
          "Next Steps Planning"
        ],
        actionItems: [
          {
            item: "Complete project documentation",
            assignee: "John Doe",
            dueDate: "2024-01-15",
            priority: "high",
            status: "pending"
          },
          {
            item: "Review budget proposal",
            assignee: "Jane Smith", 
            dueDate: "2024-01-20",
            priority: "medium",
            status: "pending"
          },
          {
            item: "Schedule follow-up meeting",
            assignee: "Bob Johnson",
            dueDate: "2024-01-25",
            priority: "low",
            status: "pending"
          }
        ],
        decisions: [
          "Approved budget increase of 15%",
          "Extended project timeline by 2 weeks",
          "Hired additional developer for the team"
        ],
        nextSteps: [
          "Review and approve documentation",
          "Schedule team meeting for next week",
          "Prepare budget presentation for stakeholders"
        ],
        keyQuotes: [
          "We need to prioritize quality over speed",
          "The budget increase is justified given the scope",
          "Let's schedule a follow-up in two weeks"
        ],
        participants: [
          "John Doe (Project Manager)",
          "Jane Smith (Finance)",
          "Bob Johnson (Development Lead)",
          "Alice Wilson (Stakeholder)"
        ]
      };
      
      console.log('📊 Step 4: Evaluating notes quality...');
      console.log('✅ Step 5: Notes generated successfully');
      console.log('💾 Step 6: Saving final notes...');
      
      // Store notes
      const notesKey = `notes/${meetingId}/final-notes.json`;
      const markdownKey = `notes/${meetingId}/final-notes.md`;
      
      mockData.artifacts.set(notesKey, {
        meetingId,
        type: 'generated_notes',
        content: mockNotes,
        createdAt: new Date().toISOString()
      });
      
      // Generate markdown
      const markdownContent = generateMarkdownNotes(mockNotes);
      mockData.artifacts.set(markdownKey, {
        meetingId,
        type: 'final_notes',
        content: markdownContent,
        createdAt: new Date().toISOString()
      });
      
      // Update meeting status
      const meeting = mockData.meetings.get(meetingId) || {
        meetingId,
        timestamp: Date.now(),
        status: 'ai_processing_completed',
        createdAt: new Date().toISOString()
      };
      
      meeting.status = 'ai_processing_completed';
      meeting.results = mockNotes;
      meeting.updatedAt = new Date().toISOString();
      
      mockData.meetings.set(meetingId, meeting);
      
      console.log('🎉 AI processing completed successfully!');
      console.log('📊 Generated notes:', JSON.stringify(mockNotes, null, 2));
      
    }, 2000); // 2 second delay to simulate processing
    
    res.json({ 
      message: 'SNS event processed - AI processing started', 
      meetingId,
      status: 'ai_processing_started',
      note: 'Processing will complete in ~2 seconds'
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
    },
    stats: {
      meetings: mockData.meetings.size,
      artifacts: mockData.artifacts.size,
      files: mockData.files.size
    }
  });
});

// Full pipeline test endpoint
app.post('/test/full-pipeline', (req, res) => {
  console.log('🧪 Testing full pipeline...');
  
  try {
    const meetingId = `test-${Date.now()}`;
    
    // Step 1: Webhook
    console.log('Step 1: Webhook received');
    const meeting = {
      meetingId,
      timestamp: Date.now(),
      status: 'webhook_received',
      driveId: 'test-drive-id',
      itemId: 'test-item-id',
      resourceUrl: '/drives/test-drive/items/test-item',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    mockData.meetings.set(meetingId, meeting);
    
    // Step 2: S3 Event
    console.log('Step 2: S3 event processed');
    const recordingKey = `recordings/${meetingId}/original-recording.mp4`;
    const mockFile = {
      key: recordingKey,
      content: 'Test video file content',
      size: 2048000,
      contentType: 'video/mp4',
      uploadedAt: new Date().toISOString()
    };
    mockData.files.set(recordingKey, mockFile);
    
    meeting.status = 'recording_downloaded';
    (meeting as any).recordingKey = recordingKey;
    (meeting as any).fileSize = mockFile.size;
    meeting.updatedAt = new Date().toISOString();
    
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
        summary: "Test meeting completed successfully - all systems working properly",
        topics: ["System Testing", "Pipeline Validation", "Component Verification"],
        actionItems: [
          {
            item: "Verify all components are working",
            assignee: "Test User",
            dueDate: "2024-01-15",
            priority: "high",
            status: "completed"
          },
          {
            item: "Document test results",
            assignee: "Test User",
            dueDate: "2024-01-16",
            priority: "medium",
            status: "pending"
          }
        ],
        decisions: ["Pipeline is working correctly", "Ready for production deployment"],
        nextSteps: ["Deploy to production", "Monitor system performance"],
        keyQuotes: ["All tests passed successfully", "System is ready for production"],
        participants: ["Test User", "System Administrator"]
      }
    };
    
    (meeting as any).status = 'ai_processing_completed';
    (meeting as any).results = result.notes;
    (meeting as any).updatedAt = new Date().toISOString();
    
    console.log('✅ Full pipeline test completed');
    res.json({ message: 'Full pipeline test completed', result });
    
  } catch (error) {
    console.error('❌ Pipeline test error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get all meetings
app.get('/meetings', (req, res) => {
  const meetings = Array.from(mockData.meetings.values());
  res.json({ meetings, count: meetings.length });
});

// Get meeting by ID
app.get('/meetings/:id', (req, res) => {
  const meeting = mockData.meetings.get(req.params.id);
  if (meeting) {
    res.json(meeting);
  } else {
    res.status(404).json({ error: 'Meeting not found' });
  }
});

// Get all artifacts
app.get('/artifacts', (req, res) => {
  const artifacts = Array.from(mockData.artifacts.values());
  res.json({ artifacts, count: artifacts.length });
});

// Helper function to generate markdown
function generateMarkdownNotes(notes: any): string {
  const actionItemsList = notes.actionItems
    .map((item: any) => `- [ ] **${item.item}** (Assigned to: ${item.assignee}, Due: ${item.dueDate}, Priority: ${item.priority})`)
    .join('\n');

  const keyQuotesList = notes.keyQuotes
    .map((quote: string) => `> "${quote}"`)
    .join('\n\n');

  return `# Meeting Notes

## Summary
${notes.summary}

## Topics Discussed
${notes.topics.map((topic: string) => `- ${topic}`).join('\n')}

## Action Items
${actionItemsList || 'No action items'}

## Decisions Made
${notes.decisions.map((decision: string) => `- ${decision}`).join('\n') || 'No decisions recorded'}

## Next Steps
${notes.nextSteps.map((step: string) => `- ${step}`).join('\n') || 'No next steps defined'}

## Key Quotes
${keyQuotesList || 'No key quotes captured'}

## Participants
${notes.participants.map((participant: string) => `- ${participant}`).join('\n') || 'Participants not identified'}

---
*Generated by EchoNote AI Assistant on ${new Date().toISOString()}*`;
}

// Start server
app.listen(PORT, () => {
  console.log(`🚀 EchoNote Standalone Server running on port ${PORT}`);
  console.log(`📡 Webhook endpoint: http://localhost:${PORT}/webhooks/msgraph`);
  console.log(`🧪 Test endpoint: http://localhost:${PORT}/test/webhook`);
  console.log(`❤️  Health check: http://localhost:${PORT}/health`);
  console.log('');
  console.log('📋 Available endpoints:');
  console.log('  GET  /health - Health check');
  console.log('  GET  /test/webhook - Test webhook');
  console.log('  GET  /meetings - List all meetings');
  console.log('  GET  /meetings/:id - Get specific meeting');
  console.log('  GET  /artifacts - List all artifacts');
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
