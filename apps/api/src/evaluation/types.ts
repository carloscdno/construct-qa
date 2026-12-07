import type {
  AIObservationCode,
  AIExtractedDetails,
  AIAnalysisStatus,
} from "@constructqa/shared";
import type { EvaluationCategory } from "./schemas.js";

export type ExtractionField = keyof AIExtractedDetails;

export interface ConfusionMatrix {
  tp: number;
  fp: number;
  fn: number;
  tn: number;
}

export interface ClassificationMetrics extends ConfusionMatrix {
  precision: number | null;
  recall: number | null;
  f1: number | null;
  accuracy: number | null;
}

export interface ExtractionFieldResult {
  field: ExtractionField;
  expected: string[] | null;
  actual: string | null | undefined;
  correct: boolean;
}

export interface ExtractionMetrics {
  correct: number;
  total: number;
  accuracy: number | null;
}

export interface TokenUsage {
  inputTokens: number;
  outputTokens: number;
}

export interface CaseEvaluationResult {
  caseId: string;
  category: EvaluationCategory;

  expectedStatus: "COMPLETED" | "SKIPPED";
  actualStatus: AIAnalysisStatus;
  statusCorrect: boolean;

  semanticEvaluable: boolean;

  extraction: ExtractionFieldResult[];

  classification: Record<AIObservationCode, ConfusionMatrix> | null;

  duplicateIdentifiers: ConfusionMatrix | null;

  expectedDuplicateIds: string[];
  actualDuplicateIds: string[];

  passed: boolean;

  durationMs: number;
  usage?: TokenUsage;
}

export interface LatencyMetrics {
  count: number;
  averageMs: number | null;
  p50Ms: number | null;
  p95Ms: number | null;
  maxMs: number | null;
}

export interface EvaluationMetrics {
  totalCases: number;
  passedCases: number;
  failedCases: number;
  passRate: number | null;

  execution: {
    expectedCompleted: number;
    expectedSkipped: number;
    completed: number;
    skipped: number;
    failed: number;
    notRequested: number;
    correctStatuses: number;
    statusAccuracy: number | null;
    completionRate: number | null;
    semanticCoverage: number | null;
  };

  extraction: {
    overall: ExtractionMetrics;
    byField: Record<ExtractionField, ExtractionMetrics>;
  };

  classification: Record<AIObservationCode, ClassificationMetrics>;

  duplicateIdentifiers: Omit<ClassificationMetrics, "tn" | "accuracy">;

  latency: LatencyMetrics;

  usage: {
    measuredCases: number;
    inputTokens: number;
    outputTokens: number;
    totalTokens: number;
  };
}
