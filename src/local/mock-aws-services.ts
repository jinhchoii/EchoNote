// Mock AWS services for local development

// Mock DynamoDB
export class MockDynamoDB {
  private static data: Map<string, any> = new Map();

  static async put(params: any): Promise<any> {
    const key = `${params.TableName}-${JSON.stringify(params.Item)}`;
    this.data.set(key, params.Item);
    return { $metadata: { httpStatusCode: 200 } };
  }

  static async update(params: any): Promise<any> {
    const key = `${params.TableName}-${JSON.stringify(params.Key)}`;
    this.data.set(key, { ...this.data.get(key), ...params.ExpressionAttributeValues });
    return { $metadata: { httpStatusCode: 200 } };
  }

  static async get(params: any): Promise<any> {
    const key = `${params.TableName}-${JSON.stringify(params.Key)}`;
    return { Item: this.data.get(key), $metadata: { httpStatusCode: 200 } };
  }

  static async scan(params: any): Promise<any> {
    const items = Array.from(this.data.values()).filter(item => 
      item.meetingId || item.artifactType
    );
    return { Items: items, $metadata: { httpStatusCode: 200 } };
  }
}

// Mock S3
export class MockS3 {
  private static data: Map<string, Buffer> = new Map();

  static async getObject(params: any): Promise<any> {
    const key = `${params.Bucket}/${params.Key}`;
    const data = this.data.get(key);
    if (!data) {
      throw new Error('Object not found');
    }
    return { Body: data, $metadata: { httpStatusCode: 200 } };
  }

  static async putObject(params: any): Promise<any> {
    const key = `${params.Bucket}/${params.Key}`;
    this.data.set(key, params.Body);
    return { $metadata: { httpStatusCode: 200 } };
  }

  static async listObjects(params: any): Promise<any> {
    const prefix = params.Prefix || '';
    const keys = Array.from(this.data.keys())
      .filter(key => key.includes(prefix))
      .map(key => ({ Key: key.split('/').pop() }));
    return { Contents: keys, $metadata: { httpStatusCode: 200 } };
  }
}

// Mock SNS
export class MockSNS {
  static async publish(params: any): Promise<any> {
    console.log('📢 SNS Message:', JSON.stringify(params, null, 2));
    return { MessageId: 'mock-message-id', $metadata: { httpStatusCode: 200 } };
  }
}

// Mock Bedrock
export class MockBedrock {
  static async invokeModel(params: any): Promise<any> {
    const body = JSON.parse(params.body);
    const prompt = body.messages[0].content;
    
    // Mock response based on prompt content
    let response = '';
    if (prompt.includes('transcript')) {
      response = JSON.stringify({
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
      });
    } else {
      response = "Mock AI response for: " + prompt.substring(0, 100);
    }

    return {
      body: new TextEncoder().encode(JSON.stringify({
        content: [{ text: response }]
      })),
      $metadata: { httpStatusCode: 200 }
    };
  }
}

// Mock Transcribe
export class MockTranscribe {
  static async startTranscriptionJob(params: any): Promise<any> {
    console.log('🎙️ Starting transcription job:', params.TranscriptionJobName);
    return {
      TranscriptionJob: {
        TranscriptionJobName: params.TranscriptionJobName,
        TranscriptionJobStatus: 'IN_PROGRESS'
      },
      $metadata: { httpStatusCode: 200 }
    };
  }

  static async getTranscriptionJob(params: any): Promise<any> {
    return {
      TranscriptionJob: {
        TranscriptionJobName: params.TranscriptionJobName,
        TranscriptionJobStatus: 'COMPLETED',
        Transcript: {
          TranscriptFileUri: 's3://mock-bucket/transcript.json'
        }
      },
      $metadata: { httpStatusCode: 200 }
    };
  }
}

// Mock Microsoft Graph
export class MockGraphClient {
  static async getAccessToken(): Promise<string> {
    return 'mock-access-token';
  }

  static async postMessage(params: any): Promise<any> {
    console.log('📱 Teams message posted:', JSON.stringify(params, null, 2));
    return {
      id: 'mock-message-id',
      webUrl: 'https://teams.microsoft.com/mock'
    };
  }
}
