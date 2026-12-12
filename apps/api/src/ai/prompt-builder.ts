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
    ...(context.location
      ? {
          location: {
            id: context.location.id,
            building: context.location.building,
            level: context.location.level,
            ...(context.location.zone !== undefined
              ? { zone: context.location.zone }
              : {}),
          },
        }
      : {}),
    locationDetails: context.locationDetails,
    ...(context.referencedDocument
      ? {
          referencedDocument: {
            documentNumber: context.referencedDocument.documentNumber,
            title: context.referencedDocument.title,
            discipline: context.referencedDocument.discipline,
            currentRevision: context.referencedDocument.currentRevision,
          },
        }
      : {}),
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
