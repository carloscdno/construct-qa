import { describe, expect, it, vi } from "vitest";

import { AIProviderError } from "../../src/ai/errors.js";

import type {
  AIProvider,
  AIProviderRequest,
  AIProviderResult,
} from "../../src/ai/types.js";

import {
  ExecutionBudgetController,
  type ExecutionBudgetConfig,
} from "../../src/evaluation/execution-budget.js";

import { InstrumentedAIProvider } from "../../src/evaluation/instrumented-provider.js";

import {
  ExecutionBudgetError,
  RetryingAIProvider,
  type RetryingProviderOptions,
} from "../../src/evaluation/retrying-provider.js";

import { waitForRetry } from "../../src/evaluation/retry-backoff.js";

const request: AIProviderRequest = {
  context: {
    projectId: "PRJ-001",
    title: "Damaged bedroom door",
    description: "The bedroom door in Unit 301 has scratches.",
    discipline: "ARCHITECTURAL",
    locationId: "LOC-001",
    historicalIssues: [],
  },
};

const successfulResult: AIProviderResult = {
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
    inputTokens: 1700,
    outputTokens: 100,
  },
};

const unavailableError = new AIProviderError(
  "SERVICE_UNAVAILABLE",
  "Provider unavailable.",
  503,
);

function setup(
  provider: AIProvider,
  budgetOverrides: Partial<ExecutionBudgetConfig> = {},
  options: Omit<RetryingProviderOptions, "budget"> = {},
) {
  const budget = new ExecutionBudgetController({
    maxProviderCalls: 10,
    maxTotalTokens: 65000,
    unknownUsageReservation: 12288,
    allowUnknownUsageReservation: true,
    ...budgetOverrides,
  });

  const instrumented = new InstrumentedAIProvider(provider);

  const wait = vi.fn<typeof waitForRetry>().mockResolvedValue(undefined);

  const retrying = new RetryingAIProvider(instrumented, {
    budget,
    policy: {
      enabled: true,
    },
    random: () => 0.5,
    wait,
    ...options,
  });

  return {
    budget,
    instrumented,
    retrying,
    wait,
  };
}

describe("Retrying provider successful execution", () => {
  it("should return a successful first response", async () => {
    const analyze = vi
      .fn<AIProvider["analyze"]>()
      .mockResolvedValue(successfulResult);

    const { retrying, budget, instrumented, wait } = setup({ analyze });

    await expect(retrying.analyze(request)).resolves.toEqual(successfulResult);

    expect(analyze).toHaveBeenCalledTimes(1);
    expect(analyze).toHaveBeenCalledWith(request);
    expect(wait).not.toHaveBeenCalled();

    expect(budget.getSnapshot()).toMatchObject({
      providerCalls: 1,
      measuredCalls: 1,
      measuredTokens: 1800,
      reservedTokens: 0,
      attemptInProgress: false,
    });

    expect(instrumented.getCalls()).toHaveLength(1);
  });

  it("should recover after one HTTP 503 failure", async () => {
    const analyze = vi
      .fn<AIProvider["analyze"]>()
      .mockRejectedValueOnce(unavailableError)
      .mockResolvedValueOnce(successfulResult);

    const { retrying, budget, instrumented, wait } = setup({ analyze });

    await expect(retrying.analyze(request)).resolves.toEqual(successfulResult);

    expect(analyze).toHaveBeenCalledTimes(2);
    expect(wait).toHaveBeenCalledTimes(1);
    expect(wait).toHaveBeenCalledWith(2000, undefined);

    expect(budget.getSnapshot()).toMatchObject({
      providerCalls: 2,
      measuredCalls: 1,
      unmeasuredCalls: 1,
      reservedCalls: 1,
      measuredTokens: 1800,
      reservedTokens: 12288,
      accountedTokens: 14088,
      unresolvedUsage: false,
      attemptInProgress: false,
    });

    expect(instrumented.getCalls().map((call) => call.status)).toEqual([
      "FAILED",
      "COMPLETED",
    ]);

    expect(instrumented.getCalls()[0]?.error).toMatchObject({
      code: "SERVICE_UNAVAILABLE",
      httpStatus: 503,
    });
  });

  it("should recover on the final permitted attempt", async () => {
    const analyze = vi
      .fn<AIProvider["analyze"]>()
      .mockRejectedValueOnce(unavailableError)
      .mockRejectedValueOnce(unavailableError)
      .mockResolvedValueOnce(successfulResult);

    const { retrying, budget, instrumented, wait } = setup({ analyze });

    await expect(retrying.analyze(request)).resolves.toEqual(successfulResult);

    expect(analyze).toHaveBeenCalledTimes(3);
    expect(wait).toHaveBeenCalledTimes(2);

    expect(wait).toHaveBeenNthCalledWith(1, 2000, undefined);

    expect(wait).toHaveBeenNthCalledWith(2, 4000, undefined);

    expect(budget.getSnapshot()).toMatchObject({
      providerCalls: 3,
      measuredCalls: 1,
      unmeasuredCalls: 2,
      reservedCalls: 2,
      measuredTokens: 1800,
      reservedTokens: 24576,
      accountedTokens: 26376,
    });

    expect(instrumented.getCalls().map((call) => call.status)).toEqual([
      "FAILED",
      "FAILED",
      "COMPLETED",
    ]);
  });

  it("should reset the attempt limit for each analysis", async () => {
    const analyze = vi
      .fn<AIProvider["analyze"]>()
      .mockRejectedValueOnce(unavailableError)
      .mockResolvedValueOnce(successfulResult)
      .mockRejectedValueOnce(unavailableError)
      .mockResolvedValueOnce(successfulResult);

    const { retrying, budget, wait } = setup({ analyze });

    await retrying.analyze(request);
    await retrying.analyze(request);

    expect(analyze).toHaveBeenCalledTimes(4);

    expect(wait).toHaveBeenNthCalledWith(1, 2000, undefined);

    expect(wait).toHaveBeenNthCalledWith(2, 2000, undefined);

    expect(budget.getSnapshot()).toMatchObject({
      providerCalls: 4,
      measuredCalls: 2,
      reservedCalls: 2,
      accountedTokens: 28176,
    });
  });
});

