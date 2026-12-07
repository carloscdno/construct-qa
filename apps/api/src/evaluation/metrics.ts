import {
  AIObservationCodeSchema,
  type AIObservationCode,
  type ValidationResult,
} from "@constructqa/shared";

import type { EvaluationCase } from "./schemas.js";

import type {
  CaseEvaluationResult,
  ClassificationMetrics,
  ConfusionMatrix,
  EvaluationMetrics,
  ExtractionField,
  ExtractionFieldResult,
  ExtractionMetrics,
  LatencyMetrics,
  TokenUsage,
} from "./types.js";

const OBSERVATION_CODES = AIObservationCodeSchema.options;

const EXTRACTION_FIELDS: ExtractionField[] = [
  "affectedComponent",
  "observedCondition",
  "reportedLocation",
];

function ratio(numerator: number, denominator: number): number | null {
  return denominator === 0 ? null : numerator / denominator;
}

function emptyMatrix(): ConfusionMatrix {
  return { tp: 0, fp: 0, fn: 0, tn: 0 };
}

function addMatrices(target: ConfusionMatrix, source: ConfusionMatrix): void {
  target.tp += source.tp;
  target.fp += source.fp;
  target.fn += source.fn;
  target.tn += source.tn;
}

function validateCount(value: number): void {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new Error("Counts must be non-negative safe integers.");
  }
}

function validateDuration(value: number): void {
  if (!Number.isFinite(value) || value < 0) {
    throw new Error("Duration must be finite and non-negative.");
  }
}

export function calculateClassificationMetrics(
  matrix: ConfusionMatrix,
): ClassificationMetrics {
  const { tp, fp, fn, tn } = matrix;

  for (const value of [tp, fp, fn, tn]) {
    validateCount(value);
  }

  return {
    ...matrix,
    precision: ratio(tp, tp + fp),
    recall: ratio(tp, tp + fn),
    f1: ratio(2 * tp, 2 * tp + fp + fn),
    accuracy: ratio(tp + tn, tp + fp + fn + tn),
  };
}

function classifyPresence(expected: boolean, actual: boolean): ConfusionMatrix {
  return {
    tp: Number(expected && actual),
    fp: Number(!expected && actual),
    fn: Number(expected && !actual),
    tn: Number(!expected && !actual),
  };
}

function compareIdentifiers(
  expected: string[],
  actual: string[],
): ConfusionMatrix {
  const expectedSet = new Set(expected);
  const actualSet = new Set(actual);

  const result = emptyMatrix();

  for (const id of actualSet) {
    if (expectedSet.has(id)) {
      result.tp++;
    } else {
      result.fp++;
    }
  }

  for (const id of expectedSet) {
    if (!actualSet.has(id)) {
      result.fn++;
    }
  }

  return result;
}

function extractionMetrics(
  results: ExtractionFieldResult[],
): ExtractionMetrics {
  const correct = results.filter((result) => result.correct).length;

  return {
    correct,
    total: results.length,
    accuracy: ratio(correct, results.length),
  };
}

export function calculateLatencyMetrics(
  durations: readonly number[],
): LatencyMetrics {
  durations.forEach(validateDuration);

  if (durations.length === 0) {
    return {
      count: 0,
      averageMs: null,
      p50Ms: null,
      p95Ms: null,
      maxMs: null,
    };
  }

  const sorted = [...durations].sort((a, b) => a - b);

  function percentile(p: number): number {
    const index = Math.ceil(p * sorted.length) - 1;

    return sorted[index]!;
  }

  return {
    count: sorted.length,
    averageMs: sorted.reduce((sum, value) => sum + value, 0) / sorted.length,
    p50Ms: percentile(0.5),
    p95Ms: percentile(0.95),
    maxMs: sorted[sorted.length - 1]!,
  };
}

