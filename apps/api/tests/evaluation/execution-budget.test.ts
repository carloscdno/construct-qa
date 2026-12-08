import { describe, expect, it } from "vitest";

import { AIProviderError } from "../../src/ai/errors.js";

import {
  ExecutionBudgetController,
  type ExecutionBudgetConfig,
} from "../../src/evaluation/execution-budget.js";

const defaultConfig: ExecutionBudgetConfig = {
  maxProviderCalls: 10,
  maxTotalTokens: 50000,
  unknownUsageReservation: 10000,
  allowUnknownUsageReservation: true,
};

const unavailableError = new AIProviderError(
  "SERVICE_UNAVAILABLE",
  "Provider unavailable.",
  503,
);

function createBudget(
  overrides: Partial<ExecutionBudgetConfig> = {},
): ExecutionBudgetController {
  return new ExecutionBudgetController({
    ...defaultConfig,
    ...overrides,
  });
}

function completeAttempt(
  budget: ExecutionBudgetController,
  inputTokens = 1000,
  outputTokens = 100,
): void {
  expect(budget.startAttempt()).toEqual({
    authorized: true,
  });

  budget.finishAttempt({
    status: "COMPLETED",
    usage: {
      inputTokens,
      outputTokens,
    },
  });
}

function failAttempt(
  budget: ExecutionBudgetController,
  error: unknown = unavailableError,
): void {
  expect(budget.startAttempt()).toEqual({
    authorized: true,
  });

  budget.finishAttempt({
    status: "FAILED",
    error,
  });
}

describe("Execution budget configuration", () => {
  it("should initialize an empty budget", () => {
    const budget = createBudget();

    expect(budget.getSnapshot()).toEqual({
      providerCalls: 0,
      measuredCalls: 0,
      unmeasuredCalls: 0,
      reservedCalls: 0,
      measuredTokens: 0,
      reservedTokens: 0,
      accountedTokens: 0,
      remainingProviderCalls: 10,
      remainingTokens: 50000,
      unresolvedUsage: false,
      attemptInProgress: false,
      budgetExceeded: false,
    });
  });

  const integerFields = [
    "maxProviderCalls",
    "maxTotalTokens",
    "unknownUsageReservation",
  ] as const;

  for (const field of integerFields) {
    it.each([0, -1, 1.5, NaN, Infinity])(
      `should reject invalid ${field}: %s`,
      (value) => {
        expect(() => createBudget({ [field]: value })).toThrow(field);
      },
    );
  }

  it("should reject invalid reservation configuration", () => {
    expect(() =>
      createBudget({
        allowUnknownUsageReservation: "true" as unknown as boolean,
      }),
    ).toThrow(/allowUnknownUsageReservation/);
  });

  it("should preserve its original configuration", () => {
    const config = { ...defaultConfig };

    const budget = new ExecutionBudgetController(config);

    config.maxProviderCalls = 100;
    config.maxTotalTokens = 100000;

    expect(budget.getSnapshot().remainingProviderCalls).toBe(10);

    expect(budget.getSnapshot().remainingTokens).toBe(50000);
  });
});