describe("Retry policy enforcement", () => {
  it("should propagate the last error after retry exhaustion", async () => {
    const finalError = new AIProviderError(
      "SERVICE_UNAVAILABLE",
      "Final failure.",
      503,
    );

    const analyze = vi
      .fn<AIProvider["analyze"]>()
      .mockRejectedValueOnce(unavailableError)
      .mockRejectedValueOnce(unavailableError)
      .mockRejectedValueOnce(finalError);

    const { retrying, budget, instrumented, wait } = setup({ analyze });

    await expect(retrying.analyze(request)).rejects.toBe(finalError);

    expect(analyze).toHaveBeenCalledTimes(3);
    expect(wait).toHaveBeenCalledTimes(2);

    expect(budget.getSnapshot()).toMatchObject({
      providerCalls: 3,
      reservedCalls: 3,
      reservedTokens: 36864,
      attemptInProgress: false,
    });

    expect(instrumented.getCalls()).toHaveLength(3);
  });

  it("should disable retries by default", async () => {
    const analyze = vi
      .fn<AIProvider["analyze"]>()
      .mockRejectedValue(unavailableError);

    const { retrying, wait } = setup(
      { analyze },
      {
        allowUnknownUsageReservation: false,
      },
      {
        policy: {},
      },
    );

    await expect(retrying.analyze(request)).rejects.toBe(unavailableError);

    expect(analyze).toHaveBeenCalledTimes(1);
    expect(wait).not.toHaveBeenCalled();
  });

  it("should respect a single-attempt policy", async () => {
    const analyze = vi
      .fn<AIProvider["analyze"]>()
      .mockRejectedValue(unavailableError);

    const { retrying, wait } = setup(
      { analyze },
      {},
      {
        policy: {
          enabled: true,
          maxAttempts: 1,
        },
      },
    );

    await expect(retrying.analyze(request)).rejects.toBe(unavailableError);

    expect(analyze).toHaveBeenCalledTimes(1);
    expect(wait).not.toHaveBeenCalled();
  });

  it.each([
    new AIProviderError("AUTHENTICATION_ERROR", "Unauthorized.", 401),
    new AIProviderError("AUTHENTICATION_ERROR", "Forbidden.", 403),
    new AIProviderError("RATE_LIMIT", "Rate limited.", 429),
    new AIProviderError("TIMEOUT", "Timed out."),
    new AIProviderError("CONNECTION_ERROR", "Connection failed."),
    new AIProviderError("PROVIDER_ERROR", "Provider failed.", 500),
    new AIProviderError("INVALID_JSON", "Invalid JSON."),
    new AIProviderError("INCOMPLETE_RESPONSE", "Incomplete response."),
    new AIProviderError("REFUSED_RESPONSE", "Refused response."),
    new AIProviderError("EMPTY_RESPONSE", "Empty response."),
    new AIProviderError("CANCELLED", "Cancelled."),
    new Error("Unexpected failure"),
  ])("should not retry non-eligible provider errors", async (error) => {
    const analyze = vi.fn<AIProvider["analyze"]>().mockRejectedValue(error);

    const { retrying, budget, wait } = setup({ analyze });

    await expect(retrying.analyze(request)).rejects.toBe(error);

    expect(analyze).toHaveBeenCalledTimes(1);
    expect(wait).not.toHaveBeenCalled();

    expect(budget.getSnapshot()).toMatchObject({
      providerCalls: 1,
      reservedCalls: 0,
      unresolvedUsage: true,
      attemptInProgress: false,
    });
  });

  it("should stop when a retry produces a non-eligible error", async () => {
    const rateLimitError = new AIProviderError(
      "RATE_LIMIT",
      "Rate limited.",
      429,
    );

    const analyze = vi
      .fn<AIProvider["analyze"]>()
      .mockRejectedValueOnce(unavailableError)
      .mockRejectedValueOnce(rateLimitError);

    const { retrying, budget, wait } = setup({ analyze });

    await expect(retrying.analyze(request)).rejects.toBe(rateLimitError);

    expect(analyze).toHaveBeenCalledTimes(2);
    expect(wait).toHaveBeenCalledTimes(1);

    expect(budget.getSnapshot()).toMatchObject({
      reservedCalls: 1,
      unmeasuredCalls: 2,
      unresolvedUsage: true,
    });
  });

  it("should return malformed output without retrying", async () => {
    const malformedResult = {
      ...successfulResult,
      output: {},
    };

    const analyze = vi
      .fn<AIProvider["analyze"]>()
      .mockResolvedValue(malformedResult);

    const { retrying, wait } = setup({ analyze });

    await expect(retrying.analyze(request)).resolves.toEqual(malformedResult);

    expect(analyze).toHaveBeenCalledTimes(1);
    expect(wait).not.toHaveBeenCalled();
  });
});

