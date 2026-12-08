import { AIProviderError } from "../ai/errors.js";

export interface RetryPolicy {
  enabled: boolean;
  maxAttempts: number;
  initialDelayMs: number;
  multiplier: number;
  maxDelayMs: number;
  jitterRatio: number;
}

export const DEFAULT_RETRY_POLICY: Readonly<RetryPolicy> = Object.freeze({
  enabled: false,
  maxAttempts: 3,
  initialDelayMs: 2000,
  multiplier: 2,
  maxDelayMs: 10000,
  jitterRatio: 0.25,
});

export function validateRetryPolicy(policy: RetryPolicy): void {
  if (typeof policy.enabled !== "boolean") {
    throw new Error("enabled must be a boolean.");
  }

  if (
    !Number.isSafeInteger(policy.maxAttempts) ||
    policy.maxAttempts < 1 ||
    policy.maxAttempts > 5
  ) {
    throw new Error("maxAttempts must be an integer between 1 and 5.");
  }

  if (
    !Number.isSafeInteger(policy.initialDelayMs) ||
    policy.initialDelayMs < 1 ||
    policy.initialDelayMs > 60000
  ) {
    throw new Error("initialDelayMs must be an integer between 1 and 60000.");
  }

  if (
    !Number.isFinite(policy.multiplier) ||
    policy.multiplier < 1 ||
    policy.multiplier > 5
  ) {
    throw new Error("multiplier must be between 1 and 5.");
  }

  if (
    !Number.isSafeInteger(policy.maxDelayMs) ||
    policy.maxDelayMs < policy.initialDelayMs ||
    policy.maxDelayMs > 60000
  ) {
    throw new Error("maxDelayMs must be between initialDelayMs and 60000.");
  }

  if (
    !Number.isFinite(policy.jitterRatio) ||
    policy.jitterRatio < 0 ||
    policy.jitterRatio > 1
  ) {
    throw new Error("jitterRatio must be between 0 and 1.");
  }
}

export function createRetryPolicy(
  overrides: Partial<RetryPolicy> = {},
): Readonly<RetryPolicy> {
  const policy: RetryPolicy = {
    ...DEFAULT_RETRY_POLICY,
    ...overrides,
  };

  validateRetryPolicy(policy);

  return Object.freeze(policy);
}

export function isRetryableError(error: unknown): boolean {
  return (
    error instanceof AIProviderError &&
    error.code === "SERVICE_UNAVAILABLE" &&
    error.httpStatus === 503
  );
}

export function shouldRetry(
  error: unknown,
  completedAttempts: number,
  policy: Readonly<RetryPolicy>,
  signal?: AbortSignal,
): boolean {
  validateRetryPolicy(policy);

  if (!Number.isSafeInteger(completedAttempts) || completedAttempts < 1) {
    throw new Error("completedAttempts must be a positive integer.");
  }

  return (
    policy.enabled &&
    !signal?.aborted &&
    completedAttempts < policy.maxAttempts &&
    isRetryableError(error)
  );
}
