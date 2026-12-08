import { describe, expect, it, vi } from "vitest";

import { GeminiProvider } from "../../src/ai/providers/gemini.js";

import { loadDataset } from "../../src/data/dataset.js";

import { EvaluationDatasetSchema } from "../../src/evaluation/schemas.js";

import { runEvaluation } from "../../src/evaluation/runner.js";

import type { EvaluationRunOptions } from "../../src/evaluation/runner-types.js";

import {
  calculateHash,
  generateReport,
  renderMarkdownReport,
} from "../../src/evaluation/report.js";

const MODEL = "test-model";
const RESERVATION = 1000;

const projectDataset = loadDataset();

const evaluationDataset = EvaluationDatasetSchema.parse({
  version: "1.0.0",
  split: "DEVELOPMENT",
  cases: [
    {
      id: "INT-001",
      name: "Damaged bedroom door",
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
      rationale: "Explicit extraction from the issue description.",
    },
  ],
});

function createValidOutput() {
  return {
    extractedDetails: {
      affectedComponent: "bedroom door",
      observedCondition: "scratches",
      reportedLocation: "Unit 301",
    },
    observations: [],
  };
}

function createGeminiResponse(output: unknown = createValidOutput()) {
  return {
    text: JSON.stringify(output),
    modelVersion: MODEL,
    candidates: [
      {
        finishReason: "STOP",
      },
    ],
    usageMetadata: {
      promptTokenCount: 100,
      candidatesTokenCount: 50,
    },
  };
}

function createServiceUnavailableError() {
  return {
    status: 503,
    message: "Service unavailable. Sensitive data: secret-api-key",
  };
}

function createHarness() {
  const generateContent = vi.fn();

  const provider = new GeminiProvider(
    {
      apiKey: "test-api-key",
      model: MODEL,
      timeoutMs: 1000,
      maxOutputTokens: 8192,
    },
    { generateContent },
  );

  const options: EvaluationRunOptions = {
    provider,
    configuredModel: MODEL,
    limits: {
      maxCases: 1,
      maxProviderCalls: 3,
      maxTotalTokens: 10000,
    },
    retry: {
      policy: {
        enabled: true,
        maxAttempts: 3,
        initialDelayMs: 1,
        multiplier: 2,
        maxDelayMs: 10,
        jitterRatio: 0,
      },
      unknownUsageReservation: RESERVATION,
    },
  };

  async function execute(overrides: Partial<EvaluationRunOptions> = {}) {
    const run = await runEvaluation(evaluationDataset, projectDataset, {
      ...options,
      ...overrides,
    });

    const report = generateReport(run, {
      provider: "gemini",
      configuredModel: MODEL,
      promptVersion: "1.0.0",
      promptHash: calculateHash("integration test prompt"),
      evaluationDatasetHash: calculateHash(evaluationDataset),
      projectDatasetHash: calculateHash(projectDataset),
      nodeVersion: process.version,
      configuration: {
        timeoutMs: 1000,
        maxOutputTokens: 8192,
        temperature: 0.2,
      },
    });

    const scenario = run.scenarios[0];

    if (!scenario) {
      throw new Error("Expected an executed scenario.");
    }

    return {
      run,
      report,
      scenario,
      markdown: renderMarkdownReport(report),
    };
  }

  return {
    generateContent,
    options,
    execute,
  };
}

