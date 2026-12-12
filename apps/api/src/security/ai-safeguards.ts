import { createHash, timingSafeEqual } from "node:crypto";
import { AIProviderError } from "../ai/errors.js";
import type {
  AIProvider,
  AIProviderRequest,
  AIProviderResult,
} from "../ai/types.js";
import {
  DEFAULT_AI_SAFEGUARDS,
  type AISafeguardsConfig,
} from "../config/server-config.js";
import { InMemoryRateLimiter } from "./rate-limiter.js";

export const DEMO_ACCESS_CODE_HEADER = "x-constructqa-demo-code";

export interface AISafeguardAdmissionInput {
  ip: string;
  demoAccessCode?: string;
}

export interface AISafeguardMetricsSnapshot {
  activePhysicalCalls: number;
  globalCallsUsed: number;
  globalTokensCommitted: number;
  estimatedTokensReserved: number;
  measuredTokensConsumed: number;
  unmeasuredTokensRetained: number;
  trackedIpEntries: number;
  windowId: number;
}

export interface PhysicalCallLease {
  readonly windowId: number;
  readonly reservedTokens: number;
  completeWithUsage(measuredTokens: number): void;
  completeWithoutUsage(): void;
}

export type AIRequestAdmissionResult =
  | {
      allowed: true;
      initialLease: PhysicalCallLease;
    }
  | {
      allowed: false;
      reason: string;
    };

function sha256Digest(value: string): Buffer {
  return createHash("sha256").update(value, "utf8").digest();
}

export function verifyDemoAccessCode(
  providedCode: string | undefined,
  expectedCode: string,
): boolean {
  const normalizedProvided = providedCode?.trim();

  if (!normalizedProvided) {
    return false;
  }

  return timingSafeEqual(
    sha256Digest(normalizedProvided),
    sha256Digest(expectedCode),
  );
}

export class AISafeguardController {
  private readonly config: AISafeguardsConfig;
  private readonly now: () => number;
  private readonly ipLimiter: InMemoryRateLimiter;

  private windowId = 0;
  private windowResetAt: number;
  private activePhysicalCalls = 0;
  private globalCallsUsed = 0;
  private globalTokensCommitted = 0;
  private estimatedTokensReserved = 0;
  private measuredTokensConsumed = 0;
  private unmeasuredTokensRetained = 0;

  constructor(
    config: Partial<AISafeguardsConfig> = {},
    options: { now?: () => number } = {},
  ) {
    this.config = {
      ...DEFAULT_AI_SAFEGUARDS,
      ...config,
    };
    this.now = options.now ?? Date.now;
    this.windowResetAt = this.now() + this.config.globalWindowMs;
    this.ipLimiter = new InMemoryRateLimiter({
      maxRequests: this.config.ipRateLimitMax,
      windowMs: this.config.ipRateLimitWindowMs,
      maxEntries: this.config.maxIpEntries,
      now: this.now,
    });
  }

  getSnapshot(): AISafeguardMetricsSnapshot {
    this.rollGlobalWindowIfExpired();

    return {
      activePhysicalCalls: this.activePhysicalCalls,
      globalCallsUsed: this.globalCallsUsed,
      globalTokensCommitted: this.globalTokensCommitted,
      estimatedTokensReserved: this.estimatedTokensReserved,
      measuredTokensConsumed: this.measuredTokensConsumed,
      unmeasuredTokensRetained: this.unmeasuredTokensRetained,
      trackedIpEntries: this.ipLimiter.size,
      windowId: this.windowId,
    };
  }

  private rollGlobalWindowIfExpired(): void {
    const currentTime = this.now();

    if (currentTime >= this.windowResetAt) {
      this.windowId += 1;
      this.windowResetAt = currentTime + this.config.globalWindowMs;
      this.globalCallsUsed = 0;
      this.globalTokensCommitted = this.estimatedTokensReserved;
      this.measuredTokensConsumed = 0;
      this.unmeasuredTokensRetained = 0;
    }
  }

  private checkGlobalBudgetAvailability(): string | undefined {
    this.rollGlobalWindowIfExpired();

    if (this.activePhysicalCalls >= this.config.maxConcurrentCalls) {
      return "Live AI analysis is currently at maximum concurrency. Retry shortly; deterministic findings remain valid.";
    }

    if (this.globalCallsUsed + 1 > this.config.globalCallLimit) {
      return "Live AI analysis has reached this instance's temporary global call limit. Deterministic findings remain valid.";
    }

    if (
      this.globalTokensCommitted + this.config.unknownUsageReservation >
      this.config.globalTokenLimit
    ) {
      return "Live AI analysis has reached this instance's temporary soft token budget. Deterministic findings remain valid.";
    }

    return undefined;
  }

