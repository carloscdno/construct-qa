import { AIProviderError } from "../../src/ai/errors.js";
import { describe, expect, it, vi } from "vitest";

import { loadDataset } from "../../src/data/dataset.js";

import type {
  AIProvider,
  AIProviderRequest,
  AIProviderResult,
} from "../../src/ai/types.js";

import { EvaluationDatasetSchema } from "../../src/evaluation/schemas.js";

import type { EvaluationRunOptions } from "../../src/evaluation/runner-types.js";

import { runEvaluation } from "../../src/evaluation/runner.js";

const projectDataset = loadDataset();

function createEvaluationDataset() {
  const cases = Array.from({ length: 3 }, (_, index) => ({
    id: `EV-${index + 1}`,
    name: `Door damage ${index + 1}`,
    category: "EXTRACTION",
    draft: {
      projectId: "PRJ-001",
      title: "Damaged bedroom door",
      description: "The bedroom door in Unit 301 has visible scratches.",
      discipline: "ARCHITECTURAL",
      locationId: "LOC-001",
    },
    expected: {
      aiStatus: "COMPLETED",
      extractedDetails: {
        affectedComponent: ["bedroom door"],
        observedCondition: ["visible scratches"],
        reportedLocation: ["Unit 301"],
      },
      observationCodes: [],
      duplicateIssueIds: [],
    },
    rationale: "All expected details are explicitly stated.",
  }));

  return EvaluationDatasetSchema.parse({
    version: "1.0.0",
    split: "DEVELOPMENT",
    cases,
  });
}

function createSkippedDataset() {
  return EvaluationDatasetSchema.parse({
    version: "1.0.0",
    split: "DEVELOPMENT",
    cases: [
      {
        id: "EV-SKIP",
        name: "Incomplete issue",
        category: "ELIGIBILITY",
        draft: {},
        expected: {
          aiStatus: "SKIPPED",
        },
        rationale: "Required information is missing.",
      },
    ],
  });
}

function createResponse(): AIProviderResult {
  return {
    model: "test-model-version",
    output: {
      extractedDetails: {
        affectedComponent: "bedroom door",
        observedCondition: "visible scratches",
        reportedLocation: "Unit 301",
      },
      observations: [],
    },
    usage: {
      inputTokens: 100,
      outputTokens: 50,
    },
  };
}

function createProvider() {
  return {
    analyze: vi.fn<AIProvider["analyze"]>().mockResolvedValue(createResponse()),
  };
}

function createOptions(
  provider: AIProvider = createProvider(),
): EvaluationRunOptions {
  return {
    provider,
    configuredModel: "test-model",
    limits: {
      maxCases: 40,
      maxProviderCalls: 40,
      maxTotalTokens: 100000,
    },
  };
}

