export interface EvaluationCriteria {
  completeness: number;
  clarity: number;
  actionability: number;
  accuracy: number;
  overall: number;
}

export interface EvaluationResult {
  criteria: EvaluationCriteria;
  feedback: string[];
  recommendations: string[];
  needsRefinement: boolean;
  confidence: number;
}

export interface EvaluationRule {
  name: string;
  weight: number;
  evaluator: (notes: any) => number;
  feedback: (score: number) => string;
}

export class NotesEvaluationTool {
  private static rules: EvaluationRule[] = [
    {
      name: 'Summary Completeness',
      weight: 0.2,
      evaluator: (notes) => {
        if (!notes.summary || notes.summary.length < 50) return 0;
        if (notes.summary.length < 100) return 0.5;
        return 1;
      },
      feedback: (score) => score < 0.5 ? 'Summary is too brief or missing' : 'Summary is comprehensive',
    },
    {
      name: 'Action Items Quality',
      weight: 0.25,
      evaluator: (notes) => {
        if (!notes.actionItems || notes.actionItems.length === 0) return 0;
        const completeItems = notes.actionItems.filter((item: any) => 
          item.item && item.assignee && item.dueDate && item.assignee !== 'TBD' && item.dueDate !== 'TBD'
        );
        return completeItems.length / notes.actionItems.length;
      },
      feedback: (score) => score < 0.7 ? 'Action items need more detail (assignee, due date)' : 'Action items are well-defined',
    },
    {
      name: 'Topics Coverage',
      weight: 0.15,
      evaluator: (notes) => {
        if (!notes.topics || notes.topics.length === 0) return 0;
        return Math.min(notes.topics.length / 5, 1); // Expect at least 5 topics for a good meeting
      },
      feedback: (score) => score < 0.6 ? 'Limited topic coverage' : 'Good topic coverage',
    },
    {
      name: 'Decisions Clarity',
      weight: 0.15,
      evaluator: (notes) => {
        if (!notes.decisions || notes.decisions.length === 0) return 0.5; // Neutral if no decisions
        return Math.min(notes.decisions.length / 3, 1);
      },
      feedback: (score) => score < 0.5 ? 'Decisions not clearly captured' : 'Decisions well-documented',
    },
    {
      name: 'Next Steps Definition',
      weight: 0.15,
      evaluator: (notes) => {
        if (!notes.nextSteps || notes.nextSteps.length === 0) return 0;
        return Math.min(notes.nextSteps.length / 3, 1);
      },
      feedback: (score) => score < 0.5 ? 'Next steps need more definition' : 'Next steps are clear',
    },
    {
      name: 'Content Structure',
      weight: 0.1,
      evaluator: (notes) => {
        let score = 0;
        if (notes.summary) score += 0.2;
        if (notes.topics && notes.topics.length > 0) score += 0.2;
        if (notes.actionItems && notes.actionItems.length > 0) score += 0.2;
        if (notes.decisions && notes.decisions.length > 0) score += 0.2;
        if (notes.nextSteps && notes.nextSteps.length > 0) score += 0.2;
        return score;
      },
      feedback: (score) => score < 0.8 ? 'Content structure needs improvement' : 'Well-structured content',
    },
  ];

  /**
   * Evaluate the quality of generated notes
   */
  static evaluateNotes(notes: any): EvaluationResult {
    const criteria: EvaluationCriteria = {
      completeness: 0,
      clarity: 0,
      actionability: 0,
      accuracy: 0,
      overall: 0,
    };

    const feedback: string[] = [];
    const recommendations: string[] = [];

    // Calculate scores for each rule
    let totalWeight = 0;
    for (const rule of this.rules) {
      const score = rule.evaluator(notes);
      const weightedScore = score * rule.weight;
      
      criteria.overall += weightedScore;
      totalWeight += rule.weight;
      
      // Add feedback
      const ruleFeedback = rule.feedback(score);
      if (score < 0.7) {
        feedback.push(ruleFeedback);
      }

      // Add specific criteria scores
      if (rule.name.includes('Summary') || rule.name.includes('Topics')) {
        criteria.completeness += weightedScore;
      } else if (rule.name.includes('Action Items') || rule.name.includes('Next Steps')) {
        criteria.actionability += weightedScore;
      } else if (rule.name.includes('Decisions') || rule.name.includes('Structure')) {
        criteria.clarity += weightedScore;
      }
    }

    // Normalize scores
    criteria.overall = criteria.overall / totalWeight;
    criteria.completeness = Math.min(criteria.completeness / 0.35, 1);
    criteria.clarity = Math.min(criteria.clarity / 0.25, 1);
    criteria.actionability = Math.min(criteria.actionability / 0.4, 1);
    criteria.accuracy = criteria.overall; // Use overall as proxy for accuracy

    // Generate recommendations
    if (criteria.completeness < 0.7) {
      recommendations.push('Add more comprehensive summary and topic coverage');
    }
    if (criteria.actionability < 0.7) {
      recommendations.push('Improve action items with specific assignees and due dates');
    }
    if (criteria.clarity < 0.7) {
      recommendations.push('Enhance decision documentation and content structure');
    }

    // Determine if refinement is needed
    const needsRefinement = criteria.overall < 0.7 || feedback.length > 2;

    // Calculate confidence based on consistency of scores
    const scoreVariance = this.calculateVariance([
      criteria.completeness,
      criteria.clarity,
      criteria.actionability,
      criteria.accuracy,
    ]);
    const confidence = Math.max(0, 1 - scoreVariance);

    return {
      criteria,
      feedback,
      recommendations,
      needsRefinement,
      confidence,
    };
  }

  /**
   * Calculate variance of scores
   */
  private static calculateVariance(scores: number[]): number {
    const mean = scores.reduce((sum, score) => sum + score, 0) / scores.length;
    const variance = scores.reduce((sum, score) => sum + Math.pow(score - mean, 2), 0) / scores.length;
    return variance;
  }

  /**
   * Get detailed evaluation report
   */
  static getEvaluationReport(notes: any): string {
    const result = this.evaluateNotes(notes);
    
    let report = `# Notes Quality Evaluation Report\n\n`;
    
    report += `## Overall Score: ${(result.criteria.overall * 100).toFixed(1)}%\n\n`;
    
    report += `## Criteria Breakdown\n`;
    report += `- **Completeness**: ${(result.criteria.completeness * 100).toFixed(1)}%\n`;
    report += `- **Clarity**: ${(result.criteria.clarity * 100).toFixed(1)}%\n`;
    report += `- **Actionability**: ${(result.criteria.actionability * 100).toFixed(1)}%\n`;
    report += `- **Accuracy**: ${(result.criteria.accuracy * 100).toFixed(1)}%\n\n`;
    
    if (result.feedback.length > 0) {
      report += `## Issues Identified\n`;
      result.feedback.forEach(feedback => {
        report += `- ${feedback}\n`;
      });
      report += `\n`;
    }
    
    if (result.recommendations.length > 0) {
      report += `## Recommendations\n`;
      result.recommendations.forEach(rec => {
        report += `- ${rec}\n`;
      });
      report += `\n`;
    }
    
    report += `## Refinement Needed: ${result.needsRefinement ? 'Yes' : 'No'}\n`;
    report += `## Confidence: ${(result.confidence * 100).toFixed(1)}%\n`;
    
    return report;
  }

  /**
   * Check if notes meet minimum quality standards
   */
  static meetsQualityStandards(notes: any): boolean {
    const result = this.evaluateNotes(notes);
    return result.criteria.overall >= 0.6 && !result.needsRefinement;
  }
}

