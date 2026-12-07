import { describe, expect, it } from "vitest";
import type { ValidationResult, ValidationFinding } from "@constructqa/shared";

import { EvaluationCaseSchema } from "../../src/evaluation/schemas.js";

import {
  calculateClassificationMetrics,
  calculateLatencyMetrics,
  evaluateCase,
  aggregateMetrics,
} from "../../src/evaluation/metrics.js";

function createCase() {
  return EvaluationCaseSchema.parse({
    id: "EV-001",
    name: "Plumbing duplicate",
    category: "DUPLICATION",
    draft: {
      projectId: "PRJ-001",
      title: "Pipe leakage",
      description: "The pipe is leaking in Unit 301.",
      discipline: "PLUMBING",
      locationId: "LOC-001",
    },
    expected: {
      aiStatus: "COMPLETED",
      extractedDetails: {
        affectedComponent: ["pipe", "The pipe"],
        observedCondition: ["leaking", "is leaking"],
        reportedLocation: ["Unit 301"],
      },
      observationCodes: ["POTENTIAL_DUPLICATE"],
      duplicateIssueIds: ["ISS-001"],
    },
    rationale: "Expected duplicate.",
  });
}

function duplicateFinding(ids = ["ISS-001"]): ValidationFinding {
  return {
    code: "POTENTIAL_DUPLICATE",
    source: "AI",
    severity: "WARNING",
    category: "DUPLICATION",
    message: "Possible duplicate.",
    recommendation: "Review historical issue.",
    evidence: ["The pipe is leaking"],
    relatedIssueIds: ids,
  };
}

function createResult(
  overrides: Partial<ValidationResult> = {},
): ValidationResult {
  return {
    assessmentId: "ASSESS-001",
    assessedAt: "2026-12-07T12:00:00Z",
    status: "NEEDS_REVIEW",
    findings: [duplicateFinding()],
    aiAnalysis: {
      status: "COMPLETED",
      model: "test-model",
      extractedDetails: {
        affectedComponent: "pipe",
        observedCondition: "leaking",
        reportedLocation: "Unit 301",
      },
    },
    ...overrides,
  };
}

describe("calculateClassificationMetrics", () => {
  it("should calculate precision, recall, F1 and accuracy", () => {
    const metrics = calculateClassificationMetrics({
      tp: 8,
      fp: 2,
      fn: 3,
      tn: 7,
    });

    expect(metrics.precision).toBeCloseTo(0.8);
    expect(metrics.recall).toBeCloseTo(8 / 11);
    expect(metrics.f1).toBeCloseTo(16 / 21);
    expect(metrics.accuracy).toBeCloseTo(0.75);
  });

  it("should return null for undefined metrics", () => {
    const metrics = calculateClassificationMetrics({
      tp: 0,
      fp: 0,
      fn: 0,
      tn: 0,
    });

    expect(metrics.precision).toBeNull();
    expect(metrics.recall).toBeNull();
    expect(metrics.f1).toBeNull();
    expect(metrics.accuracy).toBeNull();
  });

  it("should distinguish zero precision from undefined precision", () => {
    const metrics = calculateClassificationMetrics({
      tp: 0,
      fp: 4,
      fn: 0,
      tn: 6,
    });

    expect(metrics.precision).toBe(0);
    expect(metrics.recall).toBeNull();
    expect(metrics.f1).toBe(0);
  });

  it("should handle perfect negative classification", () => {
    const metrics = calculateClassificationMetrics({
      tp: 0,
      fp: 0,
      fn: 0,
      tn: 10,
    });

    expect(metrics.accuracy).toBe(1);
    expect(metrics.precision).toBeNull();
    expect(metrics.recall).toBeNull();
  });

  it("should reject negative counts", () => {
    expect(() =>
      calculateClassificationMetrics({
        tp: -1,
        fp: 0,
        fn: 0,
        tn: 0,
      }),
    ).toThrow();
  });

  it("should reject fractional counts", () => {
    expect(() =>
      calculateClassificationMetrics({
        tp: 1.5,
        fp: 0,
        fn: 0,
        tn: 0,
      }),
    ).toThrow();
  });
});

