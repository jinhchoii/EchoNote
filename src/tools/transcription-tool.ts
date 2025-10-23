import { GetObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { GetTranscriptionJobCommand, StartTranscriptionJobCommand, TranscribeClient } from '@aws-sdk/client-transcribe';

const transcribeClient = new TranscribeClient({});
const s3Client = new S3Client({});

export interface TranscriptionJobConfig {
  meetingId: string;
  recordingS3Key: string;
  languageCode?: string;
  maxSpeakers?: number;
}

export interface TranscriptionResult {
  jobName: string;
  status: string;
  transcriptUri?: string;
  transcript?: any;
}

export class TranscriptionTool {
  /**
   * Start an asynchronous transcription job
   */
  static async startTranscription(config: TranscriptionJobConfig): Promise<TranscriptionResult> {
    const jobName = `echonote-${config.meetingId}-${Date.now()}`;
    
    try {
      const command = new StartTranscriptionJobCommand({
        TranscriptionJobName: jobName,
        Media: {
          MediaFileUri: `s3://${process.env.CURATED_DATA_BUCKET}/${config.recordingS3Key}`,
        },
        MediaFormat: 'mp4',
        LanguageCode: (config.languageCode || 'en-US') as any,
        OutputBucketName: process.env.CURATED_DATA_BUCKET!,
        OutputKey: `transcripts/${config.meetingId}/transcript.json`,
        Settings: {
          ShowSpeakerLabels: true,
          MaxSpeakerLabels: config.maxSpeakers || 10,
          ChannelIdentification: false,
          ShowAlternatives: true,
          MaxAlternatives: 3,
        },
        JobExecutionSettings: {
          AllowDeferredExecution: false,
          DataAccessRoleArn: process.env.TRANSCRIBE_ROLE_ARN,
        },
      });

      const response = await transcribeClient.send(command);
      
      return {
        jobName,
        status: response.TranscriptionJob?.TranscriptionJobStatus || 'UNKNOWN',
        transcriptUri: response.TranscriptionJob?.Transcript?.TranscriptFileUri,
      };
    } catch (error) {
      throw new Error(`Failed to start transcription job: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Get the status of a transcription job
   */
  static async getTranscriptionStatus(jobName: string): Promise<TranscriptionResult> {
    try {
      const command = new GetTranscriptionJobCommand({
        TranscriptionJobName: jobName,
      });

      const response = await transcribeClient.send(command);
      const job = response.TranscriptionJob;
      
      return {
        jobName,
        status: job?.TranscriptionJobStatus || 'UNKNOWN',
        transcriptUri: job?.Transcript?.TranscriptFileUri,
      };
    } catch (error) {
      throw new Error(`Failed to get transcription status: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Load transcript from S3
   */
  static async loadTranscript(transcriptS3Key: string): Promise<any> {
    try {
      const response = await s3Client.send(new GetObjectCommand({
        Bucket: process.env.CURATED_DATA_BUCKET!,
        Key: transcriptS3Key,
      }));

      if (!response.Body) {
        throw new Error('No transcript content found');
      }

      const chunks: Uint8Array[] = [];
      const stream = response.Body as NodeJS.ReadableStream;
      
    for await (const chunk of stream) {
      chunks.push(chunk as Uint8Array);
    }
      
      return JSON.parse(Buffer.concat(chunks).toString());
    } catch (error) {
      throw new Error(`Failed to load transcript: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Wait for transcription to complete with polling
   */
  static async waitForCompletion(jobName: string, maxWaitTime: number = 300000): Promise<TranscriptionResult> {
    const startTime = Date.now();
    const pollInterval = 10000; // 10 seconds

    while (Date.now() - startTime < maxWaitTime) {
      const result = await this.getTranscriptionStatus(jobName);
      
      if (result.status === 'COMPLETED') {
        return result;
      } else if (result.status === 'FAILED') {
        throw new Error(`Transcription job failed: ${jobName}`);
      }
      
      // Wait before next poll
      await new Promise(resolve => setTimeout(resolve, pollInterval));
    }

    throw new Error(`Transcription job timed out: ${jobName}`);
  }
}
