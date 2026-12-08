import { describe, expect, it } from "vitest";

import {
  AIProviderError,
  type AIProviderErrorCode,
} from "../../src/ai/errors.js";

import {
  createRetryPolicy,
  DEFAULT_RETRY_POLICY,
  isRetryableError,
  shouldRetry,
  type RetryPolicy,
} from "../../src/evaluation/retry-policy.js";

const unavailableError = new AIProviderError(
  "SERVICE_UNAVAILABLE",
  "Provider unavailable.",
  503,
);

describe("Retry policy configuration", () => {
  it("should disable retries by default", () => {
    expect(createRetryPolicy().enabled).toBe(false);
  });

  it("should expose the expected default configuration", () => {
    expect(DEFAULT_RETRY_POLICY).toEqual({
      enabled: false,
      maxAttempts: 3,
      initialDelayMs: 2000,
      multiplier: 2,
      maxDelayMs: 10000,
      jitterRatio: 0.25,
    });
  });

  it("should support configuration overrides", () => {
    const policy = createRetryPolicy({
      enabled: true,
      maxAttempts: 2,
      initialDelayMs: 1000,
    });

    expect(policy.enabled).toBe(true);
    expect(policy.maxAttempts).toBe(2);
    expect(policy.initialDelayMs).toBe(1000);
    expect(policy.multiplier).toBe(2);
  });

  it("should preserve the default configuration", () => {
    createRetryPolicy({
      enabled: true,
      maxAttempts: 5,
    });

    expect(DEFAULT_RETRY_POLICY.enabled).toBe(false);
    expect(DEFAULT_RETRY_POLICY.maxAttempts).toBe(3);
  });

  it("should freeze the default configuration", () => {
    expect(Object.isFrozen(DEFAULT_RETRY_POLICY)).toBe(true);
  });

  it("should freeze generated configurations", () => {
    expect(Object.isFrozen(createRetryPolicy())).toBe(true);
  });

  it("should reject non-boolean enabled values", () => {
    expect(() =>
      createRetryPolicy({
        enabled: "true" as unknown as boolean,
      }),
    ).toThrow(/enabled/);
  });

  it.each([0, -1, 1.5, 6, NaN, Infinity])(
    "should reject invalid maxAttempts: %s",
    (maxAttempts) => {
      expect(() => createRetryPolicy({ maxAttempts })).toThrow(/maxAttempts/);
    },
  );

  it.each([0, -1, 1.5, 60001, NaN, Infinity])(
    "should reject invalid initialDelayMs: %s",
    (initialDelayMs) => {
      expect(() => createRetryPolicy({ initialDelayMs })).toThrow(
        /initialDelayMs/,
      );
    },
  );

  it.each([0, -1, 0.5, 5.1, NaN, Infinity])(
    "should reject invalid multiplier: %s",
    (multiplier) => {
      expect(() => createRetryPolicy({ multiplier })).toThrow(/multiplier/);
    },
  );

  it.each([0, -1, 1999, 2000.5, 60001, NaN, Infinity])(
    "should reject invalid maxDelayMs: %s",
    (maxDelayMs) => {
      expect(() => createRetryPolicy({ maxDelayMs })).toThrow(/maxDelayMs/);
    },
  );

  it.each([-0.1, 1.1, NaN, Infinity])(
    "should reject invalid jitterRatio: %s",
    (jitterRatio) => {
      expect(() => createRetryPolicy({ jitterRatio })).toThrow(/jitterRatio/);
    },
  );

  it("should accept minimum configuration boundaries", () => {
    expect(() =>
      createRetryPolicy({
        maxAttempts: 1,
        initialDelayMs: 1,
        multiplier: 1,
        maxDelayMs: 1,
        jitterRatio: 0,
      }),
    ).not.toThrow();
  });

  it("should accept maximum configuration boundaries", () => {
    expect(() =>
      createRetryPolicy({
        maxAttempts: 5,
        initialDelayMs: 60000,
        multiplier: 5,
        maxDelayMs: 60000,
        jitterRatio: 1,
      }),
    ).not.toThrow();
  });
});

