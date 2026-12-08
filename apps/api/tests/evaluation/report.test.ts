import { AIProviderError } from "../../src/ai/errors.js";

import { GeminiProvider } from "../../src/ai/providers/gemini.js";

import type { ProviderCallTelemetry } from "../../src/evaluation/runner-types.js";
import { describe, expect, it, vi } from "vitest";

import { aggregateMetrics } from "../../src/evaluation/metrics.js";

import {
  calculateHash,
  generateReport,
  renderMarkdownReport,
} from "../../src/evaluation/report.js";

import type { EvaluationRunResult } from "../../src/evaluation/runner-types.js";

import type { EvaluationReproducibility } from "../../src/evaluation/report-types.js";

import { loadDataset } from "../../src/data/dataset.js";

import { EvaluationDatasetSchema } from "../../src/evaluation/schemas.js";

import { runEvaluation } from "../../src/evaluation/runner.js";

import type { AIProvider } from "../../src/ai/types.js";

function createRun(): EvaluationRunResult {
  return {
    runId: "RUN-001",
    startedAt: "2026-12-07T12:00:00Z",
    finishedAt: "2026-12-07T12:00:01Z",
    durationMs: 1000,

    datasetVersion: "1.0.0",
    datasetSplit: "DEVELOPMENT",

    configuredModel: "test-model",
    actualModels: [],
    maxCandidates: 10,

    limits: {
      maxCases: 24,
      maxProviderCalls: 24,
      maxTotalTokens: 100000,
    },

    stopReason: "CANCELLED",

    plannedCases: 24,
    executedCases: 0,
    remainingCases: 24,

    providerCalls: 0,
    measuredProviderCalls: 0,
    totalTokens: 0,

    scenarios: [],
    metrics: aggregateMetrics([]),
  };
}

function createMetadata(): EvaluationReproducibility {
  return {
    provider: "gemini",
    configuredModel: "test-model",
    promptVersion: "1.0.0",
    promptHash: calculateHash("test prompt"),
    evaluationDatasetHash: calculateHash([]),
    projectDatasetHash: calculateHash({}),
    nodeVersion: process.version,
    configuration: {
      timeoutMs: 30000,
      maxOutputTokens: 8192,
      temperature: 0.2,
    },
  };
}

describe("calculateHash", () => {
  it("should generate a SHA-256 hash", () => {
    expect(calculateHash("example")).toMatch(/^[a-f0-9]{64}$/);
  });

  it("should produce identical hashes for identical inputs", () => {
    expect(calculateHash({ id: 1 })).toBe(calculateHash({ id: 1 }));
  });

  it("should produce different hashes for different inputs", () => {
    expect(calculateHash({ id: 1 })).not.toBe(calculateHash({ id: 2 }));
  });

  it("should ignore object property insertion order", () => {
    expect(calculateHash({ a: 1, b: 2 })).toBe(calculateHash({ b: 2, a: 1 }));
  });

  it("should preserve array order", () => {
    expect(calculateHash([1, 2])).not.toBe(calculateHash([2, 1]));
  });

  it("should reject non-serializable values", () => {
    expect(() => calculateHash(undefined)).toThrow(
      "Value cannot be serialized.",
    );
  });
});

