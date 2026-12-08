import type { AIProvider } from "../ai/types.js";

import type { ValidationResult } from "@constructqa/shared";

import type { EvaluationCase, EvaluationDataset } from "./schemas.js";

import type {
  CaseEvaluationResult,
  EvaluationMetrics,
  TokenUsage,
} from "./types.js";

import type { ExecutionBudgetSnapshot } from "./execution-budget.js";

import type { RetryPolicy } from "./retry-policy.js";

export type ProviderCallStatus = "COMPLETED" | "FAILED";

export interface ProviderErrorDetails {
  name: string;
  code?: string;
  httpStatus?: number;
}

export interface ProviderCallTelemetry {
  status: ProviderCallStatus;
  durationMs: number;
  model?: string;
  usage?: TokenUsage;
  rawOutput?: unknown;
  error?: ProviderErrorDetails;
}

export type OutputValidationStatus = "NOT_EXECUTED" | "VALID" | "INVALID";

export interface OutputValidationTelemetry {
  status: OutputValidationStatus;
  violationCodes: string[];
}

export interface EvaluationRunLimits {
  maxCases: number;
  maxProviderCalls: number;
  maxTotalTokens: number;
}

export interface EvaluationRetryOptions {
  policy?: Partial<RetryPolicy>;
  unknownUsageReservation?: number;
}

export interface EvaluationRunOptions {
  provider: AIProvider;
  configuredModel: string;
  limits: EvaluationRunLimits;
  maxCandidates?: number;
  signal?: AbortSignal;
  retry?: EvaluationRetryOptions;
}
export type EvaluationStopReason =
  | "COMPLETED"
  | "CASE_LIMIT_REACHED"
  | "PROVIDER_CALL_LIMIT_REACHED"
  | "TOKEN_LIMIT_REACHED"
  | "INSUFFICIENT_TOKEN_BUDGET"
  | "TOKEN_USAGE_UNAVAILABLE"
  | "CANCELLED";

export interface EvaluationScenarioExecution {
  testCase: EvaluationCase;
  assessment: ValidationResult;
  evaluation: CaseEvaluationResult;
  providerCalls: ProviderCallTelemetry[];
  outputValidation: OutputValidationTelemetry;
}

export interface EvaluationRunResult {
  runId: string;
  startedAt: string;
  finishedAt: string;
  durationMs: number;

  datasetVersion: string;
  datasetSplit: EvaluationDataset["split"];

  configuredModel: string;
  actualModels: string[];
  maxCandidates: number;

  limits: EvaluationRunLimits;

  stopReason: EvaluationStopReason;

  plannedCases: number;
  executedCases: number;
  remainingCases: number;

  providerCalls: number;
  measuredProviderCalls: number;
  totalTokens: number;
  budget?: ExecutionBudgetSnapshot;

  retryConfiguration?: {
    policy: Readonly<RetryPolicy>;
    unknownUsageReservation: number;
    allowUnknownUsageReservation: boolean;
  };

  scenarios: EvaluationScenarioExecution[];

  metrics: EvaluationMetrics;
}