describe("runEvaluation", () => {
  it("should execute all evaluation cases", async () => {
    const result = await runEvaluation(
      createEvaluationDataset(),
      projectDataset,
      createOptions(),
    );

    expect(result.stopReason).toBe("COMPLETED");
    expect(result.plannedCases).toBe(3);
    expect(result.executedCases).toBe(3);
    expect(result.remainingCases).toBe(0);
    expect(result.scenarios).toHaveLength(3);
  });

  it("should calculate aggregate metrics", async () => {
    const result = await runEvaluation(
      createEvaluationDataset(),
      projectDataset,
      createOptions(),
    );

    expect(result.metrics.totalCases).toBe(3);
    expect(result.metrics.passedCases).toBe(3);
    expect(result.metrics.passRate).toBe(1);
    expect(result.metrics.extraction.overall.accuracy).toBe(1);
  });

  it("should capture provider call counts and token usage", async () => {
    const result = await runEvaluation(
      createEvaluationDataset(),
      projectDataset,
      createOptions(),
    );

    expect(result.providerCalls).toBe(3);
    expect(result.measuredProviderCalls).toBe(3);
    expect(result.totalTokens).toBe(450);
  });

  it("should record dataset and model metadata", async () => {
    const result = await runEvaluation(
      createEvaluationDataset(),
      projectDataset,
      createOptions(),
    );

    expect(result.datasetVersion).toBe("1.0.0");
    expect(result.datasetSplit).toBe("DEVELOPMENT");
    expect(result.configuredModel).toBe("test-model");

    expect(result.actualModels).toEqual(["test-model-version"]);

    expect(result.runId).not.toBe("");
    expect(result.durationMs).toBeGreaterThanOrEqual(0);
  });

  it("should preserve individual assessments", async () => {
    const result = await runEvaluation(
      createEvaluationDataset(),
      projectDataset,
      createOptions(),
    );

    expect(result.scenarios[0]?.assessment.aiAnalysis.status).toBe("COMPLETED");

    expect(result.scenarios[0]?.assessment.findings).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: "MISSING_EVIDENCE",
          source: "DETERMINISTIC",
        }),
      ]),
    );
  });

  it("should execute provider requests sequentially", async () => {
    let active = 0;
    let maximumActive = 0;

    const provider: AIProvider = {
      async analyze() {
        active++;
        maximumActive = Math.max(maximumActive, active);

        await new Promise<void>((resolve) => setTimeout(resolve, 5));

        active--;

        return createResponse();
      },
    };

    await runEvaluation(
      createEvaluationDataset(),
      projectDataset,
      createOptions(provider),
    );

    expect(maximumActive).toBe(1);
  });

  it("should preserve dataset execution order", async () => {
    const result = await runEvaluation(
      createEvaluationDataset(),
      projectDataset,
      createOptions(),
    );

    expect(result.scenarios.map((scenario) => scenario.testCase.id)).toEqual([
      "EV-1",
      "EV-2",
      "EV-3",
    ]);
  });

  it("should not call the provider for ineligible cases", async () => {
    const provider = createProvider();

    const result = await runEvaluation(
      createSkippedDataset(),
      projectDataset,
      createOptions(provider),
    );

    expect(provider.analyze).not.toHaveBeenCalled();
    expect(result.providerCalls).toBe(0);
    expect(result.metrics.passedCases).toBe(1);

    expect(result.scenarios[0]?.outputValidation.status).toBe("NOT_EXECUTED");
  });

  it("should record valid AI output", async () => {
    const result = await runEvaluation(
      createEvaluationDataset(),
      projectDataset,
      createOptions(),
    );

    expect(result.scenarios[0]?.outputValidation).toEqual({
      status: "VALID",
      violationCodes: [],
    });
  });

  it("should record schema validation violations", async () => {
    const provider = createProvider();

    provider.analyze.mockResolvedValue({
      ...createResponse(),
      output: {},
    });

    const result = await runEvaluation(
      createEvaluationDataset(),
      projectDataset,
      createOptions(provider),
    );

    expect(result.scenarios[0]?.assessment.aiAnalysis.status).toBe("FAILED");

    expect(result.scenarios[0]?.outputValidation).toEqual({
      status: "INVALID",
      violationCodes: ["INVALID_RESPONSE_SCHEMA"],
    });

    expect(result.executedCases).toBe(3);
  });

  it("should record grounding violations", async () => {
    const provider = createProvider();

    provider.analyze.mockResolvedValue({
      ...createResponse(),
      output: {
        extractedDetails: {
          affectedComponent: "invented component",
          observedCondition: "visible scratches",
          reportedLocation: "Unit 301",
        },
        observations: [],
      },
    });

    const result = await runEvaluation(
      createEvaluationDataset(),
      projectDataset,
      createOptions(provider),
    );

    expect(result.scenarios[0]?.outputValidation.violationCodes).toContain(
      "UNGROUNDED_EXTRACTION",
    );
  });

  it("should preserve raw provider output", async () => {
    const result = await runEvaluation(
      createEvaluationDataset(),
      projectDataset,
      createOptions(),
    );

    expect(result.scenarios[0]?.providerCalls[0]?.rawOutput).toEqual(
      createResponse().output,
    );
  });

  it("should respect the scenario limit", async () => {
    const provider = createProvider();
    const options = createOptions(provider);

    options.limits.maxCases = 2;

    const result = await runEvaluation(
      createEvaluationDataset(),
      projectDataset,
      options,
    );

    expect(result.stopReason).toBe("CASE_LIMIT_REACHED");
    expect(result.executedCases).toBe(2);
    expect(result.remainingCases).toBe(1);
    expect(provider.analyze).toHaveBeenCalledTimes(2);
  });

  it("should respect the provider call limit", async () => {
    const provider = createProvider();
    const options = createOptions(provider);

    options.limits.maxProviderCalls = 1;

    const result = await runEvaluation(
      createEvaluationDataset(),
      projectDataset,
      options,
    );

    expect(result.stopReason).toBe("PROVIDER_CALL_LIMIT_REACHED");

    expect(result.executedCases).toBe(1);
    expect(provider.analyze).toHaveBeenCalledTimes(1);
  });

  it("should stop when the token limit is reached", async () => {
    const provider = createProvider();
    const options = createOptions(provider);

    options.limits.maxTotalTokens = 150;

    const result = await runEvaluation(
      createEvaluationDataset(),
      projectDataset,
      options,
    );

    expect(result.stopReason).toBe("TOKEN_LIMIT_REACHED");
    expect(result.totalTokens).toBe(150);
    expect(provider.analyze).toHaveBeenCalledTimes(1);
  });

  it("should expose token limit overshoot", async () => {
    const options = createOptions();

    options.limits.maxTotalTokens = 100;

    const result = await runEvaluation(
      createEvaluationDataset(),
      projectDataset,
      options,
    );

    expect(result.totalTokens).toBe(150);
    expect(result.stopReason).toBe("TOKEN_LIMIT_REACHED");
    expect(result.executedCases).toBe(1);
  });

  it("should stop when provider token usage is unavailable", async () => {
    const provider = createProvider();

    provider.analyze.mockResolvedValue({
      model: "test-model",
      output: createResponse().output,
    });

    const result = await runEvaluation(
      createEvaluationDataset(),
      projectDataset,
      createOptions(provider),
    );

    expect(result.stopReason).toBe("TOKEN_USAGE_UNAVAILABLE");
    expect(result.executedCases).toBe(1);
    expect(result.measuredProviderCalls).toBe(0);
    expect(provider.analyze).toHaveBeenCalledTimes(1);
  });

  it("should preserve provider failures before stopping", async () => {
    const provider = createProvider();

    provider.analyze.mockRejectedValue(new Error("Provider unavailable."));

    const result = await runEvaluation(
      createEvaluationDataset(),
      projectDataset,
      createOptions(provider),
    );

    expect(result.executedCases).toBe(1);
    expect(result.metrics.execution.failed).toBe(1);
    expect(result.metrics.passRate).toBe(0);

    expect(result.scenarios[0]?.providerCalls[0]?.status).toBe("FAILED");

    expect(result.stopReason).toBe("TOKEN_USAGE_UNAVAILABLE");
  });

  it("should stop before execution when already cancelled", async () => {
    const provider = createProvider();
    const controller = new AbortController();

    controller.abort();

    const result = await runEvaluation(
      createEvaluationDataset(),
      projectDataset,
      {
        ...createOptions(provider),
        signal: controller.signal,
      },
    );

    expect(result.stopReason).toBe("CANCELLED");
    expect(result.executedCases).toBe(0);
    expect(result.remainingCases).toBe(3);
    expect(provider.analyze).not.toHaveBeenCalled();
  });

  it("should stop after cancellation during a provider call", async () => {
    const controller = new AbortController();

    const provider = createProvider();

    provider.analyze.mockImplementation(async () => {
      controller.abort();

      return createResponse();
    });

    const result = await runEvaluation(
      createEvaluationDataset(),
      projectDataset,
      {
        ...createOptions(provider),
        signal: controller.signal,
      },
    );

    expect(result.stopReason).toBe("CANCELLED");
    expect(result.executedCases).toBe(1);
    expect(provider.analyze).toHaveBeenCalledTimes(1);
  });

  it("should forward the cancellation signal", async () => {
    const controller = new AbortController();
    const provider = createProvider();

    await runEvaluation(createEvaluationDataset(), projectDataset, {
      ...createOptions(provider),
      signal: controller.signal,
    });

    const request: AIProviderRequest | undefined =
      provider.analyze.mock.calls[0]?.[0];

    expect(request?.signal).toBe(controller.signal);
  });

  it("should aggregate only executed scenarios", async () => {
    const options = createOptions();

    options.limits.maxCases = 1;

    const result = await runEvaluation(
      createEvaluationDataset(),
      projectDataset,
      options,
    );

    expect(result.metrics.totalCases).toBe(1);
    expect(result.plannedCases).toBe(3);
    expect(result.remainingCases).toBe(2);
  });

  it("should validate dataset integrity before provider calls", async () => {
    const provider = createProvider();
    const dataset = createEvaluationDataset();

    const testCase = dataset.cases[0]!;

    if (testCase.expected.aiStatus !== "COMPLETED") {
      throw new Error("Invalid fixture.");
    }

    testCase.expected.extractedDetails.affectedComponent = [
      "invented component",
    ];

    await expect(
      runEvaluation(dataset, projectDataset, createOptions(provider)),
    ).rejects.toThrow(/affectedComponent/);

    expect(provider.analyze).not.toHaveBeenCalled();
  });

  it.each([0, -1, 1.5, Infinity, NaN])(
    "should reject invalid case limit %s",
    async (value) => {
      const options = createOptions();

      options.limits.maxCases = value;

      await expect(
        runEvaluation(createEvaluationDataset(), projectDataset, options),
      ).rejects.toThrow(/maxCases/);
    },
  );

  it("should reject invalid provider call limits", async () => {
    const options = createOptions();

    options.limits.maxProviderCalls = 0;

    await expect(
      runEvaluation(createEvaluationDataset(), projectDataset, options),
    ).rejects.toThrow(/maxProviderCalls/);
  });

  it("should reject invalid token limits", async () => {
    const options = createOptions();

    options.limits.maxTotalTokens = -1;

    await expect(
      runEvaluation(createEvaluationDataset(), projectDataset, options),
    ).rejects.toThrow(/maxTotalTokens/);
  });

  it("should reject an empty configured model", async () => {
    const options = createOptions();

    options.configuredModel = " ";

    await expect(
      runEvaluation(createEvaluationDataset(), projectDataset, options),
    ).rejects.toThrow(/configuredModel/);
  });

  it("should report completed when all cases fit the limits", async () => {
    const options = createOptions();

    options.limits = {
      maxCases: 3,
      maxProviderCalls: 3,
      maxTotalTokens: 450,
    };

    const result = await runEvaluation(
      createEvaluationDataset(),
      projectDataset,
      options,
    );

    expect(result.stopReason).toBe("COMPLETED");
    expect(result.remainingCases).toBe(0);
  });
});