describe("generateReport", () => {
  it("should preserve run results", () => {
    const run = createRun();

    const report = generateReport(run, createMetadata());

    expect(report.run).toEqual(run);
    expect(report.reportVersion).toBe("1.1.0");
  });

  it("should preserve reproducibility metadata", () => {
    const metadata = createMetadata();

    const report = generateReport(createRun(), metadata);

    expect(report.reproducibility).toEqual(metadata);
  });

  it("should calculate execution coverage", () => {
    const report = generateReport(createRun(), createMetadata());

    expect(report.diagnostics.executionCoverage).toBe(0);
  });

  it("should represent unavailable metrics as null", () => {
    const report = generateReport(createRun(), createMetadata());

    expect(report.diagnostics.provider.failureRate).toBeNull();

    expect(report.diagnostics.outputValidation.rejectionRate).toBeNull();

    expect(report.diagnostics.tokenUsage.measurementCoverage).toBeNull();
  });

  it("should expose token budget overshoot", () => {
    const run = createRun();

    run.totalTokens = 100001;

    const report = generateReport(run, createMetadata());

    expect(report.diagnostics.tokenUsage.budgetExceeded).toBe(true);
  });

  it("should not report an exact budget match as overshoot", () => {
    const run = createRun();

    run.totalTokens = 100000;

    const report = generateReport(run, createMetadata());

    expect(report.diagnostics.tokenUsage.budgetExceeded).toBe(false);
  });

  it("should reject inconsistent model metadata", () => {
    const metadata = createMetadata();

    metadata.configuredModel = "different-model";

    expect(() => generateReport(createRun(), metadata)).toThrow(/model/i);
  });
  it("should report empty HTTP error diagnostics when no calls were made", () => {
    const report = generateReport(createRun(), createMetadata());

    expect(report.diagnostics.provider.errorsByHttpStatus).toEqual({});

    expect(report.diagnostics.provider.failedCallsWithoutHttpStatus).toBe(0);
  });
});

describe("renderMarkdownReport", () => {
  it("should include the run identifier", () => {
    const report = generateReport(createRun(), createMetadata());

    expect(renderMarkdownReport(report)).toContain("RUN-001");
  });

  it("should identify partial executions", () => {
    const report = generateReport(createRun(), createMetadata());

    const markdown = renderMarkdownReport(report);

    expect(markdown).toContain("PARTIAL");
    expect(markdown).toContain("0/24");
    expect(markdown).toContain("CANCELLED");
  });

  it("should render undefined metrics as N/A", () => {
    const report = generateReport(createRun(), createMetadata());

    const markdown = renderMarkdownReport(report);

    expect(markdown).toContain("N/A");
    expect(markdown).not.toContain("NaN");
    expect(markdown).not.toContain("Infinity");
  });

  it("should include reproducibility metadata", () => {
    const metadata = createMetadata();

    const markdown = renderMarkdownReport(
      generateReport(createRun(), metadata),
    );

    expect(markdown).toContain(metadata.promptHash);
    expect(markdown).toContain(metadata.evaluationDatasetHash);
    expect(markdown).toContain(metadata.projectDatasetHash);
  });
});

