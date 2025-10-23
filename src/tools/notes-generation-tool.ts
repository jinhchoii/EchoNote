import { BedrockRuntimeClient, InvokeModelCommand } from '@aws-sdk/client-bedrock-runtime';
import { PutObjectCommand, S3Client } from '@aws-sdk/client-s3';

const bedrockClient = new BedrockRuntimeClient({});
const s3Client = new S3Client({});

export interface NotesGenerationConfig {
  meetingId: string;
  transcript: any;
  template?: string;
  focusAreas?: string[];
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

export class NotesGenerationTool {
  /**
   * Generate structured meeting notes from transcript
   */
  static async generateNotes(config: NotesGenerationConfig): Promise<GeneratedNotes> {
    try {
      const prompt = this.buildPrompt(config);
      
      const command = new InvokeModelCommand({
        modelId: process.env.BEDROCK_MODEL_ID || 'anthropic.claude-3-sonnet-20240229-v1:0',
        body: JSON.stringify({
          anthropic_version: 'bedrock-2023-05-31',
          max_tokens: 4000,
          temperature: 0.3,
          messages: [
            {
              role: 'user',
              content: prompt,
            },
          ],
        }),
      });

      const response = await bedrockClient.send(command);
      const responseBody = JSON.parse(new TextDecoder().decode(response.body));
      const notesContent = responseBody.content[0].text;

      // Parse the JSON response
      const notesData = JSON.parse(notesContent);

      // Validate the response structure
      const validatedNotes = this.validateNotesStructure(notesData);

      // Save to S3
      await this.saveNotesToS3(config.meetingId, validatedNotes);

      return validatedNotes;
    } catch (error) {
      throw new Error(`Failed to generate notes: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Build the prompt for note generation
   */
  private static buildPrompt(config: NotesGenerationConfig): string {
    const focusAreasText = config.focusAreas?.length 
      ? `\n\nFocus Areas: ${config.focusAreas.join(', ')}`
      : '';

    return `Please analyze the following meeting transcript and generate comprehensive, structured meeting notes.

Meeting Transcript:
${JSON.stringify(config.transcript, null, 2)}${focusAreasText}

Please provide a JSON response with the following structure:
{
  "summary": "A concise 2-3 sentence summary of the meeting",
  "topics": ["List of main topics discussed"],
  "actionItems": [
    {
      "item": "Description of the action item",
      "assignee": "Person responsible",
      "dueDate": "Due date (YYYY-MM-DD format)",
      "priority": "high|medium|low",
      "status": "pending"
    }
  ],
  "decisions": ["List of decisions made during the meeting"],
  "nextSteps": ["List of next steps or follow-up items"],
  "keyQuotes": ["Important quotes or statements from the meeting"],
  "participants": ["List of meeting participants if identifiable"]
}

Guidelines:
- Be specific and actionable
- Extract clear action items with assignees and due dates
- Identify key decisions and their rationale
- Capture important quotes or statements
- Ensure all dates are in YYYY-MM-DD format
- If information is not available, use appropriate defaults (e.g., "TBD" for missing assignees)
- Focus on business value and next steps
- Maintain professional tone while being comprehensive`;
  }

  /**
   * Validate and ensure proper structure of generated notes
   */
  private static validateNotesStructure(notes: any): GeneratedNotes {
    return {
      summary: notes.summary || 'No summary available',
      topics: Array.isArray(notes.topics) ? notes.topics : [],
      actionItems: Array.isArray(notes.actionItems) 
        ? notes.actionItems.map((item: any) => ({
            item: item.item || 'Unspecified action item',
            assignee: item.assignee || 'TBD',
            dueDate: item.dueDate || 'TBD',
            priority: item.priority || 'medium',
            status: item.status || 'pending',
          }))
        : [],
      decisions: Array.isArray(notes.decisions) ? notes.decisions : [],
      nextSteps: Array.isArray(notes.nextSteps) ? notes.nextSteps : [],
      keyQuotes: Array.isArray(notes.keyQuotes) ? notes.keyQuotes : [],
      participants: Array.isArray(notes.participants) ? notes.participants : [],
    };
  }

  /**
   * Save generated notes to S3
   */
  private static async saveNotesToS3(meetingId: string, notes: GeneratedNotes): Promise<void> {
    const notesKey = `notes/${meetingId}/generated-notes.json`;
    
    await s3Client.send(new PutObjectCommand({
      Bucket: process.env.CURATED_DATA_BUCKET!,
      Key: notesKey,
      Body: JSON.stringify(notes, null, 2),
      ContentType: 'application/json',
      Metadata: {
        'meeting-id': meetingId,
        'generated-at': new Date().toISOString(),
        'version': '1.0',
      },
    }));
  }

  /**
   * Generate markdown version of notes
   */
  static generateMarkdown(notes: GeneratedNotes): string {
    const actionItemsList = notes.actionItems
      .map(item => `- [ ] **${item.item}** (Assigned to: ${item.assignee}, Due: ${item.dueDate}, Priority: ${item.priority})`)
      .join('\n');

    const keyQuotesList = notes.keyQuotes
      ?.map(quote => `> "${quote}"`)
      .join('\n\n') || '';

    return `# Meeting Notes

## Summary
${notes.summary}

## Topics Discussed
${notes.topics.map(topic => `- ${topic}`).join('\n')}

## Action Items
${actionItemsList || 'No action items identified'}

## Decisions Made
${notes.decisions.map(decision => `- ${decision}`).join('\n') || 'No decisions recorded'}

## Next Steps
${notes.nextSteps.map(step => `- ${step}`).join('\n') || 'No next steps defined'}

## Key Quotes
${keyQuotesList || 'No key quotes captured'}

## Participants
${notes.participants?.map(participant => `- ${participant}`).join('\n') || 'Participants not identified'}

---
*Generated by EchoNote AI Assistant on ${new Date().toISOString()}*`;
  }
}