describe("Evaluation runner boundary conditions", () => {
  it("should preserve zero token usage as a valid measurement", async () => {
    const provider = createProvider();

    provider.analyze.mockResolvedValue({
      ...createResponse(),
      usage: {
        inputTokens: 0,
        outputTokens: 0,
      },
    });

    const result = await runEvaluation(
      createEvaluationDataset(),
      projectDataset,
      createOptions(provider),
    );

    expect(result.stopReason).toBe("COMPLETED");
    expect(result.measuredProviderCalls).toBe(3);
    expect(result.totalTokens).toBe(0);
  });

  it.each([-1, 1.5, Infinity, NaN])(
    "should stop on invalid token usage %s",
    async (value) => {
      const provider = createProvider();

      provider.analyze.mockResolvedValue({
        ...createResponse(),
        usage: {
          inputTokens: value,
          outputTokens: 50,
        },
      });

      const result = await runEvaluation(
        createEvaluationDataset(),
        projectDataset,
        createOptions(provider),
      );

      expect(result.stopReason).toBe("TOKEN_USAGE_UNAVAILABLE");

      expect(result.measuredProviderCalls).toBe(0);
      expect(result.executedCases).toBe(1);
    },
  );

  it("should record distinct actual model versions", async () => {
    const provider = createProvider();

    provider.analyze
      .mockResolvedValueOnce({
        ...createResponse(),
        model: "model-version-a",
      })
      .mockResolvedValueOnce({
        ...createResponse(),
        model: "model-version-b",
      })
      .mockResolvedValueOnce({
        ...createResponse(),
        model: "model-version-a",
      });

    const result = await runEvaluation(
      createEvaluationDataset(),
      projectDataset,
      createOptions(provider),
    );

    expect(result.actualModels).toEqual(["model-version-a", "model-version-b"]);
  });

  it("should retain unknown usage on the final scenario", async () => {
    const provider = createProvider();

    provider.analyze
      .mockResolvedValueOnce(createResponse())
      .mockResolvedValueOnce(createResponse())
      .mockResolvedValueOnce({
        model: "test-model",
        output: createResponse().output,
      });

    const result = await runEvaluation(
      createEvaluationDataset(),
      projectDataset,
      createOptions(provider),
    );

    expect(result.stopReason).toBe("COMPLETED");
    expect(result.executedCases).toBe(3);
    expect(result.providerCalls).toBe(3);
    expect(result.measuredProviderCalls).toBe(2);
    expect(result.totalTokens).toBe(300);
  });

  it("should isolate telemetry between separate runs", async () => {
    const provider = createProvider();

    const first = await runEvaluation(
      createEvaluationDataset(),
      projectDataset,
      createOptions(provider),
    );

    const second = await runEvaluation(
      createEvaluationDataset(),
      projectDataset,
      createOptions(provider),
    );

    expect(first.runId).not.toBe(second.runId);
    expect(first.providerCalls).toBe(3);
    expect(second.providerCalls).toBe(3);
    expect(provider.analyze).toHaveBeenCalledTimes(6);
  });

  it("should reject an invalid dataset structure", async () => {
    const provider = createProvider();
    const dataset = createEvaluationDataset();

    dataset.cases = [];

    await expect(
      runEvaluation(dataset, projectDataset, createOptions(provider)),
    ).rejects.toThrow();

    expect(provider.analyze).not.toHaveBeenCalled();
  });
});