describe("calculateLatencyMetrics", () => {
  it("should calculate average and nearest-rank percentiles", () => {
    const result = calculateLatencyMetrics([500, 100, 400, 200, 300]);

    expect(result).toEqual({
      count: 5,
      averageMs: 300,
      p50Ms: 300,
      p95Ms: 500,
      maxMs: 500,
    });
  });

  it("should handle empty latency measurements", () => {
    expect(calculateLatencyMetrics([])).toEqual({
      count: 0,
      averageMs: null,
      p50Ms: null,
      p95Ms: null,
      maxMs: null,
    });
  });

  it("should handle a single measurement", () => {
    expect(calculateLatencyMetrics([150]).p95Ms).toBe(150);
  });

  it("should not mutate the original array", () => {
    const durations = [300, 100, 200];

    calculateLatencyMetrics(durations);

    expect(durations).toEqual([300, 100, 200]);
  });

  it.each([-1, NaN, Infinity])(
    "should reject invalid duration %s",
    (duration) => {
      expect(() => calculateLatencyMetrics([duration])).toThrow();
    },
  );
});

describe("evaluateCase", () => {
  it("should pass a fully correct assessment", () => {
    const result = evaluateCase(createCase(), createResult(), 100);

    expect(result.passed).toBe(true);
    expect(result.statusCorrect).toBe(true);
    expect(result.semanticEvaluable).toBe(true);
    expect(result.extraction.every((x) => x.correct)).toBe(true);
  });

  it("should accept an alternative extraction", () => {
    const actual = createResult();

    actual.aiAnalysis.extractedDetails!.affectedComponent = "The pipe";

    expect(evaluateCase(createCase(), actual, 100).passed).toBe(true);
  });

  it("should reject incorrect extraction", () => {
    const actual = createResult();

    actual.aiAnalysis.extractedDetails!.affectedComponent = "valve";

    const result = evaluateCase(createCase(), actual, 100);

    expect(result.passed).toBe(false);
    expect(result.extraction[0]?.correct).toBe(false);
  });

  it("should accept null when null is expected", () => {
    const testCase = createCase();
    const actual = createResult();

    if (testCase.expected.aiStatus !== "COMPLETED") {
      throw new Error("Invalid test fixture.");
    }

    testCase.expected.extractedDetails.reportedLocation = null;
    actual.aiAnalysis.extractedDetails!.reportedLocation = null;

    expect(evaluateCase(testCase, actual, 100).passed).toBe(true);
  });

  it("should reject null when a value is expected", () => {
    const actual = createResult();

    actual.aiAnalysis.extractedDetails!.reportedLocation = null;

    expect(evaluateCase(createCase(), actual, 100).passed).toBe(false);
  });

  it("should not treat absent extracted details as null", () => {
    const actual = createResult();

    delete actual.aiAnalysis.extractedDetails;

    const result = evaluateCase(createCase(), actual, 100);

    expect(result.extraction.every((x) => !x.correct)).toBe(true);
    expect(result.passed).toBe(false);
  });

  it("should detect a false negative observation", () => {
    const result = evaluateCase(
      createCase(),
      createResult({ findings: [] }),
      100,
    );

    expect(result.classification?.POTENTIAL_DUPLICATE.fn).toBe(1);

    expect(result.passed).toBe(false);
  });

  it("should detect a false positive observation", () => {
    const finding: ValidationFinding = {
      ...duplicateFinding(),
      code: "AMBIGUOUS_DESCRIPTION",
      category: "CLARITY",
      relatedIssueIds: [],
    };

    const result = evaluateCase(
      createCase(),
      createResult({
        findings: [duplicateFinding(), finding],
      }),
      100,
    );

    expect(result.classification?.AMBIGUOUS_DESCRIPTION.fp).toBe(1);

    expect(result.passed).toBe(false);
  });

  it("should distinguish correct code from incorrect historical ID", () => {
    const result = evaluateCase(
      createCase(),
      createResult({
        findings: [duplicateFinding(["ISS-002"])],
      }),
      100,
    );

    expect(result.classification?.POTENTIAL_DUPLICATE.tp).toBe(1);

    expect(result.duplicateIdentifiers).toEqual({
      tp: 0,
      fp: 1,
      fn: 1,
      tn: 0,
    });

    expect(result.passed).toBe(false);
  });

  it("should deduplicate repeated observations and IDs", () => {
    const result = evaluateCase(
      createCase(),
      createResult({
        findings: [duplicateFinding(), duplicateFinding()],
      }),
      100,
    );

    expect(result.duplicateIdentifiers?.tp).toBe(1);
    expect(result.passed).toBe(true);
  });

  it("should ignore deterministic findings", () => {
    const deterministic: ValidationFinding = {
      code: "MISSING_EVIDENCE",
      source: "DETERMINISTIC",
      severity: "INFO",
      category: "COMPLETENESS",
      message: "No evidence provided.",
      recommendation: "Attach evidence.",
      evidence: [],
      relatedIssueIds: [],
    };

    const result = evaluateCase(
      createCase(),
      createResult({
        findings: [duplicateFinding(), deterministic],
      }),
      100,
    );

    expect(result.passed).toBe(true);
  });

  it("should exclude failed executions from semantic metrics", () => {
    const result = evaluateCase(
      createCase(),
      createResult({
        findings: [],
        aiAnalysis: {
          status: "FAILED",
          reason: "Provider failure.",
        },
      }),
      100,
    );

    expect(result.passed).toBe(false);
    expect(result.semanticEvaluable).toBe(false);
    expect(result.classification).toBeNull();
    expect(result.duplicateIdentifiers).toBeNull();
    expect(result.extraction).toEqual([]);
  });

  it("should pass correctly skipped scenarios", () => {
    const testCase = EvaluationCaseSchema.parse({
      ...createCase(),
      category: "ELIGIBILITY",
      draft: {},
      expected: { aiStatus: "SKIPPED" },
    });

    const result = evaluateCase(
      testCase,
      createResult({
        findings: [],
        aiAnalysis: {
          status: "SKIPPED",
          reason: "Incomplete issue.",
        },
      }),
      10,
    );

    expect(result.passed).toBe(true);
    expect(result.semanticEvaluable).toBe(false);
  });

  it("should fail unexpectedly completed skipped scenarios", () => {
    const testCase = EvaluationCaseSchema.parse({
      ...createCase(),
      expected: { aiStatus: "SKIPPED" },
    });

    const result = evaluateCase(testCase, createResult(), 100);

    expect(result.passed).toBe(false);
    expect(result.statusCorrect).toBe(false);
    expect(result.semanticEvaluable).toBe(false);
  });

  it("should preserve duration and token usage", () => {
    const result = evaluateCase(createCase(), createResult(), 250, {
      inputTokens: 1000,
      outputTokens: 200,
    });

    expect(result.durationMs).toBe(250);
    expect(result.usage).toEqual({
      inputTokens: 1000,
      outputTokens: 200,
    });
  });

  it("should reject invalid token usage", () => {
    expect(() =>
      evaluateCase(createCase(), createResult(), 100, {
        inputTokens: -1,
        outputTokens: 200,
      }),
    ).toThrow();
  });
});

