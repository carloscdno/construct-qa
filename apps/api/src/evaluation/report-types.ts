import type { ExecutionBudgetSnapshot } from "./execution-budget.js";
import type { EvaluationRunResult } from "./runner-types.js";

import type { LatencyMetrics } from "./types.js";

export interface EvaluationReproducibility {
  provider: string;
  configuredModel: string;
  promptVersion: string;
  promptHash: string;
  evaluationDatasetHash: string;
  projectDatasetHash: string;
  nodeVersion: string;
  configuration: {
    timeoutMs: number;
    maxOutputTokens: number;
    temperature: number;
  };
  gitCommit?: string;
  gitDirty?: boolean;
}

export interface RetryDiagnostics {
  retriedScenarios: number;
  additionalAttempts: number;
  recoveredScenarios: number;
  unrecoveredScenarios: number;
  recoveryRate: number | null;
  maximumAttemptsObserved: number;
}

export interface EvaluationDiagnostics {
  retry: RetryDiagnostics;
  budget: ExecutionBudgetSnapshot | null;
  executionCoverage: number | null;

  provider: {
    totalCalls: number;
    successfulCalls: number;
    failedCalls: number;
    failureRate: number | null;
    errorsByCode: Record<string, number>;
    errorsByHttpStatus: Record<string, number>;
    failedCallsWithoutHttpStatus: number;
    latency: LatencyMetrics;
  };

  outputValidation: {
    valid: number;
    invalid: number;
    notExecuted: number;
    rejectionRate: number | null;
    schemaRejectedCases: number;
    groundingRejectedCases: number;
    violationsByCode: Record<string, number>;
  };

  tokenUsage: {
    measuredCalls: number;
    unmeasuredCalls: number;
    measuredTotalTokens: number;
    measurementCoverage: number | null;
    budgetExceeded: boolean;
  };
}

export interface EvaluationReport {
  reportVersion: "1.1.0";
  generatedAt: string;
  reproducibility: EvaluationReproducibility;
  diagnostics: EvaluationDiagnostics;
  run: EvaluationRunResult;
}