describe("Execution budget enforcement", () => {
  it("should deny the initial attempt when the budget is insufficient", async () => {
    const analyze = vi.fn<AIProvider["analyze"]>();

    const { retrying, budget, instrumented, wait } = setup(
      { analyze },
      {
        maxTotalTokens: 10000,
      },
    );

    await expect(retrying.analyze(request)).rejects.toMatchObject({
      name: "ExecutionBudgetError",
      reason: "INSUFFICIENT_TOKEN_BUDGET",
    });

    expect(analyze).not.toHaveBeenCalled();
    expect(wait).not.toHaveBeenCalled();
    expect(instrumented.getCalls()).toHaveLength(0);
    expect(budget.getSnapshot().providerCalls).toBe(0);
  });

  it("should deny a retry after the request limit is reached", async () => {
    const analyze = vi
      .fn<AIProvider["analyze"]>()
      .mockRejectedValue(unavailableError);

    const { retrying, budget, instrumented, wait } = setup(
      { analyze },
      {
        maxProviderCalls: 1,
      },
    );

    await expect(retrying.analyze(request)).rejects.toMatchObject({
      name: "ExecutionBudgetError",
      reason: "PROVIDER_CALL_LIMIT_REACHED",
    });

    expect(analyze).toHaveBeenCalledTimes(1);
    expect(wait).not.toHaveBeenCalled();
    expect(instrumented.getCalls()).toHaveLength(1);
    expect(budget.getSnapshot().providerCalls).toBe(1);
  });

  it("should deny a retry after the token budget is exhausted", async () => {
    const analyze = vi
      .fn<AIProvider["analyze"]>()
      .mockRejectedValue(unavailableError);

    const { retrying, budget, wait } = setup(
      { analyze },
      {
        maxTotalTokens: 12288,
      },
    );

    await expect(retrying.analyze(request)).rejects.toMatchObject({
      name: "ExecutionBudgetError",
      reason: "TOKEN_LIMIT_REACHED",
    });

    expect(analyze).toHaveBeenCalledTimes(1);
    expect(wait).not.toHaveBeenCalled();

    expect(budget.getSnapshot()).toMatchObject({
      accountedTokens: 12288,
      remainingTokens: 0,
      budgetExceeded: false,
    });
  });

  it("should deny a retry without sufficient reservation capacity", async () => {
    const analyze = vi
      .fn<AIProvider["analyze"]>()
      .mockRejectedValue(unavailableError);

    const { retrying, budget, wait } = setup(
      { analyze },
      {
        maxTotalTokens: 20000,
      },
    );

    await expect(retrying.analyze(request)).rejects.toMatchObject({
      reason: "INSUFFICIENT_TOKEN_BUDGET",
    });

    expect(analyze).toHaveBeenCalledTimes(1);
    expect(wait).not.toHaveBeenCalled();
    expect(budget.getSnapshot().remainingTokens).toBe(7712);
  });

  it("should deny a retry when unknown usage cannot be reserved", async () => {
    const analyze = vi
      .fn<AIProvider["analyze"]>()
      .mockRejectedValue(unavailableError);

    const { retrying, budget, wait } = setup(
      { analyze },
      {
        allowUnknownUsageReservation: false,
      },
    );

    await expect(retrying.analyze(request)).rejects.toMatchObject({
      reason: "TOKEN_USAGE_UNAVAILABLE",
    });

    expect(analyze).toHaveBeenCalledTimes(1);
    expect(wait).not.toHaveBeenCalled();

    expect(budget.getSnapshot()).toMatchObject({
      reservedTokens: 0,
      unresolvedUsage: true,
    });
  });

  it("should block future calls after a successful response without usage", async () => {
    const analyze = vi.fn<AIProvider["analyze"]>().mockResolvedValue({
      ...successfulResult,
      usage: undefined,
    });

    const { retrying, budget, wait } = setup({ analyze });

    await expect(retrying.analyze(request)).resolves.toMatchObject({
      model: "test-model",
    });

    await expect(retrying.analyze(request)).rejects.toMatchObject({
      reason: "TOKEN_USAGE_UNAVAILABLE",
    });

    expect(analyze).toHaveBeenCalledTimes(1);
    expect(wait).not.toHaveBeenCalled();
    expect(budget.getSnapshot().unresolvedUsage).toBe(true);
  });

  it("should preserve measured overshoot and block future calls", async () => {
    const analyze = vi.fn<AIProvider["analyze"]>().mockResolvedValue({
      ...successfulResult,
      usage: {
        inputTokens: 12000,
        outputTokens: 1000,
      },
    });

    const { retrying, budget } = setup(
      { analyze },
      {
        maxTotalTokens: 12288,
      },
    );

    await retrying.analyze(request);

    expect(budget.getSnapshot()).toMatchObject({
      measuredTokens: 13000,
      budgetExceeded: true,
    });

    await expect(retrying.analyze(request)).rejects.toMatchObject({
      reason: "TOKEN_LIMIT_REACHED",
    });

    expect(analyze).toHaveBeenCalledTimes(1);
  });

  it("should recheck authorization after backoff", async () => {
    const analyze = vi
      .fn<AIProvider["analyze"]>()
      .mockRejectedValue(unavailableError);

    const budget = new ExecutionBudgetController({
      maxProviderCalls: 2,
      maxTotalTokens: 65000,
      unknownUsageReservation: 12288,
      allowUnknownUsageReservation: true,
    });

    const wait = vi.fn<typeof waitForRetry>().mockImplementation(async () => {
      expect(budget.startAttempt()).toEqual({
        authorized: true,
      });

      budget.finishAttempt({
        status: "COMPLETED",
        usage: {
          inputTokens: 100,
          outputTokens: 100,
        },
      });
    });

    const retrying = new RetryingAIProvider(
      { analyze },
      {
        budget,
        policy: {
          enabled: true,
        },
        random: () => 0.5,
        wait,
      },
    );

    await expect(retrying.analyze(request)).rejects.toBeInstanceOf(
      ExecutionBudgetError,
    );

    expect(analyze).toHaveBeenCalledTimes(1);
    expect(wait).toHaveBeenCalledTimes(1);
    expect(budget.getSnapshot().providerCalls).toBe(2);
  });
});