describe("aggregateMetrics", () => {
  it("should aggregate successful and failed cases", () => {
    const correct = evaluateCase(createCase(), createResult(), 100, {
      inputTokens: 1000,
      outputTokens: 200,
    });

    const incorrect = evaluateCase(
      { ...createCase(), id: "EV-002" },
      createResult({
        findings: [duplicateFinding(["ISS-002"])],
      }),
      300,
    );

    const metrics = aggregateMetrics([correct, incorrect]);

    expect(metrics.totalCases).toBe(2);
    expect(metrics.passedCases).toBe(1);
    expect(metrics.failedCases).toBe(1);
    expect(metrics.passRate).toBe(0.5);

    expect(metrics.extraction.overall.accuracy).toBe(1);

    expect(metrics.classification.POTENTIAL_DUPLICATE.precision).toBe(1);

    expect(metrics.duplicateIdentifiers.precision).toBe(0.5);
    expect(metrics.duplicateIdentifiers.recall).toBe(0.5);
    expect(metrics.latency.averageMs).toBe(200);

    expect(metrics.usage).toEqual({
      measuredCases: 1,
      inputTokens: 1000,
      outputTokens: 200,
      totalTokens: 1200,
    });
  });

  it("should expose semantic coverage separately from accuracy", () => {
    const completed = evaluateCase(createCase(), createResult(), 100);

    const failed = evaluateCase(
      { ...createCase(), id: "EV-002" },
      createResult({
        findings: [],
        aiAnalysis: {
          status: "FAILED",
          reason: "Timeout.",
        },
      }),
      30000,
    );

    const metrics = aggregateMetrics([completed, failed]);

    expect(metrics.execution.completionRate).toBe(0.5);
    expect(metrics.execution.semanticCoverage).toBe(0.5);
    expect(metrics.extraction.overall.accuracy).toBe(1);
    expect(metrics.passRate).toBe(0.5);
  });

  it("should handle an empty result collection", () => {
    const metrics = aggregateMetrics([]);

    expect(metrics.totalCases).toBe(0);
    expect(metrics.passRate).toBeNull();
    expect(metrics.execution.completionRate).toBeNull();
    expect(metrics.extraction.overall.accuracy).toBeNull();
    expect(metrics.duplicateIdentifiers.precision).toBeNull();
    expect(metrics.latency.averageMs).toBeNull();
  });

  it("should reject duplicate evaluation case IDs", () => {
    const result = evaluateCase(createCase(), createResult(), 100);

    expect(() => aggregateMetrics([result, result])).toThrow(/duplicate/i);
  });

  it("should distinguish missing token measurements from zero usage", () => {
    const result = evaluateCase(createCase(), createResult(), 100);

    expect(aggregateMetrics([result]).usage.measuredCases).toBe(0);
  });
});