  private reservePhysicalCallAtomic(): PhysicalCallLease {
    const leaseWindowId = this.windowId;
    const reservedTokens = this.config.unknownUsageReservation;

    this.activePhysicalCalls += 1;
    this.globalCallsUsed += 1;
    this.estimatedTokensReserved += reservedTokens;
    this.globalTokensCommitted += reservedTokens;

    let released = false;

    const releaseLease = (measuredTokens?: number): void => {
      if (released) {
        return;
      }

      released = true;
      this.activePhysicalCalls = Math.max(0, this.activePhysicalCalls - 1);
      this.estimatedTokensReserved = Math.max(
        0,
        this.estimatedTokensReserved - reservedTokens,
      );

      this.rollGlobalWindowIfExpired();

      if (measuredTokens !== undefined && measuredTokens >= 0) {
        if (this.windowId === leaseWindowId) {
          this.globalTokensCommitted = Math.max(
            0,
            this.globalTokensCommitted - reservedTokens + measuredTokens,
          );
          this.measuredTokensConsumed += measuredTokens;
        } else {
          // If the global window rolled over while the physical call was active,
          // reconcile the carried reservation without issuing a negative refund.
          this.globalTokensCommitted = Math.max(
            0,
            this.globalTokensCommitted - reservedTokens + measuredTokens,
          );
          this.measuredTokensConsumed += measuredTokens;
        }
      } else {
        // Do not automatically refund reserved budget when usage is unknown,
        // failed, or cancelled after dispatch.
        this.unmeasuredTokensRetained += reservedTokens;
      }
    };

    return {
      windowId: leaseWindowId,
      reservedTokens,
      completeWithUsage(measuredTokens: number): void {
        releaseLease(measuredTokens);
      },
      completeWithoutUsage(): void {
        releaseLease(undefined);
      },
    };
  }

  /**
   * Atomically validates demo access, per-IP rate limits, concurrency, and
   * global call/token budgets before dispatching an AI provider call.
   * All checks and reservations occur synchronously without an intervening await.
   */
  admitRequest(input: AISafeguardAdmissionInput): AIRequestAdmissionResult {
    if (this.config.requireDemoCode && !this.config.demoAccessCode) {
      return {
        allowed: false,
        reason:
          "Live AI analysis is disabled because no server-side demo access code is configured.",
      };
    }

    if (this.config.demoAccessCode) {
      const validCode = verifyDemoAccessCode(
        input.demoAccessCode,
        this.config.demoAccessCode,
      );

      if (!validCode) {
        return {
          allowed: false,
          reason:
            "A valid demo access code is required to run live AI analysis.",
        };
      }
    }

    const ipCheck = this.ipLimiter.check(input.ip);

    if (!ipCheck.allowed) {
      if (ipCheck.reason === "CAPACITY_EXCEEDED") {
        return {
          allowed: false,
          reason:
            "Live AI analysis is temporarily unavailable due to traffic protection limits. Retry later; deterministic findings remain valid.",
        };
      }

      return {
        allowed: false,
        reason: `Per-IP AI rate limit exceeded. Retry in approximately ${ipCheck.retryAfterSeconds} seconds; deterministic findings remain valid.`,
      };
    }

    const budgetRejection = this.checkGlobalBudgetAvailability();

    if (budgetRejection) {
      return {
        allowed: false,
        reason: budgetRejection,
      };
    }

    // Atomic synchronous commit: IP rate limit + physical call/token reservation.
    const consumed = this.ipLimiter.consume(input.ip);

    if (!consumed.allowed) {
      return {
        allowed: false,
        reason:
          "Per-IP AI rate limit exceeded. Deterministic findings remain valid.",
      };
    }

    const initialLease = this.reservePhysicalCallAtomic();

    return {
      allowed: true,
      initialLease,
    };
  }

  /**
   * Reserves an additional physical attempt (e.g., when a provider wrapper
   * performs a physical retry). Enforces concurrency and global call/token
   * budgets atomically before dispatching the retry.
   */
  acquireAdditionalPhysicalAttempt(): PhysicalCallLease {
    const budgetRejection = this.checkGlobalBudgetAvailability();

    if (budgetRejection) {
      throw new AIProviderError("RATE_LIMIT", budgetRejection);
    }

    return this.reservePhysicalCallAtomic();
  }

  /**
   * Wraps a physical AIProvider so every physical dispatch (including retries)
   * is accounted for and holds its concurrency slot until the underlying
   * provider promise physically settles.
   */
  wrapPhysicalProvider(
    provider: AIProvider,
    initialLease?: PhysicalCallLease,
  ): AIProvider {
    let pendingInitialLease = initialLease;

    return {
      analyze: (request: AIProviderRequest): Promise<AIProviderResult> => {
        const lease =
          pendingInitialLease ?? this.acquireAdditionalPhysicalAttempt();
        pendingInitialLease = undefined;

        let providerPromise: Promise<AIProviderResult>;

        try {
          providerPromise = Promise.resolve().then(() =>
            provider.analyze(request),
          );
        } catch (syncError) {
          lease.completeWithoutUsage();
          return Promise.reject(syncError);
        }

        // Release and reconcile strictly when the physical provider promise settles.
        // Client cancellation cannot release the physical concurrency slot early
        // while the underlying provider operation remains active.
        return providerPromise.then(
          (result) => {
            if (result.usage) {
              const measuredTokens =
                result.usage.inputTokens + result.usage.outputTokens;
              lease.completeWithUsage(measuredTokens);
            } else {
              lease.completeWithoutUsage();
            }

            return result;
          },
          (error: unknown) => {
            lease.completeWithoutUsage();
            throw error;
          },
        );
      },
    };
  }
}
