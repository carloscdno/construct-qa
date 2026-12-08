import { AIProviderError } from "../ai/errors.js";

import type {
  AIProvider,
  AIProviderRequest,
  AIProviderResult,
} from "../ai/types.js";

import {
  ExecutionBudgetController,
  type BudgetDenialReason,
} from "./execution-budget.js";

import {
  createRetryPolicy,
  shouldRetry,
  type RetryPolicy,
} from "./retry-policy.js";

import { calculateRetryDelay, waitForRetry } from "./retry-backoff.js";

export class ExecutionBudgetError extends Error {
  constructor(public readonly reason: BudgetDenialReason) {
    super(`Provider attempt denied: ${reason}.`);

    this.name = "ExecutionBudgetError";
  }
}

export interface RetryingProviderOptions {
  budget: ExecutionBudgetController;
  policy?: Partial<RetryPolicy>;
  random?: () => number;
  wait?: typeof waitForRetry;
}

function ensureNotCancelled(signal?: AbortSignal): void {
  if (signal?.aborted) {
    throw new AIProviderError("CANCELLED", "AI analysis was cancelled.");
  }
}

export class RetryingAIProvider implements AIProvider {
  private readonly budget: ExecutionBudgetController;
  private readonly policy: Readonly<RetryPolicy>;
  private readonly random: () => number;
  private readonly wait: typeof waitForRetry;

  constructor(
    private readonly provider: AIProvider,
    options: RetryingProviderOptions,
  ) {
    this.budget = options.budget;
    this.policy = createRetryPolicy(options.policy);
    this.random = options.random ?? Math.random;
    this.wait = options.wait ?? waitForRetry;
  }

  async analyze(request: AIProviderRequest): Promise<AIProviderResult> {
    let completedAttempts = 0;

    while (true) {
      ensureNotCancelled(request.signal);

      const authorization = this.budget.startAttempt();

      if (!authorization.authorized) {
        throw new ExecutionBudgetError(authorization.reason);
      }

      let result: AIProviderResult;

      try {
        result = await this.provider.analyze(request);
      } catch (error: unknown) {
        this.budget.finishAttempt({
          status: "FAILED",
          error,
        });

        completedAttempts++;

        ensureNotCancelled(request.signal);

        if (
          !shouldRetry(error, completedAttempts, this.policy, request.signal)
        ) {
          throw error;
        }

        const nextAuthorization = this.budget.canStartAttempt();

        if (!nextAuthorization.authorized) {
          throw new ExecutionBudgetError(nextAuthorization.reason);
        }

        const delay = calculateRetryDelay(
          completedAttempts,
          this.policy,
          this.random,
        );

        await this.wait(delay, request.signal);

        continue;
      }

      this.budget.finishAttempt({
        status: "COMPLETED",
        usage: result.usage,
      });

      ensureNotCancelled(request.signal);

      return result;
    }
  }
}