describe("Retry cancellation", () => {
  it("should not authorize an already cancelled request", async () => {
    const controller = new AbortController();

    controller.abort();

    const analyze = vi.fn<AIProvider["analyze"]>();

    const { retrying, budget, instrumented, wait } = setup({ analyze });

    await expect(
      retrying.analyze({
        ...request,
        signal: controller.signal,
      }),
    ).rejects.toMatchObject({
      code: "CANCELLED",
    });

    expect(analyze).not.toHaveBeenCalled();
    expect(wait).not.toHaveBeenCalled();
    expect(instrumented.getCalls()).toHaveLength(0);
    expect(budget.getSnapshot().providerCalls).toBe(0);
  });

  it("should preserve failed attempt accounting after cancellation", async () => {
    const controller = new AbortController();

    const analyze = vi
      .fn<AIProvider["analyze"]>()
      .mockImplementation(async () => {
        controller.abort();

        throw unavailableError;
      });

    const { retrying, budget, wait } = setup({ analyze });

    await expect(
      retrying.analyze({
        ...request,
        signal: controller.signal,
      }),
    ).rejects.toMatchObject({
      code: "CANCELLED",
    });

    expect(analyze).toHaveBeenCalledTimes(1);
    expect(wait).not.toHaveBeenCalled();

    expect(budget.getSnapshot()).toMatchObject({
      providerCalls: 1,
      reservedCalls: 1,
      reservedTokens: 12288,
      attemptInProgress: false,
    });
  });

  it("should cancel a pending retry during real backoff", async () => {
    const controller = new AbortController();

    const analyze = vi
      .fn<AIProvider["analyze"]>()
      .mockRejectedValue(unavailableError);

    const wait = vi
      .fn<typeof waitForRetry>()
      .mockImplementation((delay, signal) => {
        const pending = waitForRetry(delay, signal);

        controller.abort();

        return pending;
      });

    const { retrying, budget, instrumented } = setup({ analyze }, {}, { wait });

    await expect(
      retrying.analyze({
        ...request,
        signal: controller.signal,
      }),
    ).rejects.toMatchObject({
      code: "CANCELLED",
    });

    expect(analyze).toHaveBeenCalledTimes(1);
    expect(wait).toHaveBeenCalledTimes(1);
    expect(instrumented.getCalls()).toHaveLength(1);

    expect(budget.getSnapshot()).toMatchObject({
      providerCalls: 1,
      reservedCalls: 1,
      attemptInProgress: false,
    });
  });

  it("should recheck cancellation after backoff completes", async () => {
    const controller = new AbortController();

    const analyze = vi
      .fn<AIProvider["analyze"]>()
      .mockRejectedValue(unavailableError);

    const wait = vi.fn<typeof waitForRetry>().mockImplementation(async () => {
      controller.abort();
    });

    const { retrying, budget } = setup({ analyze }, {}, { wait });

    await expect(
      retrying.analyze({
        ...request,
        signal: controller.signal,
      }),
    ).rejects.toMatchObject({
      code: "CANCELLED",
    });

    expect(analyze).toHaveBeenCalledTimes(1);
    expect(budget.getSnapshot().providerCalls).toBe(1);
  });

  it("should preserve measured usage when cancellation occurs before returning", async () => {
    const controller = new AbortController();

    const analyze = vi
      .fn<AIProvider["analyze"]>()
      .mockImplementation(async () => {
        controller.abort();

        return successfulResult;
      });

    const { retrying, budget, instrumented } = setup({ analyze });

    await expect(
      retrying.analyze({
        ...request,
        signal: controller.signal,
      }),
    ).rejects.toMatchObject({
      code: "CANCELLED",
    });

    expect(budget.getSnapshot()).toMatchObject({
      providerCalls: 1,
      measuredCalls: 1,
      measuredTokens: 1800,
      attemptInProgress: false,
    });

    expect(instrumented.getCalls()[0]?.status).toBe("COMPLETED");
  });
});

