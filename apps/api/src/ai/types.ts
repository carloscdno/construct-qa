import type { Discipline, IssueStatus } from "@constructqa/shared";

export interface AIHistoricalIssue {
  id: string;
  title: string;
  description: string;
  discipline: Discipline;
  locationId: string;
  status: IssueStatus;
}

export interface AIAnalysisContext {
  projectId: string;
  title: string;
  description: string;
  discipline: Discipline;
  locationId: string;
  locationDetails?: string;
  historicalIssues: readonly AIHistoricalIssue[];
}

export interface AIProviderRequest {
  context: AIAnalysisContext;
  signal?: AbortSignal;
}

export interface AIProviderResult {
  model: string;
  output: unknown;
  usage?: {
    inputTokens: number;
    outputTokens: number;
  };
}

export interface AIProvider {
  analyze(request: AIProviderRequest): Promise<AIProviderResult>;
}

export type AIContextBuildResult =
  | {
      status: "READY";
      context: AIAnalysisContext;
    }
  | {
      status: "SKIPPED";
      reason: string;
    };

export interface AIPromptMessage {
  role: "system" | "user";
  content: string;
}

export interface AIPrompt {
  version: string;
  messages: readonly AIPromptMessage[];
}
