import { setTimeout as sleep } from "node:timers/promises";

import { AIProviderError } from "../ai/errors.js";

import { validateRetryPolicy, type RetryPolicy } from "./retry-policy.js";

export function calculateRetryDelay(
  retryNumber: number,
  policy: Readonly<RetryPolicy>,
  random: () => number = Math.random,
): number {
  validateRetryPolicy(policy);

  if (
    !Number.isSafeInteger(retryNumber) ||
    retryNumber < 1 ||
    retryNumber >= policy.maxAttempts
  ) {
    throw new Error("retryNumber must identify a permitted retry.");
  }

  const randomValue = random();

  if (!Number.isFinite(randomValue) || randomValue < 0 || randomValue > 1) {
    throw new Error("Random value must be between 0 and 1.");
  }

  const exponentialDelay = Math.min(
    policy.maxDelayMs,
    policy.initialDelayMs * Math.pow(policy.multiplier, retryNumber - 1),
  );

  const jitterFactor = 1 + (randomValue * 2 - 1) * policy.jitterRatio;

  const jitteredDelay = exponentialDelay * jitterFactor;

  return Math.round(Math.min(policy.maxDelayMs, Math.max(0, jitteredDelay)));
}

export async function waitForRetry(
  delayMs: number,
  signal?: AbortSignal,
): Promise<void> {
  if (!Number.isSafeInteger(delayMs) || delayMs < 0 || delayMs > 60000) {
    throw new Error("delayMs must be an integer between 0 and 60000.");
  }

  if (signal?.aborted) {
    throw new AIProviderError("CANCELLED", "AI retry was cancelled.");
  }

  try {
    await sleep(delayMs, undefined, { signal });
  } catch (error) {
    if (signal?.aborted) {
      throw new AIProviderError("CANCELLED", "AI retry was cancelled.");
    }

    throw error;
  }
}
