import type { AIAnalysisContext, AIPrompt } from "./types.js";
import {
  ISSUE_ANALYSIS_PROMPT_VERSION,
  ISSUE_ANALYSIS_SYSTEM_PROMPT,
} from "./prompts/issue-analysis.js";

function serializeAnalysisContext(context: AIAnalysisContext): string {
  return JSON.stringify({
    projectId: context.projectId,
    title: context.title,
    description: context.description,
    discipline: context.discipline,
    locationId: context.locationId,
    locationDetails: context.locationDetails,
    historicalIssues: context.historicalIssues.map((issue) => ({
      id: issue.id,
      title: issue.title,
      description: issue.description,
      discipline: issue.discipline,
      locationId: issue.locationId,
      status: issue.status,
    })),
  });
}

export function buildAnalysisPrompt(context: AIAnalysisContext): AIPrompt {
  return {
    version: ISSUE_ANALYSIS_PROMPT_VERSION,
    messages: [
      {
        role: "system",
        content: ISSUE_ANALYSIS_SYSTEM_PROMPT,
      },
      {
        role: "user",
        content: serializeAnalysisContext(context),
      },
    ],
  };
}