describe("Report integration with Evaluation Runner", () => {
  const dataset = EvaluationDatasetSchema.parse({
    version: "1.0.0",
    split: "DEVELOPMENT",
    cases: [
      {
        id: "EV-001",
        name: "Damaged door",
        category: "EXTRACTION",
        draft: {
          projectId: "PRJ-001",
          title: "Damaged bedroom door",
          description: "The bedroom door in Unit 301 has scratches.",
          discipline: "ARCHITECTURAL",
          locationId: "LOC-001",
        },
        expected: {
          aiStatus: "COMPLETED",
          extractedDetails: {
            affectedComponent: ["bedroom door"],
            observedCondition: ["scratches"],
            reportedLocation: ["Unit 301"],
          },
          observationCodes: [],
          duplicateIssueIds: [],
        },
        rationale: "Explicit extraction.",
      },
    ],
  });

  async function execute(provider: AIProvider) {
    const run = await runEvaluation(dataset, loadDataset(), {
      provider,
      configuredModel: "test-model",
      limits: {
        maxCases: 1,
        maxProviderCalls: 1,
        maxTotalTokens: 10000,
      },
    });

    return generateReport(run, createMetadata());
  }
  it("should render false positive observations", async () => {
    const report = await execute({
      analyze: vi.fn().mockResolvedValue({
        model: "test-model",
        output: {
          extractedDetails: {
            affectedComponent: "bedroom door",
            observedCondition: "scratches",
            reportedLocation: "Unit 301",
          },
          observations: [
            {
              code: "AMBIGUOUS_DESCRIPTION",
              message: "The description is ambiguous.",
              recommendation: "Provide additional details.",
              evidence: ["The bedroom door in Unit 301 has scratches."],
              relatedIssueIds: [],
            },
          ],
        },
        usage: {
          inputTokens: 100,
          outputTokens: 50,
        },
      }),
    });

    expect(report.diagnostics.outputValidation.valid).toBe(1);
    expect(report.run.metrics.passRate).toBe(0);

    expect(report.run.metrics.classification.AMBIGUOUS_DESCRIPTION.fp).toBe(1);

    const markdown = renderMarkdownReport(report);

    expect(markdown).toContain("- False positive: AMBIGUOUS_DESCRIPTION");

    expect(markdown).not.toContain("- False negative: AMBIGUOUS_DESCRIPTION");
  });
  it("should render false negative observations", async () => {
    const ambiguousDataset = EvaluationDatasetSchema.parse({
      version: "1.0.0",
      split: "DEVELOPMENT",
      cases: [
        {
          id: "EV-002",
          name: "Ambiguous door issue",
          category: "EXTRACTION",
          draft: {
            projectId: "PRJ-001",
            title: "Door issue",
            description: "The door in Unit 301 is not working properly.",
            discipline: "ARCHITECTURAL",
            locationId: "LOC-001",
          },
          expected: {
            aiStatus: "COMPLETED",
            extractedDetails: {
              affectedComponent: ["door"],
              observedCondition: ["not working properly"],
              reportedLocation: ["Unit 301"],
            },
            observationCodes: ["AMBIGUOUS_DESCRIPTION"],
            duplicateIssueIds: [],
          },
          rationale: "The reported condition is unspecified.",
        },
      ],
    });

    const run = await runEvaluation(ambiguousDataset, loadDataset(), {
      provider: {
        analyze: vi.fn().mockResolvedValue({
          model: "test-model",
          output: {
            extractedDetails: {
              affectedComponent: "door",
              observedCondition: "not working properly",
              reportedLocation: "Unit 301",
            },
            observations: [],
          },
          usage: {
            inputTokens: 100,
            outputTokens: 50,
          },
        }),
      },
      configuredModel: "test-model",
      limits: {
        maxCases: 1,
        maxProviderCalls: 1,
        maxTotalTokens: 10000,
      },
    });

    const report = generateReport(run, createMetadata());

    expect(report.diagnostics.outputValidation.valid).toBe(1);
    expect(report.run.metrics.passRate).toBe(0);

    expect(report.run.metrics.classification.AMBIGUOUS_DESCRIPTION.fn).toBe(1);

    const markdown = renderMarkdownReport(report);

    expect(markdown).toContain("- False negative: AMBIGUOUS_DESCRIPTION");

    expect(markdown).not.toContain("- False positive: AMBIGUOUS_DESCRIPTION");
  });
  it("should report a successful evaluation", async () => {
    const report = await execute({
      analyze: vi.fn().mockResolvedValue({
        model: "test-model",
        output: {
          extractedDetails: {
            affectedComponent: "bedroom door",
            observedCondition: "scratches",
            reportedLocation: "Unit 301",
          },
          observations: [],
        },
        usage: {
          inputTokens: 100,
          outputTokens: 50,
        },
      }),
    });

    expect(report.run.metrics.passRate).toBe(1);
    expect(report.diagnostics.executionCoverage).toBe(1);
    expect(report.diagnostics.provider.successfulCalls).toBe(1);
    expect(report.diagnostics.outputValidation.valid).toBe(1);
    expect(report.diagnostics.tokenUsage.measuredTotalTokens).toBe(150);
    expect(renderMarkdownReport(report)).toContain("Run status: COMPLETE");
    expect(report.diagnostics.provider.errorsByHttpStatus).toEqual({});

    expect(report.diagnostics.provider.failedCallsWithoutHttpStatus).toBe(0);
  });

  it("should report provider failures independently", async () => {
    const report = await execute({
      analyze: vi.fn().mockRejectedValue(
        Object.assign(new Error("Timeout"), {
          code: "TIMEOUT",
        }),
      ),
    });

    expect(report.diagnostics.provider.failureRate).toBe(1);
    expect(report.diagnostics.provider.errorsByCode).toEqual({
      TIMEOUT: 1,
    });

    expect(report.diagnostics.outputValidation.notExecuted).toBe(1);

    expect(report.diagnostics.tokenUsage.unmeasuredCalls).toBe(1);
    const markdown = renderMarkdownReport(report);

    expect(markdown).toContain("### Provider Errors");
    expect(markdown).toContain("| Code | Count |");
    expect(markdown).toContain("| TIMEOUT | 1 |");
    expect(report.diagnostics.provider.errorsByHttpStatus).toEqual({});

    expect(report.diagnostics.provider.failedCallsWithoutHttpStatus).toBe(1);

    expect(markdown).toContain("### Provider HTTP Errors");

    expect(markdown).toContain("- Failed calls without HTTP status: 1");

    expect(markdown).toContain("- Provider error: TIMEOUT");

    expect(markdown).toContain("- Provider HTTP status: N/A");
  });

  it("should report schema rejection", async () => {
    const report = await execute({
      analyze: vi.fn().mockResolvedValue({
        model: "test-model",
        output: {},
        usage: {
          inputTokens: 100,
          outputTokens: 50,
        },
      }),
    });

    expect(report.diagnostics.outputValidation.schemaRejectedCases).toBe(1);

    expect(report.diagnostics.outputValidation.rejectionRate).toBe(1);

    expect(report.diagnostics.outputValidation.violationsByCode).toEqual({
      INVALID_RESPONSE_SCHEMA: 1,
    });
    const markdown = renderMarkdownReport(report);

    expect(markdown).toContain("### Validation Violations");
    expect(markdown).toContain("| INVALID_RESPONSE_SCHEMA | 1 |");
  });

  it("should report grounding rejection", async () => {
    const report = await execute({
      analyze: vi.fn().mockResolvedValue({
        model: "test-model",
        output: {
          extractedDetails: {
            affectedComponent: "invented component",
            observedCondition: "scratches",
            reportedLocation: "Unit 301",
          },
          observations: [],
        },
        usage: {
          inputTokens: 100,
          outputTokens: 50,
        },
      }),
    });

    expect(report.diagnostics.outputValidation.groundingRejectedCases).toBe(1);

    expect(report.diagnostics.outputValidation.violationsByCode).toHaveProperty(
      "UNGROUNDED_EXTRACTION",
      1,
    );
    const markdown = renderMarkdownReport(report);

    expect(markdown).toContain("### Validation Violations");
    expect(markdown).toContain("| UNGROUNDED_EXTRACTION | 1 |");
  });

  it("should distinguish semantic failure from output rejection", async () => {
    const report = await execute({
      analyze: vi.fn().mockResolvedValue({
        model: "test-model",
        output: {
          extractedDetails: {
            affectedComponent: "door",
            observedCondition: "scratches",
            reportedLocation: "Unit 301",
          },
          observations: [],
        },
        usage: {
          inputTokens: 100,
          outputTokens: 50,
        },
      }),
    });

    expect(report.run.metrics.passRate).toBe(0);

    expect(report.diagnostics.outputValidation.valid).toBe(1);

    expect(report.diagnostics.outputValidation.rejectionRate).toBe(0);

    expect(renderMarkdownReport(report)).toContain("Incorrect extraction");
  });
  it("should propagate HTTP 503 from Gemini to the evaluation report", async () => {
    const generateContent = vi.fn().mockRejectedValue({
      status: 503,
      message: "Service unavailable. Sensitive data: secret-api-key",
    });

    const provider = new GeminiProvider(
      {
        apiKey: "test-api-key",
        model: "test-model",
        timeoutMs: 1000,
        maxOutputTokens: 8192,
      },
      { generateContent },
    );

    const report = await execute(provider);

    expect(generateContent).toHaveBeenCalledTimes(1);

    expect(report.diagnostics.provider.failedCalls).toBe(1);

    expect(report.diagnostics.provider.errorsByCode).toEqual({
      SERVICE_UNAVAILABLE: 1,
    });

    expect(report.diagnostics.provider.errorsByHttpStatus).toEqual({
      "503": 1,
    });

    expect(report.diagnostics.provider.failedCallsWithoutHttpStatus).toBe(0);

    expect(report.run.scenarios[0]?.providerCalls[0]?.error).toEqual({
      name: "AIProviderError",
      code: "SERVICE_UNAVAILABLE",
      httpStatus: 503,
    });

    expect(report.run.scenarios[0]?.assessment.aiAnalysis.status).toBe(
      "FAILED",
    );

    expect(report.diagnostics.outputValidation.notExecuted).toBe(1);

    expect(report.diagnostics.tokenUsage.unmeasuredCalls).toBe(1);

    const markdown = renderMarkdownReport(report);

    expect(markdown).toContain("### Provider HTTP Errors");
    expect(markdown).toContain("| 503 | 1 |");
    expect(markdown).toContain("- Provider error: SERVICE_UNAVAILABLE");
    expect(markdown).toContain("- Provider HTTP status: 503");
    expect(markdown).toContain("- Provider request duration:");

    expect(markdown).not.toContain("secret-api-key");
    expect(JSON.stringify(report)).not.toContain("secret-api-key");
  });

  it("should preserve HTTP 429 independently from HTTP 503", async () => {
    const report = await execute({
      analyze: vi
        .fn()
        .mockRejectedValue(
          new AIProviderError(
            "RATE_LIMIT",
            "Provider rate limit exceeded.",
            429,
          ),
        ),
    });

    expect(report.diagnostics.provider.errorsByCode).toEqual({
      RATE_LIMIT: 1,
    });

    expect(report.diagnostics.provider.errorsByHttpStatus).toEqual({
      "429": 1,
    });

    expect(report.diagnostics.provider.failedCallsWithoutHttpStatus).toBe(0);

    const markdown = renderMarkdownReport(report);

    expect(markdown).toContain("| 429 | 1 |");
    expect(markdown).toContain("- Provider error: RATE_LIMIT");
    expect(markdown).toContain("- Provider HTTP status: 429");
  });

  it("should report missing provider error metadata", async () => {
    const report = await execute({
      analyze: vi
        .fn()
        .mockRejectedValue(new Error("Unexpected provider failure")),
    });

    expect(report.diagnostics.provider.errorsByCode).toEqual({
      UNKNOWN: 1,
    });

    expect(report.diagnostics.provider.errorsByHttpStatus).toEqual({});

    expect(report.diagnostics.provider.failedCallsWithoutHttpStatus).toBe(1);

    const markdown = renderMarkdownReport(report);

    expect(markdown).toContain("| UNKNOWN | 1 |");
    expect(markdown).toContain("- Provider error: UNKNOWN");
    expect(markdown).toContain("- Provider HTTP status: N/A");
  });
  it("should aggregate repeated and different HTTP errors consistently", async () => {
    const initialReport = await execute({
      analyze: vi
        .fn()
        .mockRejectedValue(
          new AIProviderError(
            "SERVICE_UNAVAILABLE",
            "Provider unavailable.",
            503,
          ),
        ),
    });

    const calls: ProviderCallTelemetry[] = [
      {
        status: "FAILED",
        durationMs: 100,
        error: {
          name: "AIProviderError",
          code: "SERVICE_UNAVAILABLE",
          httpStatus: 503,
        },
      },
      {
        status: "FAILED",
        durationMs: 200,
        error: {
          name: "AIProviderError",
          code: "SERVICE_UNAVAILABLE",
          httpStatus: 503,
        },
      },
      {
        status: "FAILED",
        durationMs: 300,
        error: {
          name: "AIProviderError",
          code: "RATE_LIMIT",
          httpStatus: 429,
        },
      },
      {
        status: "FAILED",
        durationMs: 400,
        error: {
          name: "AIProviderError",
          code: "TIMEOUT",
        },
      },
      {
        status: "FAILED",
        durationMs: 500,
      },
      {
        status: "COMPLETED",
        durationMs: 600,
        model: "test-model",
        usage: {
          inputTokens: 100,
          outputTokens: 50,
        },
      },
    ];

    const run = initialReport.run;

    const scenario = run.scenarios[0];

    if (!scenario) {
      throw new Error("Expected an executed scenario.");
    }

    scenario.providerCalls = calls;

    run.providerCalls = calls.length;
    run.measuredProviderCalls = 1;
    run.totalTokens = 150;

    const report = generateReport(run, createMetadata());

    const diagnostics = report.diagnostics.provider;

    expect(diagnostics.totalCalls).toBe(6);
    expect(diagnostics.successfulCalls).toBe(1);
    expect(diagnostics.failedCalls).toBe(5);
    expect(diagnostics.failureRate).toBeCloseTo(5 / 6);

    expect(diagnostics.errorsByCode).toEqual({
      SERVICE_UNAVAILABLE: 2,
      RATE_LIMIT: 1,
      TIMEOUT: 1,
      UNKNOWN: 1,
    });

    expect(diagnostics.errorsByHttpStatus).toEqual({
      "503": 2,
      "429": 1,
    });

    expect(diagnostics.failedCallsWithoutHttpStatus).toBe(2);

    const countedHttpErrors = Object.values(
      diagnostics.errorsByHttpStatus,
    ).reduce((total, count) => total + count, 0);

    expect(countedHttpErrors + diagnostics.failedCallsWithoutHttpStatus).toBe(
      diagnostics.failedCalls,
    );

    const markdown = renderMarkdownReport(report);

    expect(markdown).toContain("| 503 | 2 |");
    expect(markdown).toContain("| 429 | 1 |");
    expect(markdown).toContain("| SERVICE_UNAVAILABLE | 2 |");
    expect(markdown).toContain("- Failed calls without HTTP status: 2");
    expect(report.diagnostics.retry).toEqual({
      retriedScenarios: 1,
      additionalAttempts: 5,
      recoveredScenarios: 0,
      unrecoveredScenarios: 1,
      recoveryRate: 0,
      maximumAttemptsObserved: 6,
    });
    expect(markdown).toContain("## Provider Attempt History");
    expect(markdown).toContain(
      "| EV-001 | 1 | FAILED | SERVICE_UNAVAILABLE | 503 |",
    );
    expect(markdown).toContain("| EV-001 | 6 | COMPLETED | N/A | N/A |");
  });
});