describe("Evaluation runner retry integration", () => {
  const unavailableError = new AIProviderError(
    "SERVICE_UNAVAILABLE",
    "Provider unavailable.",
    503,
  );

  function createRetryOptions(
    provider: AIProvider = createProvider(),
  ): EvaluationRunOptions {
    return {
      ...createOptions(provider),
      retry: {
        policy: {
          enabled: true,
          maxAttempts: 3,
          initialDelayMs: 1,
          jitterRatio: 0,
        },
        unknownUsageReservation: 1000,
      },
    };
  }

  it("should disable retries by default", async () => {
    const provider = createProvider();

    provider.analyze.mockRejectedValue(unavailableError);

    const result = await runEvaluation(
      createEvaluationDataset(),
      projectDataset,
      createOptions(provider),
    );

    expect(provider.analyze).toHaveBeenCalledTimes(1);

    expect(result.stopReason).toBe("TOKEN_USAGE_UNAVAILABLE");

    expect(result.budget).toMatchObject({
      providerCalls: 1,
      reservedCalls: 0,
      reservedTokens: 0,
      unresolvedUsage: true,
    });

    expect(result.retryConfiguration).toMatchObject({
      policy: {
        enabled: false,
      },
      unknownUsageReservation: 12288,
      allowUnknownUsageReservation: false,
    });
  });

  it("should recover from HTTP 503 and continue evaluation", async () => {
    const provider = createProvider();

    provider.analyze
      .mockRejectedValueOnce(unavailableError)
      .mockResolvedValue(createResponse());

    const result = await runEvaluation(
      createEvaluationDataset(),
      projectDataset,
      createRetryOptions(provider),
    );

    expect(result.stopReason).toBe("COMPLETED");
    expect(result.executedCases).toBe(3);
    expect(result.metrics.passedCases).toBe(3);

    expect(provider.analyze).toHaveBeenCalledTimes(4);

    expect(result.providerCalls).toBe(4);
    expect(result.measuredProviderCalls).toBe(3);
    expect(result.totalTokens).toBe(450);

    expect(result.budget).toMatchObject({
      providerCalls: 4,
      measuredCalls: 3,
      unmeasuredCalls: 1,
      reservedCalls: 1,
      measuredTokens: 450,
      reservedTokens: 1000,
      accountedTokens: 1450,
      unresolvedUsage: false,
      attemptInProgress: false,
    });

    expect(
      result.scenarios[0]?.providerCalls.map((call) => call.status),
    ).toEqual(["FAILED", "COMPLETED"]);

    expect(result.scenarios[0]?.providerCalls[0]?.error).toMatchObject({
      code: "SERVICE_UNAVAILABLE",
      httpStatus: 503,
    });

    expect(result.scenarios[0]?.outputValidation).toEqual({
      status: "VALID",
      violationCodes: [],
    });
  });

  it("should share the provider call budget across scenarios", async () => {
    const provider = createProvider();

    provider.analyze
      .mockRejectedValueOnce(unavailableError)
      .mockResolvedValue(createResponse());

    const options = createRetryOptions(provider);

    options.limits.maxProviderCalls = 2;

    const result = await runEvaluation(
      createEvaluationDataset(),
      projectDataset,
      options,
    );

    expect(result.stopReason).toBe("PROVIDER_CALL_LIMIT_REACHED");

    expect(result.executedCases).toBe(1);
    expect(result.remainingCases).toBe(2);
    expect(result.metrics.passedCases).toBe(1);

    expect(provider.analyze).toHaveBeenCalledTimes(2);

    expect(result.budget).toMatchObject({
      providerCalls: 2,
      remainingProviderCalls: 0,
    });
  });

  it("should share token reservations across scenarios", async () => {
    const provider = createProvider();

    provider.analyze
      .mockRejectedValueOnce(unavailableError)
      .mockResolvedValue(createResponse());

    const options = createRetryOptions(provider);

    options.limits.maxTotalTokens = 2150;

    const result = await runEvaluation(
      createEvaluationDataset(),
      projectDataset,
      options,
    );

    expect(result.stopReason).toBe("INSUFFICIENT_TOKEN_BUDGET");

    expect(result.executedCases).toBe(2);
    expect(result.remainingCases).toBe(1);
    expect(result.metrics.passedCases).toBe(2);

    expect(provider.analyze).toHaveBeenCalledTimes(3);

    expect(result.budget).toMatchObject({
      measuredTokens: 300,
      reservedTokens: 1000,
      accountedTokens: 1300,
      remainingTokens: 850,
    });
  });

  it("should stop before executing a case when initial reservation capacity is insufficient", async () => {
    const provider = createProvider();

    const options = createRetryOptions(provider);

    options.limits.maxTotalTokens = 999;

    const result = await runEvaluation(
      createEvaluationDataset(),
      projectDataset,
      options,
    );

    expect(result.stopReason).toBe("INSUFFICIENT_TOKEN_BUDGET");

    expect(result.executedCases).toBe(0);
    expect(result.remainingCases).toBe(3);
    expect(result.scenarios).toHaveLength(0);

    expect(provider.analyze).not.toHaveBeenCalled();

    expect(result.budget).toMatchObject({
      providerCalls: 0,
      accountedTokens: 0,
      remainingTokens: 999,
    });
  });

  it("should preserve the current scenario when a retry is denied by the call budget", async () => {
    const provider = createProvider();

    provider.analyze.mockRejectedValue(unavailableError);

    const options = createRetryOptions(provider);

    options.limits.maxProviderCalls = 1;

    const result = await runEvaluation(
      createEvaluationDataset(),
      projectDataset,
      options,
    );

    expect(result.stopReason).toBe("PROVIDER_CALL_LIMIT_REACHED");

    expect(result.executedCases).toBe(1);
    expect(result.remainingCases).toBe(2);

    expect(provider.analyze).toHaveBeenCalledTimes(1);

    expect(result.scenarios[0]?.assessment.aiAnalysis.status).toBe("FAILED");

    expect(result.scenarios[0]?.assessment.findings).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: "MISSING_EVIDENCE",
          source: "DETERMINISTIC",
        }),
      ]),
    );

    expect(result.scenarios[0]?.outputValidation.status).toBe("NOT_EXECUTED");

    expect(result.scenarios[0]?.providerCalls).toHaveLength(1);
  });

  it("should preserve the current scenario when a retry is denied by the token budget", async () => {
    const provider = createProvider();

    provider.analyze.mockRejectedValue(unavailableError);

    const options = createRetryOptions(provider);

    options.limits.maxTotalTokens = 1500;

    const result = await runEvaluation(
      createEvaluationDataset(),
      projectDataset,
      options,
    );

    expect(result.stopReason).toBe("INSUFFICIENT_TOKEN_BUDGET");

    expect(result.executedCases).toBe(1);

    expect(provider.analyze).toHaveBeenCalledTimes(1);

    expect(result.budget).toMatchObject({
      providerCalls: 1,
      reservedTokens: 1000,
      accountedTokens: 1000,
      remainingTokens: 500,
    });
  });

  it("should report a budget denial even during the final scenario", async () => {
    const provider = createProvider();

    provider.analyze
      .mockResolvedValueOnce(createResponse())
      .mockResolvedValueOnce(createResponse())
      .mockRejectedValueOnce(unavailableError);

    const options = createRetryOptions(provider);

    options.limits.maxProviderCalls = 3;

    const result = await runEvaluation(
      createEvaluationDataset(),
      projectDataset,
      options,
    );

    expect(result.executedCases).toBe(3);
    expect(result.remainingCases).toBe(0);

    expect(result.stopReason).toBe("PROVIDER_CALL_LIMIT_REACHED");

    expect(result.metrics.passedCases).toBe(2);

    expect(provider.analyze).toHaveBeenCalledTimes(3);
  });

  it("should continue with the next scenario after retry exhaustion when budget permits", async () => {
    const provider = createProvider();

    provider.analyze
      .mockRejectedValueOnce(unavailableError)
      .mockRejectedValueOnce(unavailableError)
      .mockRejectedValueOnce(unavailableError)
      .mockResolvedValue(createResponse());

    const result = await runEvaluation(
      createEvaluationDataset(),
      projectDataset,
      createRetryOptions(provider),
    );

    expect(result.stopReason).toBe("COMPLETED");
    expect(result.executedCases).toBe(3);
    expect(result.metrics.passedCases).toBe(2);

    expect(provider.analyze).toHaveBeenCalledTimes(5);

    expect(result.scenarios[0]?.assessment.aiAnalysis.status).toBe("FAILED");

    expect(result.scenarios[0]?.providerCalls).toHaveLength(3);

    expect(result.scenarios[0]?.outputValidation.status).toBe("NOT_EXECUTED");

    expect(result.budget).toMatchObject({
      providerCalls: 5,
      measuredCalls: 2,
      reservedCalls: 3,
      measuredTokens: 300,
      reservedTokens: 3000,
      accountedTokens: 3300,
      unresolvedUsage: false,
    });
  });

  it("should stop after a non-reservable failure following HTTP 503", async () => {
    const provider = createProvider();

    provider.analyze
      .mockRejectedValueOnce(unavailableError)
      .mockRejectedValueOnce(
        new AIProviderError("RATE_LIMIT", "Rate limited.", 429),
      );

    const result = await runEvaluation(
      createEvaluationDataset(),
      projectDataset,
      createRetryOptions(provider),
    );

    expect(result.stopReason).toBe("TOKEN_USAGE_UNAVAILABLE");

    expect(result.executedCases).toBe(1);

    expect(provider.analyze).toHaveBeenCalledTimes(2);

    expect(result.budget).toMatchObject({
      providerCalls: 2,
      unmeasuredCalls: 2,
      reservedCalls: 1,
      reservedTokens: 1000,
      unresolvedUsage: true,
    });
  });

  it("should not retry invalid output after operational recovery", async () => {
    const provider = createProvider();

    provider.analyze
      .mockRejectedValueOnce(unavailableError)
      .mockResolvedValueOnce({
        ...createResponse(),
        output: {},
      })
      .mockResolvedValue(createResponse());

    const result = await runEvaluation(
      createEvaluationDataset(),
      projectDataset,
      createRetryOptions(provider),
    );

    expect(result.stopReason).toBe("COMPLETED");
    expect(result.executedCases).toBe(3);
    expect(result.metrics.passedCases).toBe(2);

    expect(provider.analyze).toHaveBeenCalledTimes(4);

    expect(result.scenarios[0]?.providerCalls).toHaveLength(2);

    expect(result.scenarios[0]?.outputValidation).toEqual({
      status: "INVALID",
      violationCodes: ["INVALID_RESPONSE_SCHEMA"],
    });
  });

  it("should not reserve usage for a successful response without token metadata", async () => {
    const provider = createProvider();

    provider.analyze.mockResolvedValue({
      ...createResponse(),
      usage: undefined,
    });

    const result = await runEvaluation(
      createEvaluationDataset(),
      projectDataset,
      createRetryOptions(provider),
    );

    expect(result.stopReason).toBe("TOKEN_USAGE_UNAVAILABLE");

    expect(result.executedCases).toBe(1);

    expect(provider.analyze).toHaveBeenCalledTimes(1);

    expect(result.budget).toMatchObject({
      measuredCalls: 0,
      unmeasuredCalls: 1,
      reservedCalls: 0,
      reservedTokens: 0,
      unresolvedUsage: true,
    });
  });

  it("should preserve measured usage when a successful response is discarded after cancellation", async () => {
    const controller = new AbortController();

    const provider = createProvider();

    provider.analyze.mockImplementation(async () => {
      controller.abort();

      return createResponse();
    });

    const result = await runEvaluation(
      createEvaluationDataset(),
      projectDataset,
      {
        ...createRetryOptions(provider),
        signal: controller.signal,
      },
    );

    expect(result.stopReason).toBe("CANCELLED");
    expect(result.executedCases).toBe(1);

    expect(result.totalTokens).toBe(150);

    expect(result.scenarios[0]?.providerCalls[0]?.status).toBe("COMPLETED");

    expect(result.scenarios[0]?.outputValidation).toEqual({
      status: "NOT_EXECUTED",
      violationCodes: [],
    });

    expect(result.scenarios[0]?.assessment.aiAnalysis.status).toBe("FAILED");

    expect(result.budget).toMatchObject({
      measuredCalls: 1,
      measuredTokens: 150,
      attemptInProgress: false,
    });
  });

  it("should cancel during retry backoff without executing another request", async () => {
    const controller = new AbortController();

    const provider = createProvider();

    let timer: ReturnType<typeof setTimeout> | undefined;

    provider.analyze.mockImplementation(async () => {
      timer = setTimeout(() => controller.abort(), 10);

      throw unavailableError;
    });

    const options = createRetryOptions(provider);

    options.retry!.policy!.initialDelayMs = 1000;
    options.signal = controller.signal;

    try {
      const result = await runEvaluation(
        createEvaluationDataset(),
        projectDataset,
        options,
      );

      expect(result.stopReason).toBe("CANCELLED");

      expect(result.executedCases).toBe(1);

      expect(provider.analyze).toHaveBeenCalledTimes(1);

      expect(result.budget).toMatchObject({
        providerCalls: 1,
        reservedCalls: 1,
        reservedTokens: 1000,
        attemptInProgress: false,
      });
    } finally {
      if (timer !== undefined) {
        clearTimeout(timer);
      }
    }
  });

  it("should preserve budget isolation between evaluation runs", async () => {
    const provider = createProvider();

    provider.analyze
      .mockRejectedValueOnce(unavailableError)
      .mockResolvedValue(createResponse());

    const options = createRetryOptions(provider);

    const first = await runEvaluation(
      createEvaluationDataset(),
      projectDataset,
      options,
    );

    const second = await runEvaluation(
      createEvaluationDataset(),
      projectDataset,
      options,
    );

    expect(first.budget).toMatchObject({
      providerCalls: 4,
      reservedTokens: 1000,
    });

    expect(second.budget).toMatchObject({
      providerCalls: 3,
      reservedTokens: 0,
      measuredTokens: 450,
    });

    expect(provider.analyze).toHaveBeenCalledTimes(7);
  });

  it("should expose the effective retry configuration", async () => {
    const result = await runEvaluation(
      createEvaluationDataset(),
      projectDataset,
      createRetryOptions(),
    );

    expect(result.retryConfiguration).toEqual({
      policy: {
        enabled: true,
        maxAttempts: 3,
        initialDelayMs: 1,
        multiplier: 2,
        maxDelayMs: 10000,
        jitterRatio: 0,
      },
      unknownUsageReservation: 1000,
      allowUnknownUsageReservation: true,
    });
  });

  it("should reject invalid retry configuration before provider execution", async () => {
    const provider = createProvider();

    const options = createRetryOptions(provider);

    options.retry!.policy!.maxAttempts = 0;

    await expect(
      runEvaluation(createEvaluationDataset(), projectDataset, options),
    ).rejects.toThrow(/maxAttempts/);

    expect(provider.analyze).not.toHaveBeenCalled();
  });

  it("should reject invalid token reservations before provider execution", async () => {
    const provider = createProvider();

    const options = createRetryOptions(provider);

    options.retry!.unknownUsageReservation = 0;

    await expect(
      runEvaluation(createEvaluationDataset(), projectDataset, options),
    ).rejects.toThrow(/unknownUsageReservation/);

    expect(provider.analyze).not.toHaveBeenCalled();
  });

  it("should preserve deterministic-only scenarios without consuming budget", async () => {
    const provider = createProvider();

    const result = await runEvaluation(
      createSkippedDataset(),
      projectDataset,
      createRetryOptions(provider),
    );

    expect(result.stopReason).toBe("COMPLETED");
    expect(result.metrics.passedCases).toBe(1);

    expect(provider.analyze).not.toHaveBeenCalled();

    expect(result.budget).toMatchObject({
      providerCalls: 0,
      measuredTokens: 0,
      reservedTokens: 0,
      accountedTokens: 0,
    });
  });

  it("should preserve measured overshoot with retries disabled", async () => {
    const options = createOptions();

    options.limits.maxTotalTokens = 100;

    const result = await runEvaluation(
      createEvaluationDataset(),
      projectDataset,
      options,
    );

    expect(result.stopReason).toBe("TOKEN_LIMIT_REACHED");

    expect(result.budget).toMatchObject({
      measuredTokens: 150,
      accountedTokens: 150,
      remainingTokens: 0,
      budgetExceeded: true,
    });
  });
});