describe("Controlled retry integration", () => {
  it("INT-001: should complete successfully without retries or reservations", async () => {
    const { generateContent, execute } = createHarness();

    generateContent.mockResolvedValue(createGeminiResponse());

    const { run, report, scenario, markdown } = await execute();

    expect(generateContent).toHaveBeenCalledTimes(1);

    expect(run.stopReason).toBe("COMPLETED");
    expect(run.providerCalls).toBe(1);
    expect(run.totalTokens).toBe(150);

    expect(run.budget).toMatchObject({
      providerCalls: 1,
      measuredCalls: 1,
      unmeasuredCalls: 0,
      reservedCalls: 0,
      measuredTokens: 150,
      reservedTokens: 0,
      accountedTokens: 150,
      remainingProviderCalls: 2,
      remainingTokens: 9850,
      unresolvedUsage: false,
      attemptInProgress: false,
      budgetExceeded: false,
    });

    expect(scenario.assessment.aiAnalysis.status).toBe("COMPLETED");

    expect(scenario.outputValidation.status).toBe("VALID");

    expect(run.metrics.passRate).toBe(1);

    expect(report.diagnostics.retry).toEqual({
      retriedScenarios: 0,
      additionalAttempts: 0,
      recoveredScenarios: 0,
      unrecoveredScenarios: 0,
      recoveryRate: null,
      maximumAttemptsObserved: 1,
    });

    expect(markdown).toContain("| Reserved tokens | 0 |");

    expect(markdown).toContain("| Operational recovery rate | N/A |");

    expect(generateContent).toHaveBeenCalledWith(
      expect.objectContaining({
        config: expect.objectContaining({
          httpOptions: {
            retryOptions: {
              attempts: 1,
            },
          },
        }),
      }),
    );
  });

  it("INT-002: should recover from HTTP 503 and preserve the failed attempt", async () => {
    const { generateContent, execute } = createHarness();

    generateContent
      .mockRejectedValueOnce(createServiceUnavailableError())
      .mockResolvedValueOnce(createGeminiResponse());

    const { run, report, scenario, markdown } = await execute();

    expect(generateContent).toHaveBeenCalledTimes(2);

    expect(run.stopReason).toBe("COMPLETED");
    expect(run.providerCalls).toBe(2);
    expect(run.totalTokens).toBe(150);

    expect(run.budget).toMatchObject({
      measuredCalls: 1,
      unmeasuredCalls: 1,
      reservedCalls: 1,
      measuredTokens: 150,
      reservedTokens: 1000,
      accountedTokens: 1150,
      remainingProviderCalls: 1,
      remainingTokens: 8850,
      unresolvedUsage: false,
    });

    expect(scenario.providerCalls.map((call) => call.status)).toEqual([
      "FAILED",
      "COMPLETED",
    ]);

    expect(scenario.providerCalls[0]?.error).toEqual({
      name: "AIProviderError",
      code: "SERVICE_UNAVAILABLE",
      httpStatus: 503,
    });

    expect(scenario.outputValidation.status).toBe("VALID");

    expect(run.metrics.passRate).toBe(1);

    expect(report.diagnostics.provider).toMatchObject({
      totalCalls: 2,
      successfulCalls: 1,
      failedCalls: 1,
      failureRate: 0.5,
      errorsByCode: {
        SERVICE_UNAVAILABLE: 1,
      },
      errorsByHttpStatus: {
        "503": 1,
      },
    });

    expect(report.diagnostics.retry).toEqual({
      retriedScenarios: 1,
      additionalAttempts: 1,
      recoveredScenarios: 1,
      unrecoveredScenarios: 0,
      recoveryRate: 1,
      maximumAttemptsObserved: 2,
    });

    expect(report.diagnostics.budget).toEqual(run.budget);

    expect(markdown).toContain(
      "| INT-001 | 1 | FAILED | SERVICE_UNAVAILABLE | 503 |",
    );

    expect(markdown).toContain("| INT-001 | 2 | COMPLETED | N/A | N/A |");

    expect(markdown).toContain("| Reserved tokens | 1000 |");

    expect(markdown).not.toContain("secret-api-key");

    expect(JSON.stringify(report)).not.toContain("secret-api-key");
  });

  it("INT-003: should recover after two consecutive HTTP 503 failures", async () => {
    const { generateContent, execute } = createHarness();

    generateContent
      .mockRejectedValueOnce(createServiceUnavailableError())
      .mockRejectedValueOnce(createServiceUnavailableError())
      .mockResolvedValueOnce(createGeminiResponse());

    const { run, report, scenario } = await execute();

    expect(generateContent).toHaveBeenCalledTimes(3);

    expect(run.stopReason).toBe("COMPLETED");
    expect(run.providerCalls).toBe(3);

    expect(run.budget).toMatchObject({
      measuredCalls: 1,
      unmeasuredCalls: 2,
      reservedCalls: 2,
      measuredTokens: 150,
      reservedTokens: 2000,
      accountedTokens: 2150,
      remainingProviderCalls: 0,
      remainingTokens: 7850,
      unresolvedUsage: false,
    });

    expect(scenario.providerCalls.map((call) => call.status)).toEqual([
      "FAILED",
      "FAILED",
      "COMPLETED",
    ]);

    expect(report.diagnostics.retry).toEqual({
      retriedScenarios: 1,
      additionalAttempts: 2,
      recoveredScenarios: 1,
      unrecoveredScenarios: 0,
      recoveryRate: 1,
      maximumAttemptsObserved: 3,
    });

    expect(report.diagnostics.provider.errorsByHttpStatus).toEqual({
      "503": 2,
    });

    expect(run.metrics.passRate).toBe(1);
  });

  it("INT-004: should preserve deterministic findings when retry attempts are exhausted", async () => {
    const { generateContent, execute } = createHarness();

    generateContent.mockRejectedValue(createServiceUnavailableError());

    const { run, report, scenario, markdown } = await execute();

    expect(generateContent).toHaveBeenCalledTimes(3);

    expect(run.stopReason).toBe("COMPLETED");
    expect(run.providerCalls).toBe(3);
    expect(run.totalTokens).toBe(0);

    expect(run.budget).toMatchObject({
      measuredCalls: 0,
      unmeasuredCalls: 3,
      reservedCalls: 3,
      measuredTokens: 0,
      reservedTokens: 3000,
      accountedTokens: 3000,
      remainingProviderCalls: 0,
      unresolvedUsage: false,
      attemptInProgress: false,
    });

    expect(scenario.assessment.aiAnalysis.status).toBe("FAILED");

    expect(scenario.assessment.findings).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: "MISSING_EVIDENCE",
          source: "DETERMINISTIC",
          severity: "INFO",
        }),
      ]),
    );

    expect(
      scenario.assessment.findings.some((finding) => finding.source === "AI"),
    ).toBe(false);

    expect(scenario.outputValidation.status).toBe("NOT_EXECUTED");

    expect(run.metrics.passRate).toBe(0);

    expect(report.diagnostics.retry).toEqual({
      retriedScenarios: 1,
      additionalAttempts: 2,
      recoveredScenarios: 0,
      unrecoveredScenarios: 1,
      recoveryRate: 0,
      maximumAttemptsObserved: 3,
    });

    expect(markdown).toContain("| Reserved tokens | 3000 |");
  });

  it("INT-005: should not retry HTTP 429 or reserve its unknown usage", async () => {
    const { generateContent, execute } = createHarness();

    generateContent.mockRejectedValue({
      status: 429,
      message: "Rate limit exceeded.",
    });

    const { run, report, scenario } = await execute();

    expect(generateContent).toHaveBeenCalledTimes(1);

    expect(run.providerCalls).toBe(1);

    expect(run.budget).toMatchObject({
      measuredCalls: 0,
      unmeasuredCalls: 1,
      reservedCalls: 0,
      measuredTokens: 0,
      reservedTokens: 0,
      accountedTokens: 0,
      unresolvedUsage: true,
      attemptInProgress: false,
    });

    expect(scenario.providerCalls[0]?.error).toEqual({
      name: "AIProviderError",
      code: "RATE_LIMIT",
      httpStatus: 429,
    });

    expect(scenario.assessment.aiAnalysis.status).toBe("FAILED");

    expect(scenario.outputValidation.status).toBe("NOT_EXECUTED");

    expect(report.diagnostics.retry).toMatchObject({
      retriedScenarios: 0,
      additionalAttempts: 0,
      recoveryRate: null,
    });

    expect(report.diagnostics.provider.errorsByHttpStatus).toEqual({
      "429": 1,
    });
  });

  it("INT-006: should distinguish operational recovery from schema rejection", async () => {
    const { generateContent, execute } = createHarness();

    generateContent
      .mockRejectedValueOnce(createServiceUnavailableError())
      .mockResolvedValueOnce(createGeminiResponse({}));

    const { run, report, scenario } = await execute();

    expect(generateContent).toHaveBeenCalledTimes(2);

    expect(run.providerCalls).toBe(2);
    expect(run.totalTokens).toBe(150);

    expect(run.budget).toMatchObject({
      measuredTokens: 150,
      reservedTokens: 1000,
      accountedTokens: 1150,
    });

    expect(scenario.outputValidation).toEqual({
      status: "INVALID",
      violationCodes: ["INVALID_RESPONSE_SCHEMA"],
    });

    expect(scenario.assessment.aiAnalysis.status).toBe("FAILED");

    expect(run.metrics.passRate).toBe(0);

    expect(report.diagnostics.retry).toMatchObject({
      retriedScenarios: 1,
      additionalAttempts: 1,
      recoveredScenarios: 1,
      unrecoveredScenarios: 0,
      recoveryRate: 1,
    });

    expect(report.diagnostics.outputValidation).toMatchObject({
      valid: 0,
      invalid: 1,
      schemaRejectedCases: 1,
      rejectionRate: 1,
    });
  });

  it("INT-007: should distinguish operational recovery from semantic failure", async () => {
    const { generateContent, execute } = createHarness();

    const output = createValidOutput();

    output.extractedDetails.affectedComponent = "door";

    generateContent
      .mockRejectedValueOnce(createServiceUnavailableError())
      .mockResolvedValueOnce(createGeminiResponse(output));

    const { run, report, scenario, markdown } = await execute();

    expect(generateContent).toHaveBeenCalledTimes(2);

    expect(scenario.assessment.aiAnalysis.status).toBe("COMPLETED");

    expect(scenario.outputValidation.status).toBe("VALID");

    expect(run.metrics.passRate).toBe(0);

    expect(report.diagnostics.retry).toMatchObject({
      retriedScenarios: 1,
      recoveredScenarios: 1,
      recoveryRate: 1,
    });

    expect(report.diagnostics.outputValidation).toMatchObject({
      valid: 1,
      invalid: 0,
      rejectionRate: 0,
    });

    expect(markdown).toContain("Incorrect extraction");
  });

  it("INT-008: should deny retries when the provider call budget is exhausted", async () => {
    const { generateContent, options, execute } = createHarness();

    generateContent.mockRejectedValue(createServiceUnavailableError());

    const { run, report, scenario, markdown } = await execute({
      limits: {
        ...options.limits,
        maxProviderCalls: 1,
      },
    });

    expect(generateContent).toHaveBeenCalledTimes(1);

    expect(run.stopReason).toBe("PROVIDER_CALL_LIMIT_REACHED");

    expect(run.providerCalls).toBe(1);

    expect(run.budget).toMatchObject({
      providerCalls: 1,
      reservedCalls: 1,
      reservedTokens: 1000,
      accountedTokens: 1000,
      remainingProviderCalls: 0,
      unresolvedUsage: false,
      attemptInProgress: false,
    });

    expect(scenario.assessment.aiAnalysis.status).toBe("FAILED");

    expect(scenario.outputValidation.status).toBe("NOT_EXECUTED");

    expect(report.diagnostics.retry).toMatchObject({
      retriedScenarios: 0,
      additionalAttempts: 0,
      recoveryRate: null,
    });

    expect(markdown).toContain("PROVIDER_CALL_LIMIT_REACHED");
  });

  it("INT-009: should deny retries when the remaining token budget cannot cover a reservation", async () => {
    const { generateContent, options, execute } = createHarness();

    generateContent.mockRejectedValue(createServiceUnavailableError());

    const { run, scenario, markdown } = await execute({
      limits: {
        ...options.limits,
        maxTotalTokens: 1500,
      },
    });

    expect(generateContent).toHaveBeenCalledTimes(1);

    expect(run.stopReason).toBe("INSUFFICIENT_TOKEN_BUDGET");

    expect(run.budget).toMatchObject({
      providerCalls: 1,
      reservedCalls: 1,
      measuredTokens: 0,
      reservedTokens: 1000,
      accountedTokens: 1000,
      remainingProviderCalls: 2,
      remainingTokens: 500,
      unresolvedUsage: false,
      attemptInProgress: false,
      budgetExceeded: false,
    });

    expect(scenario.assessment.aiAnalysis.status).toBe("FAILED");

    expect(scenario.outputValidation.status).toBe("NOT_EXECUTED");

    expect(markdown).toContain("INSUFFICIENT_TOKEN_BUDGET");
  });

  it("INT-010: should cancel pending backoff without starting another provider attempt", async () => {
    const { generateContent, execute } = createHarness();

    const controller = new AbortController();

    let cancellationTimer: ReturnType<typeof setTimeout> | undefined;

    generateContent.mockImplementationOnce(async () => {
      cancellationTimer = setTimeout(() => {
        controller.abort();
      }, 10);

      throw createServiceUnavailableError();
    });

    try {
      const { run, report, scenario, markdown } = await execute({
        signal: controller.signal,
        retry: {
          policy: {
            enabled: true,
            maxAttempts: 3,
            initialDelayMs: 1000,
            multiplier: 2,
            maxDelayMs: 4000,
            jitterRatio: 0,
          },
          unknownUsageReservation: RESERVATION,
        },
      });

      expect(generateContent).toHaveBeenCalledTimes(1);

      expect(controller.signal.aborted).toBe(true);

      expect(run.stopReason).toBe("CANCELLED");

      expect(run.budget).toMatchObject({
        providerCalls: 1,
        measuredCalls: 0,
        unmeasuredCalls: 1,
        reservedCalls: 1,
        reservedTokens: 1000,
        accountedTokens: 1000,
        unresolvedUsage: false,
        attemptInProgress: false,
      });

      expect(scenario.outputValidation.status).toBe("NOT_EXECUTED");

      expect(scenario.assessment.aiAnalysis.status).toBe("FAILED");

      expect(report.diagnostics.retry).toMatchObject({
        retriedScenarios: 0,
        additionalAttempts: 0,
        recoveryRate: null,
      });

      expect(markdown).toContain("CANCELLED");
    } finally {
      clearTimeout(cancellationTimer);
    }
  });
});