describe("Retry and budget report diagnostics", () => {
  function budgetSnapshot(run: EvaluationRunResult) {
    if (!run.budget) throw new Error("Expected budget snapshot.");
    return run.budget;
  }

  function budgetRun() {
    const run = createRun();
    run.providerCalls = 2;
    run.measuredProviderCalls = 1;
    run.totalTokens = 150;
    run.budget = {
      providerCalls: 2,
      measuredCalls: 1,
      unmeasuredCalls: 1,
      reservedCalls: 1,
      measuredTokens: 150,
      reservedTokens: 12288,
      accountedTokens: 12438,
      remainingProviderCalls: 22,
      remainingTokens: 87562,
      unresolvedUsage: false,
      attemptInProgress: false,
      budgetExceeded: false,
    };
    return run;
  }
  it("should report empty retry diagnostics", () => {
    expect(
      generateReport(createRun(), createMetadata()).diagnostics.retry,
    ).toEqual({
      retriedScenarios: 0,
      additionalAttempts: 0,
      recoveredScenarios: 0,
      unrecoveredScenarios: 0,
      recoveryRate: null,
      maximumAttemptsObserved: 0,
    });
  });
  it("should represent unavailable historical budget data as null", () => {
    expect(
      generateReport(createRun(), createMetadata()).diagnostics.budget,
    ).toBeNull();
  });
  it("should not invent historical reservation measurements", () => {
    const markdown = renderMarkdownReport(
      generateReport(createRun(), createMetadata()),
    );
    expect(markdown).toContain("Budget accounting snapshot: Not available.");
    expect(markdown).not.toContain("| Reserved tokens | 0 |");
  });
  it("should render unavailable recovery rates as N/A", () => {
    expect(
      renderMarkdownReport(generateReport(createRun(), createMetadata())),
    ).toContain("| Operational recovery rate | N/A |");
  });
  it("should render an empty provider attempt history", () => {
    const markdown = renderMarkdownReport(
      generateReport(createRun(), createMetadata()),
    );
    expect(markdown).toContain("## Provider Attempt History");
    expect(markdown).toContain("No provider attempts recorded.");
  });
  it("should render unavailable historical retry configuration", () => {
    expect(
      renderMarkdownReport(generateReport(createRun(), createMetadata())),
    ).toContain("Retry configuration: Not available.");
  });
  it("should preserve the execution budget snapshot", () => {
    const run = budgetRun();
    const report = generateReport(run, createMetadata());
    expect(report.diagnostics.budget).toEqual(run.budget);
    expect(report.diagnostics.tokenUsage.measuredTotalTokens).toBe(150);
    expect(report.diagnostics.tokenUsage.measurementCoverage).toBe(0.5);
    expect(report.diagnostics.tokenUsage.budgetExceeded).toBe(false);
  });
  it("should render measured and reserved tokens separately", () => {
    const markdown = renderMarkdownReport(
      generateReport(budgetRun(), createMetadata()),
    );
    expect(markdown).toContain("| Measured tokens | 150 |");
    expect(markdown).toContain("| Reserved tokens | 12288 |");
    expect(markdown).toContain("| Accounted tokens | 12438 |");
    expect(markdown).toContain("| Remaining tokens | 87562 |");
    expect(markdown).toContain("Reserved tokens are estimates");
  });
  it("should use accounted budget overshoot instead of measured tokens alone", () => {
    const run = budgetRun();
    run.limits.maxTotalTokens = 13000;
    run.totalTokens = 1000;
    run.budget = {
      ...budgetSnapshot(run),
      measuredTokens: 1000,
      accountedTokens: 13288,
      remainingTokens: 0,
      budgetExceeded: true,
    };
    const report = generateReport(run, createMetadata());
    expect(report.diagnostics.tokenUsage.measuredTotalTokens).toBe(1000);
    expect(report.diagnostics.tokenUsage.budgetExceeded).toBe(true);
    expect(renderMarkdownReport(report)).toContain("| Budget exceeded | Yes |");
  });
  it("should expose unresolved token usage", () => {
    const run = createRun();
    run.providerCalls = 1;
    run.budget = {
      providerCalls: 1,
      measuredCalls: 0,
      unmeasuredCalls: 1,
      reservedCalls: 0,
      measuredTokens: 0,
      reservedTokens: 0,
      accountedTokens: 0,
      remainingProviderCalls: 23,
      remainingTokens: 100000,
      unresolvedUsage: true,
      attemptInProgress: false,
      budgetExceeded: false,
    };
    const report = generateReport(run, createMetadata());
    expect(report.diagnostics.budget?.unresolvedUsage).toBe(true);
    expect(renderMarkdownReport(report)).toContain(
      "| Unresolved usage | Yes |",
    );
  });
  it("should render the effective retry configuration", () => {
    const run = createRun();
    run.retryConfiguration = {
      policy: {
        enabled: true,
        maxAttempts: 4,
        initialDelayMs: 1500,
        multiplier: 1.5,
        maxDelayMs: 8000,
        jitterRatio: 0.1,
      },
      unknownUsageReservation: 16000,
      allowUnknownUsageReservation: true,
    };
    const markdown = renderMarkdownReport(
      generateReport(run, createMetadata()),
    );
    for (const line of [
      "- Retries enabled: true",
      "- Maximum attempts per case: 4",
      "- Initial backoff: 1500 ms",
      "- Backoff multiplier: 1.5",
      "- Maximum backoff: 8000 ms",
      "- Jitter ratio: 0.1",
      "- Unknown usage reservation: 16000 tokens",
      "- Unknown usage reservation enabled: true",
    ])
      expect(markdown).toContain(line);
  });
  it("should preserve budget diagnostics in serialized JSON", () => {
    const serialized = JSON.stringify(
      generateReport(createRun(), createMetadata()),
    );
    expect(serialized).toContain('"reportVersion":"1.1.0"');
    expect(serialized).toContain('"budget":null');
    expect(serialized).toContain('"recoveryRate":null');
  });
});
