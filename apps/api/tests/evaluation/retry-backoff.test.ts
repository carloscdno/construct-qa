import { describe, expect, it } from "vitest";

import {
  calculateRetryDelay,
  waitForRetry,
} from "../../src/evaluation/retry-backoff.js";

import {
  createRetryPolicy,
  type RetryPolicy,
} from "../../src/evaluation/retry-policy.js";

describe("Retry delay calculation", () => {
  const policy = createRetryPolicy({
    enabled: true,
  });

  it("should calculate the nominal first retry delay", () => {
    expect(calculateRetryDelay(1, policy, () => 0.5)).toBe(2000);
  });

  it("should calculate the nominal second retry delay", () => {
    expect(calculateRetryDelay(2, policy, () => 0.5)).toBe(4000);
  });

  it("should calculate the minimum first retry delay", () => {
    expect(calculateRetryDelay(1, policy, () => 0)).toBe(1500);
  });

  it("should calculate the maximum first retry delay", () => {
    expect(calculateRetryDelay(1, policy, () => 1)).toBe(2500);
  });

  it("should calculate the minimum second retry delay", () => {
    expect(calculateRetryDelay(2, policy, () => 0)).toBe(3000);
  });

  it("should calculate the maximum second retry delay", () => {
    expect(calculateRetryDelay(2, policy, () => 1)).toBe(5000);
  });

  it("should cap the exponential delay", () => {
    const cappedPolicy = createRetryPolicy({
      initialDelayMs: 4000,
      maxDelayMs: 5000,
      jitterRatio: 0,
    });

    expect(calculateRetryDelay(2, cappedPolicy, () => 0.5)).toBe(5000);
  });

  it("should cap the final jittered delay", () => {
    const cappedPolicy = createRetryPolicy({
      initialDelayMs: 4000,
      maxDelayMs: 5000,
      jitterRatio: 0.25,
    });

    expect(calculateRetryDelay(2, cappedPolicy, () => 1)).toBe(5000);
  });

  it("should apply jitter to the capped exponential delay", () => {
    const cappedPolicy = createRetryPolicy({
      initialDelayMs: 4000,
      maxDelayMs: 5000,
      jitterRatio: 0.25,
    });

    expect(calculateRetryDelay(2, cappedPolicy, () => 0)).toBe(3750);
  });

  it("should support a constant delay", () => {
    const constantPolicy = createRetryPolicy({
      multiplier: 1,
      jitterRatio: 0,
    });

    expect(calculateRetryDelay(1, constantPolicy, () => 0.5)).toBe(2000);

    expect(calculateRetryDelay(2, constantPolicy, () => 0.5)).toBe(2000);
  });

  it("should support disabled jitter", () => {
    const noJitterPolicy = createRetryPolicy({
      jitterRatio: 0,
    });

    expect(calculateRetryDelay(1, noJitterPolicy, () => 0)).toBe(2000);

    expect(calculateRetryDelay(1, noJitterPolicy, () => 1)).toBe(2000);
  });

  it("should round fractional delays to integers", () => {
    const fractionalPolicy = createRetryPolicy({
      initialDelayMs: 1001,
      jitterRatio: 0.25,
    });

    expect(calculateRetryDelay(1, fractionalPolicy, () => 1)).toBe(1251);
  });

  it("should allow zero delay at the maximum jitter boundary", () => {
    const maximumJitterPolicy = createRetryPolicy({
      jitterRatio: 1,
    });

    expect(calculateRetryDelay(1, maximumJitterPolicy, () => 0)).toBe(0);
  });

  it("should use the default random source when none is supplied", () => {
    const delay = calculateRetryDelay(1, policy);

    expect(delay).toBeGreaterThanOrEqual(1500);
    expect(delay).toBeLessThanOrEqual(2500);
    expect(Number.isInteger(delay)).toBe(true);
  });

  it.each([0, -1, 1.5, 3, 4, NaN, Infinity])(
    "should reject invalid retryNumber: %s",
    (retryNumber) => {
      expect(() => calculateRetryDelay(retryNumber, policy)).toThrow(
        /retryNumber/,
      );
    },
  );

  it.each([-0.1, 1.1, NaN, Infinity])(
    "should reject invalid random values: %s",
    (randomValue) => {
      expect(() => calculateRetryDelay(1, policy, () => randomValue)).toThrow(
        /Random value/,
      );
    },
  );

  it("should reject invalid policy configurations", () => {
    const invalidPolicy: RetryPolicy = {
      ...policy,
      multiplier: 0,
    };

    expect(() => calculateRetryDelay(1, invalidPolicy)).toThrow(/multiplier/);
  });
});

describe("Cancellable retry waiting", () => {
  it("should complete a retry delay", async () => {
    await expect(waitForRetry(1)).resolves.toBeUndefined();
  });

  it("should support zero delay", async () => {
    await expect(waitForRetry(0)).resolves.toBeUndefined();
  });

  it("should complete a delay with an active signal", async () => {
    const controller = new AbortController();

    await expect(waitForRetry(1, controller.signal)).resolves.toBeUndefined();
  });

  it("should reject an already cancelled retry", async () => {
    const controller = new AbortController();

    controller.abort();

    await expect(waitForRetry(10000, controller.signal)).rejects.toMatchObject({
      name: "AIProviderError",
      code: "CANCELLED",
    });
  });

  it("should cancel a retry while waiting", async () => {
    const controller = new AbortController();

    const pendingRetry = waitForRetry(10000, controller.signal);

    const assertion = expect(pendingRetry).rejects.toMatchObject({
      name: "AIProviderError",
      code: "CANCELLED",
    });

    controller.abort();

    await assertion;
  });

  it("should support repeated cancellation safely", async () => {
    const controller = new AbortController();

    const pendingRetry = waitForRetry(10000, controller.signal);

    const assertion = expect(pendingRetry).rejects.toMatchObject({
      code: "CANCELLED",
    });

    controller.abort();
    controller.abort();

    await assertion;
  });

  it.each([-1, 0.5, 60001, NaN, Infinity])(
    "should reject invalid delayMs: %s",
    async (delayMs) => {
      await expect(waitForRetry(delayMs)).rejects.toThrow(/delayMs/);
    },
  );
});