describe("Execution status aggregation", () => {
  it.each(["SKIPPED", "FAILED", "NOT_REQUESTED"] as const)(
    "should fail an eligible case returning %s",
    (status) => {
      const result = evaluateCase(
        createCase(),
        createResult({
          findings: [],
          aiAnalysis: {
            status,
            reason: "Test execution status.",
          },
        }),
        100,
      );

      expect(result.passed).toBe(false);
      expect(result.semanticEvaluable).toBe(false);
    },
  );

  it("should count all execution statuses", () => {
    const statuses = [
      "COMPLETED",
      "SKIPPED",
      "FAILED",
      "NOT_REQUESTED",
    ] as const;

    const results = statuses.map((status, index) =>
      evaluateCase(
        {
          ...createCase(),
          id: `EV-${index}`,
        },
        status === "COMPLETED"
          ? createResult()
          : createResult({
              findings: [],
              aiAnalysis: {
                status,
                reason: "Test status.",
              },
            }),
        100,
      ),
    );

    const metrics = aggregateMetrics(results);

    expect(metrics.execution.completed).toBe(1);
    expect(metrics.execution.skipped).toBe(1);
    expect(metrics.execution.failed).toBe(1);
    expect(metrics.execution.notRequested).toBe(1);
    expect(metrics.execution.completionRate).toBe(0.25);
    expect(metrics.execution.statusAccuracy).toBe(0.25);
  });

  it("should handle a dataset containing only skipped cases", () => {
    const testCase = EvaluationCaseSchema.parse({
      ...createCase(),
      expected: { aiStatus: "SKIPPED" },
    });

    const result = evaluateCase(
      testCase,
      createResult({
        findings: [],
        aiAnalysis: {
          status: "SKIPPED",
          reason: "Incomplete issue.",
        },
      }),
      10,
    );

    const metrics = aggregateMetrics([result]);

    expect(metrics.passRate).toBe(1);
    expect(metrics.execution.expectedSkipped).toBe(1);
    expect(metrics.execution.completionRate).toBeNull();
    expect(metrics.execution.semanticCoverage).toBeNull();
    expect(metrics.extraction.overall.accuracy).toBeNull();
  });
});