describe("Retrying provider configuration", () => {
  it("should reject invalid retry configuration", () => {
    expect(() =>
      setup(
        {
          analyze: vi.fn<AIProvider["analyze"]>(),
        },
        {},
        {
          policy: {
            maxAttempts: 0,
          },
        },
      ),
    ).toThrow(/maxAttempts/);
  });

  it("should support default random and wait dependencies", async () => {
    const analyze = vi
      .fn<AIProvider["analyze"]>()
      .mockRejectedValueOnce(unavailableError)
      .mockResolvedValueOnce(successfulResult);

    const budget = new ExecutionBudgetController({
      maxProviderCalls: 3,
      maxTotalTokens: 65000,
      unknownUsageReservation: 12288,
      allowUnknownUsageReservation: true,
    });

    const retrying = new RetryingAIProvider(
      { analyze },
      {
        budget,
        policy: {
          enabled: true,
          initialDelayMs: 1,
          jitterRatio: 0,
        },
      },
    );

    await expect(retrying.analyze(request)).resolves.toEqual(successfulResult);

    expect(analyze).toHaveBeenCalledTimes(2);
  });

  it("should preserve accounting if the backoff fails unexpectedly", async () => {
    const waitError = new Error("Backoff failure.");

    const analyze = vi
      .fn<AIProvider["analyze"]>()
      .mockRejectedValue(unavailableError);

    const wait = vi.fn<typeof waitForRetry>().mockRejectedValue(waitError);

    const { retrying, budget, instrumented } = setup({ analyze }, {}, { wait });

    await expect(retrying.analyze(request)).rejects.toBe(waitError);

    expect(analyze).toHaveBeenCalledTimes(1);
    expect(instrumented.getCalls()).toHaveLength(1);

    expect(budget.getSnapshot()).toMatchObject({
      providerCalls: 1,
      reservedCalls: 1,
      attemptInProgress: false,
    });
  });
});