describe("Provider attempt authorization", () => {
  it("should authorize the first attempt", () => {
    const budget = createBudget();

    expect(budget.canStartAttempt()).toEqual({
      authorized: true,
    });
  });

  it("should not mutate state when checking authorization", () => {
    const budget = createBudget();

    const before = budget.getSnapshot();

    budget.canStartAttempt();
    budget.canStartAttempt();

    expect(budget.getSnapshot()).toEqual(before);
  });

  it("should count an authorized attempt", () => {
    const budget = createBudget();

    budget.startAttempt();

    expect(budget.getSnapshot()).toMatchObject({
      providerCalls: 1,
      remainingProviderCalls: 9,
      attemptInProgress: true,
    });
  });

  it("should reject overlapping attempts", () => {
    const budget = createBudget();

    budget.startAttempt();

    expect(budget.startAttempt()).toEqual({
      authorized: false,
      reason: "ATTEMPT_IN_PROGRESS",
    });

    expect(budget.getSnapshot().providerCalls).toBe(1);
  });

  it("should allow another attempt after completion", () => {
    const budget = createBudget();

    completeAttempt(budget);

    expect(budget.startAttempt()).toEqual({
      authorized: true,
    });

    expect(budget.getSnapshot().providerCalls).toBe(2);
  });

  it("should reject completion without an active attempt", () => {
    const budget = createBudget();

    expect(() =>
      budget.finishAttempt({
        status: "COMPLETED",
      }),
    ).toThrow(/No provider attempt/);
  });

  it("should reject double completion", () => {
    const budget = createBudget();

    completeAttempt(budget);

    expect(() =>
      budget.finishAttempt({
        status: "COMPLETED",
      }),
    ).toThrow(/No provider attempt/);
  });

  it("should enforce the provider call limit", () => {
    const budget = createBudget({
      maxProviderCalls: 2,
    });

    completeAttempt(budget);
    completeAttempt(budget);

    expect(budget.startAttempt()).toEqual({
      authorized: false,
      reason: "PROVIDER_CALL_LIMIT_REACHED",
    });

    expect(budget.getSnapshot().providerCalls).toBe(2);
  });

  it("should not count denied attempts", () => {
    const budget = createBudget({
      maxProviderCalls: 1,
    });

    completeAttempt(budget);

    const before = budget.getSnapshot();

    budget.startAttempt();
    budget.startAttempt();

    expect(budget.getSnapshot()).toEqual(before);
  });
});

describe("Measured token accounting", () => {
  it("should record measured token usage", () => {
    const budget = createBudget();

    completeAttempt(budget, 1500, 200);

    expect(budget.getSnapshot()).toMatchObject({
      measuredCalls: 1,
      measuredTokens: 1700,
      accountedTokens: 1700,
      reservedTokens: 0,
      remainingTokens: 48300,
      attemptInProgress: false,
    });
  });

  it("should accumulate measured token usage", () => {
    const budget = createBudget();

    completeAttempt(budget, 1000, 100);
    completeAttempt(budget, 2000, 200);

    expect(budget.getSnapshot()).toMatchObject({
      measuredCalls: 2,
      measuredTokens: 3300,
      accountedTokens: 3300,
    });
  });

  it("should accept zero measured tokens", () => {
    const budget = createBudget();

    completeAttempt(budget, 0, 0);

    expect(budget.getSnapshot()).toMatchObject({
      measuredCalls: 1,
      measuredTokens: 0,
      unmeasuredCalls: 0,
      unresolvedUsage: false,
    });
  });

  it("should prefer measured usage over reservations", () => {
    const budget = createBudget();

    budget.startAttempt();

    budget.finishAttempt({
      status: "FAILED",
      error: unavailableError,
      usage: {
        inputTokens: 500,
        outputTokens: 0,
      },
    });

    expect(budget.getSnapshot()).toMatchObject({
      measuredCalls: 1,
      measuredTokens: 500,
      reservedCalls: 0,
      reservedTokens: 0,
      unresolvedUsage: false,
    });
  });

  it.each([-1, 0.5, NaN, Infinity])(
    "should reject invalid input token measurements: %s",
    (inputTokens) => {
      const budget = createBudget();

      budget.startAttempt();

      budget.finishAttempt({
        status: "COMPLETED",
        usage: {
          inputTokens,
          outputTokens: 100,
        },
      });

      expect(budget.getSnapshot()).toMatchObject({
        measuredCalls: 0,
        unmeasuredCalls: 1,
        unresolvedUsage: true,
      });
    },
  );

  it.each([-1, 0.5, NaN, Infinity])(
    "should reject invalid output token measurements: %s",
    (outputTokens) => {
      const budget = createBudget();

      budget.startAttempt();

      budget.finishAttempt({
        status: "COMPLETED",
        usage: {
          inputTokens: 100,
          outputTokens,
        },
      });

      expect(budget.getSnapshot()).toMatchObject({
        measuredCalls: 0,
        unmeasuredCalls: 1,
        unresolvedUsage: true,
      });
    },
  );

  it("should reject an unsafe combined token measurement", () => {
    const budget = createBudget();

    budget.startAttempt();

    budget.finishAttempt({
      status: "COMPLETED",
      usage: {
        inputTokens: Number.MAX_SAFE_INTEGER,
        outputTokens: 1,
      },
    });

    expect(budget.getSnapshot()).toMatchObject({
      measuredCalls: 0,
      unresolvedUsage: true,
    });
  });
});