describe("Retryable provider errors", () => {
  it("should allow normalized HTTP 503 errors", () => {
    expect(isRetryableError(unavailableError)).toBe(true);
  });

  const nonRetryableErrors: AIProviderErrorCode[] = [
    "AUTHENTICATION_ERROR",
    "RATE_LIMIT",
    "TIMEOUT",
    "CANCELLED",
    "CONNECTION_ERROR",
    "PROVIDER_ERROR",
    "INCOMPLETE_RESPONSE",
    "REFUSED_RESPONSE",
    "EMPTY_RESPONSE",
    "INVALID_JSON",
  ];

  it.each(nonRetryableErrors)("should reject error code %s", (code) => {
    expect(
      isRetryableError(new AIProviderError(code, "Provider failure.")),
    ).toBe(false);
  });

  it.each([400, 401, 403, 429, 500, 502, 504, undefined])(
    "should reject SERVICE_UNAVAILABLE with status %s",
    (status) => {
      expect(
        isRetryableError(
          new AIProviderError(
            "SERVICE_UNAVAILABLE",
            "Provider unavailable.",
            status,
          ),
        ),
      ).toBe(false);
    },
  );

  it("should reject HTTP 503 with an incorrect normalized code", () => {
    expect(
      isRetryableError(
        new AIProviderError("PROVIDER_ERROR", "Provider failure.", 503),
      ),
    ).toBe(false);
  });

  it("should reject unnormalized HTTP errors", () => {
    expect(
      isRetryableError({
        code: "SERVICE_UNAVAILABLE",
        httpStatus: 503,
      }),
    ).toBe(false);
  });

  it.each([null, undefined, "503", new Error("Failure")])(
    "should reject unknown error values",
    (error) => {
      expect(isRetryableError(error)).toBe(false);
    },
  );
});

describe("Retry eligibility", () => {
  const policy = createRetryPolicy({
    enabled: true,
  });

  it("should allow retry after the first failed attempt", () => {
    expect(shouldRetry(unavailableError, 1, policy)).toBe(true);
  });

  it("should allow retry after the second failed attempt", () => {
    expect(shouldRetry(unavailableError, 2, policy)).toBe(true);
  });

  it("should reject retry after the third failed attempt", () => {
    expect(shouldRetry(unavailableError, 3, policy)).toBe(false);
  });

  it("should reject retry beyond the attempt limit", () => {
    expect(shouldRetry(unavailableError, 4, policy)).toBe(false);
  });

  it("should reject retry when the policy is disabled", () => {
    expect(shouldRetry(unavailableError, 1, DEFAULT_RETRY_POLICY)).toBe(false);
  });

  it("should reject retry for a non-retryable error", () => {
    expect(
      shouldRetry(new AIProviderError("TIMEOUT", "Timed out."), 1, policy),
    ).toBe(false);
  });

  it("should reject retry after cancellation", () => {
    const controller = new AbortController();

    controller.abort();

    expect(shouldRetry(unavailableError, 1, policy, controller.signal)).toBe(
      false,
    );
  });

  it("should allow retry with an active signal", () => {
    const controller = new AbortController();

    expect(shouldRetry(unavailableError, 1, policy, controller.signal)).toBe(
      true,
    );
  });

  it("should reject retry when maxAttempts is one", () => {
    expect(
      shouldRetry(
        unavailableError,
        1,
        createRetryPolicy({
          enabled: true,
          maxAttempts: 1,
        }),
      ),
    ).toBe(false);
  });

  it.each([0, -1, 1.5, NaN, Infinity])(
    "should reject invalid completedAttempts: %s",
    (attempts) => {
      expect(() => shouldRetry(unavailableError, attempts, policy)).toThrow(
        /completedAttempts/,
      );
    },
  );

  it("should reject invalid policy configurations", () => {
    const invalidPolicy: RetryPolicy = {
      ...policy,
      maxAttempts: 0,
    };

    expect(() => shouldRetry(unavailableError, 1, invalidPolicy)).toThrow(
      /maxAttempts/,
    );
  });
});