export function evaluateCase(
  testCase: EvaluationCase,
  actual: ValidationResult,
  durationMs: number,
  usage?: TokenUsage,
): CaseEvaluationResult {
  validateDuration(durationMs);

  if (usage !== undefined) {
    validateCount(usage.inputTokens);
    validateCount(usage.outputTokens);
  }

  const expectedStatus = testCase.expected.aiStatus;
  const actualStatus = actual.aiAnalysis.status;

  const statusCorrect = expectedStatus === actualStatus;

  const semanticEvaluable =
    expectedStatus === "COMPLETED" && actualStatus === "COMPLETED";

  const aiFindings = actual.findings.filter(
    (finding) => finding.source === "AI",
  );

  const actualDuplicateIds = [
    ...new Set(
      aiFindings
        .filter((finding) => finding.code === "POTENTIAL_DUPLICATE")
        .flatMap((finding) => finding.relatedIssueIds),
    ),
  ].sort();

  const expectedDuplicateIds =
    testCase.expected.aiStatus === "COMPLETED"
      ? [...testCase.expected.duplicateIssueIds].sort()
      : [];

  const result: CaseEvaluationResult = {
    caseId: testCase.id,
    category: testCase.category,
    expectedStatus,
    actualStatus,
    statusCorrect,
    semanticEvaluable,
    extraction: [],
    classification: null,
    duplicateIdentifiers: null,
    expectedDuplicateIds,
    actualDuplicateIds,
    passed: false,
    durationMs,
    usage,
  };

  if (testCase.expected.aiStatus === "SKIPPED") {
    result.passed = statusCorrect && aiFindings.length === 0;

    return result;
  }

  if (!semanticEvaluable) {
    return result;
  }

  const expected = testCase.expected;
  const extracted = actual.aiAnalysis.extractedDetails;

  result.extraction = EXTRACTION_FIELDS.map((field) => {
    const expectedValue = expected.extractedDetails[field];
    const actualValue = extracted?.[field];

    const correct =
      expectedValue === null
        ? actualValue === null
        : typeof actualValue === "string" &&
          expectedValue.includes(actualValue);

    return {
      field,
      expected: expectedValue,
      actual: actualValue,
      correct,
    };
  });

  const actualCodes = new Set(aiFindings.map((finding) => finding.code));

  const expectedCodes = new Set(expected.observationCodes);

  result.classification = Object.fromEntries(
    OBSERVATION_CODES.map((code) => [
      code,
      classifyPresence(expectedCodes.has(code), actualCodes.has(code)),
    ]),
  ) as Record<AIObservationCode, ConfusionMatrix>;

  result.duplicateIdentifiers = compareIdentifiers(
    expectedDuplicateIds,
    actualDuplicateIds,
  );

  const classificationCorrect = Object.values(result.classification).every(
    (matrix) => matrix.fp === 0 && matrix.fn === 0,
  );

  const duplicateIdsCorrect =
    result.duplicateIdentifiers.fp === 0 &&
    result.duplicateIdentifiers.fn === 0;

  result.passed =
    statusCorrect &&
    result.extraction.every((field) => field.correct) &&
    classificationCorrect &&
    duplicateIdsCorrect;

  return result;
}

export function aggregateMetrics(
  results: readonly CaseEvaluationResult[],
): EvaluationMetrics {
  const ids = results.map((result) => result.caseId);

  if (new Set(ids).size !== ids.length) {
    throw new Error("Duplicate evaluation case IDs.");
  }

  const totalCases = results.length;

  const passedCases = results.filter((result) => result.passed).length;

  const expectedCompleted = results.filter(
    (result) => result.expectedStatus === "COMPLETED",
  ).length;

  const expectedSkipped = totalCases - expectedCompleted;

  const completed = results.filter(
    (result) => result.actualStatus === "COMPLETED",
  ).length;

  const skipped = results.filter(
    (result) => result.actualStatus === "SKIPPED",
  ).length;

  const failed = results.filter(
    (result) => result.actualStatus === "FAILED",
  ).length;

  const notRequested = results.filter(
    (result) => result.actualStatus === "NOT_REQUESTED",
  ).length;

  const correctStatuses = results.filter(
    (result) => result.statusCorrect,
  ).length;

  const semanticResults = results.filter((result) => result.semanticEvaluable);

  const allExtractions = semanticResults.flatMap((result) => result.extraction);

  const byField = Object.fromEntries(
    EXTRACTION_FIELDS.map((field) => [
      field,
      extractionMetrics(
        allExtractions.filter((result) => result.field === field),
      ),
    ]),
  ) as Record<ExtractionField, ExtractionMetrics>;

  const classification = Object.fromEntries(
    OBSERVATION_CODES.map((code) => {
      const matrix = emptyMatrix();

      for (const result of semanticResults) {
        const current = result.classification?.[code];

        if (current) {
          addMatrices(matrix, current);
        }
      }

      return [code, calculateClassificationMetrics(matrix)];
    }),
  ) as Record<AIObservationCode, ClassificationMetrics>;

  const duplicateMatrix = emptyMatrix();

  for (const result of semanticResults) {
    if (result.duplicateIdentifiers) {
      addMatrices(duplicateMatrix, result.duplicateIdentifiers);
    }
  }

  const duplicateMetrics = calculateClassificationMetrics(duplicateMatrix);

  const usage = {
    measuredCases: 0,
    inputTokens: 0,
    outputTokens: 0,
    totalTokens: 0,
  };

  for (const result of results) {
    if (result.usage === undefined) {
      continue;
    }

    usage.measuredCases++;
    usage.inputTokens += result.usage.inputTokens;
    usage.outputTokens += result.usage.outputTokens;
  }

  usage.totalTokens = usage.inputTokens + usage.outputTokens;

  return {
    totalCases,
    passedCases,
    failedCases: totalCases - passedCases,
    passRate: ratio(passedCases, totalCases),

    execution: {
      expectedCompleted,
      expectedSkipped,
      completed,
      skipped,
      failed,
      notRequested,
      correctStatuses,
      statusAccuracy: ratio(correctStatuses, totalCases),
      completionRate: ratio(semanticResults.length, expectedCompleted),
      semanticCoverage: ratio(semanticResults.length, expectedCompleted),
    },

    extraction: {
      overall: extractionMetrics(allExtractions),
      byField,
    },

    classification,

    duplicateIdentifiers: {
      tp: duplicateMetrics.tp,
      fp: duplicateMetrics.fp,
      fn: duplicateMetrics.fn,
      precision: duplicateMetrics.precision,
      recall: duplicateMetrics.recall,
      f1: duplicateMetrics.f1,
    },

    latency: calculateLatencyMetrics(
      results.map((result) => result.durationMs),
    ),

    usage,
  };
}