describe("Unknown token usage reservations", () => {
  it("should reserve tokens for an eligible HTTP 503 failure", () => {
    const budget = createBudget();

    failAttempt(budget);

    expect(budget.getSnapshot()).toMatchObject({
      providerCalls: 1,
      measuredCalls: 0,
      unmeasuredCalls: 1,
      reservedCalls: 1,
      measuredTokens: 0,
      reservedTokens: 10000,
      accountedTokens: 10000,
      remainingTokens: 40000,
      unresolvedUsage: false,
    });
  });

  it("should accumulate reservations across failed attempts", () => {
    const budget = createBudget();

    failAttempt(budget);
    failAttempt(budget);

    expect(budget.getSnapshot()).toMatchObject({
      providerCalls: 2,
      unmeasuredCalls: 2,
      reservedCalls: 2,
      reservedTokens: 20000,
      accountedTokens: 20000,
    });
  });

  it("should preserve reservations after successful recovery", () => {
    const budget = createBudget();

    failAttempt(budget);
    completeAttempt(budget, 1500, 200);

    expect(budget.getSnapshot()).toMatchObject({
      providerCalls: 2,
      measuredCalls: 1,
      unmeasuredCalls: 1,
      reservedCalls: 1,
      measuredTokens: 1700,
      reservedTokens: 10000,
      accountedTokens: 11700,
    });
  });

  it("should preserve the strict policy when reservations are disabled", () => {
    const budget = createBudget({
      allowUnknownUsageReservation: false,
    });

    failAttempt(budget);

    expect(budget.getSnapshot()).toMatchObject({
      reservedCalls: 0,
      reservedTokens: 0,
      unmeasuredCalls: 1,
      unresolvedUsage: true,
    });

    expect(budget.startAttempt()).toEqual({
      authorized: false,
      reason: "TOKEN_USAGE_UNAVAILABLE",
    });
  });

  it.each([
    new AIProviderError("TIMEOUT", "Timeout."),
    new AIProviderError("RATE_LIMIT", "Rate limit.", 429),
    new AIProviderError("AUTHENTICATION_ERROR", "Unauthorized.", 401),
    new AIProviderError("PROVIDER_ERROR", "Provider error.", 503),
    new AIProviderError("SERVICE_UNAVAILABLE", "Unavailable.", 500),
    new AIProviderError("SERVICE_UNAVAILABLE", "Unavailable."),
    new Error("Unknown failure"),
    null,
  ])("should block unresolved usage for an ineligible failure", (error) => {
    const budget = createBudget();

    failAttempt(budget, error);

    expect(budget.getSnapshot()).toMatchObject({
      unmeasuredCalls: 1,
      reservedCalls: 0,
      reservedTokens: 0,
      unresolvedUsage: true,
    });

    expect(budget.startAttempt()).toEqual({
      authorized: false,
      reason: "TOKEN_USAGE_UNAVAILABLE",
    });
  });

  it("should block successful responses without usage metadata", () => {
    const budget = createBudget();

    budget.startAttempt();

    budget.finishAttempt({
      status: "COMPLETED",
    });

    expect(budget.getSnapshot()).toMatchObject({
      unmeasuredCalls: 1,
      reservedCalls: 0,
      unresolvedUsage: true,
    });

    expect(budget.startAttempt()).toEqual({
      authorized: false,
      reason: "TOKEN_USAGE_UNAVAILABLE",
    });
  });

  it("should reserve tokens for HTTP 503 with invalid usage metadata", () => {
    const budget = createBudget();

    budget.startAttempt();

    budget.finishAttempt({
      status: "FAILED",
      error: unavailableError,
      usage: {
        inputTokens: -1,
        outputTokens: 0,
      },
    });

    expect(budget.getSnapshot()).toMatchObject({
      measuredCalls: 0,
      unmeasuredCalls: 1,
      reservedCalls: 1,
      reservedTokens: 10000,
      unresolvedUsage: false,
    });
  });
});

describe("Token budget enforcement", () => {
  it("should reject an attempt with insufficient reservation capacity", () => {
    const budget = createBudget({
      maxTotalTokens: 9999,
    });

    expect(budget.startAttempt()).toEqual({
      authorized: false,
      reason: "INSUFFICIENT_TOKEN_BUDGET",
    });

    expect(budget.getSnapshot().providerCalls).toBe(0);
  });

  it("should authorize an exact reservation boundary", () => {
    const budget = createBudget({
      maxTotalTokens: 10000,
    });

    expect(budget.startAttempt()).toEqual({
      authorized: true,
    });
  });

  it("should block attempts after reservations exhaust the budget", () => {
    const budget = createBudget({
      maxTotalTokens: 20000,
    });

    failAttempt(budget);
    failAttempt(budget);

    expect(budget.startAttempt()).toEqual({
      authorized: false,
      reason: "TOKEN_LIMIT_REACHED",
    });

    expect(budget.getSnapshot()).toMatchObject({
      accountedTokens: 20000,
      remainingTokens: 0,
      budgetExceeded: false,
    });
  });

  it("should block attempts when the remaining budget cannot cover a reservation", () => {
    const budget = createBudget({
      maxTotalTokens: 15000,
    });

    failAttempt(budget);

    expect(budget.startAttempt()).toEqual({
      authorized: false,
      reason: "INSUFFICIENT_TOKEN_BUDGET",
    });

    expect(budget.getSnapshot().remainingTokens).toBe(5000);
  });

  it("should consider measured and reserved tokens together", () => {
    const budget = createBudget({
      maxTotalTokens: 20000,
    });

    failAttempt(budget);
    completeAttempt(budget, 1000, 100);

    expect(budget.startAttempt()).toEqual({
      authorized: false,
      reason: "INSUFFICIENT_TOKEN_BUDGET",
    });

    expect(budget.getSnapshot()).toMatchObject({
      measuredTokens: 1100,
      reservedTokens: 10000,
      accountedTokens: 11100,
      remainingTokens: 8900,
    });
  });

  it("should preserve the original soft limit when reservations are disabled", () => {
    const budget = createBudget({
      maxTotalTokens: 1000,
      allowUnknownUsageReservation: false,
    });

    completeAttempt(budget, 800, 200);

    expect(budget.startAttempt()).toEqual({
      authorized: false,
      reason: "TOKEN_LIMIT_REACHED",
    });

    expect(budget.getSnapshot().budgetExceeded).toBe(false);
  });

  it("should expose measured budget overshoot", () => {
    const budget = createBudget({
      maxTotalTokens: 10000,
    });

    completeAttempt(budget, 10000, 500);

    expect(budget.getSnapshot()).toMatchObject({
      measuredTokens: 10500,
      accountedTokens: 10500,
      remainingTokens: 0,
      budgetExceeded: true,
    });

    expect(budget.startAttempt()).toEqual({
      authorized: false,
      reason: "TOKEN_LIMIT_REACHED",
    });
  });
});

describe("Budget accounting invariants", () => {
  it("should maintain consistent token and request accounting", () => {
    const budget = createBudget();

    completeAttempt(budget, 1000, 100);
    failAttempt(budget);
    failAttempt(budget);
    completeAttempt(budget, 2000, 200);

    const snapshot = budget.getSnapshot();

    expect(snapshot.providerCalls).toBe(
      snapshot.measuredCalls + snapshot.unmeasuredCalls,
    );

    expect(snapshot.accountedTokens).toBe(
      snapshot.measuredTokens + snapshot.reservedTokens,
    );

    expect(snapshot.reservedCalls).toBeLessThanOrEqual(
      snapshot.unmeasuredCalls,
    );

    expect(snapshot).toMatchObject({
      providerCalls: 4,
      measuredCalls: 2,
      unmeasuredCalls: 2,
      reservedCalls: 2,
      measuredTokens: 3300,
      reservedTokens: 20000,
      accountedTokens: 23300,
      remainingTokens: 26700,
      remainingProviderCalls: 6,
      attemptInProgress: false,
    });
  });

  it("should return independent budget snapshots", () => {
    const budget = createBudget();

    const snapshot = budget.getSnapshot();

    snapshot.measuredTokens = 99999;
    snapshot.providerCalls = 999;

    expect(budget.getSnapshot()).toMatchObject({
      measuredTokens: 0,
      providerCalls: 0,
    });
  });
});
