export interface InMemoryRateLimiterOptions {
  maxRequests: number;
  windowMs: number;
  maxEntries?: number;
  now?: () => number;
}

export interface RateLimitDecision {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
  reason?: "LIMIT_EXCEEDED" | "CAPACITY_EXCEEDED";
}

interface RateLimitEntry {
  count: number;
  resetAt: number;
}

const DEFAULT_MAX_ENTRIES = 10_000;

export class InMemoryRateLimiter {
  private readonly maxRequests: number;
  private readonly windowMs: number;
  private readonly maxEntries: number;
  private readonly now: () => number;
  private readonly entries = new Map<string, RateLimitEntry>();

  constructor(options: InMemoryRateLimiterOptions) {
    this.maxRequests = options.maxRequests;
    this.windowMs = options.windowMs;
    this.maxEntries = options.maxEntries ?? DEFAULT_MAX_ENTRIES;
    this.now = options.now ?? Date.now;
  }

  get size(): number {
    return this.entries.size;
  }

  pruneExpired(currentTime = this.now()): number {
    let removed = 0;

    for (const [key, entry] of this.entries) {
      if (entry.resetAt <= currentTime) {
        this.entries.delete(key);
        removed += 1;
      }
    }

    return removed;
  }

  private getEarliestRetryAfterSeconds(currentTime: number): number {
    let earliestReset = currentTime + this.windowMs;

    for (const entry of this.entries.values()) {
      if (entry.resetAt < earliestReset) {
        earliestReset = entry.resetAt;
      }
    }

    return Math.max(1, Math.ceil((earliestReset - currentTime) / 1000));
  }

  check(key: string): RateLimitDecision {
    const currentTime = this.now();
    const existing = this.entries.get(key);

    if (existing && existing.resetAt <= currentTime) {
      this.entries.delete(key);
    }

    const active = this.entries.get(key);

    if (active) {
      if (active.count >= this.maxRequests) {
        return {
          allowed: false,
          remaining: 0,
          retryAfterSeconds: Math.max(
            1,
            Math.ceil((active.resetAt - currentTime) / 1000),
          ),
          reason: "LIMIT_EXCEEDED",
        };
      }

      return {
        allowed: true,
        remaining: Math.max(0, this.maxRequests - active.count),
        retryAfterSeconds: 0,
      };
    }

    if (this.entries.size >= this.maxEntries) {
      this.pruneExpired(currentTime);

      if (this.entries.size >= this.maxEntries) {
        return {
          allowed: false,
          remaining: 0,
          retryAfterSeconds: this.getEarliestRetryAfterSeconds(currentTime),
          reason: "CAPACITY_EXCEEDED",
        };
      }
    }

    return {
      allowed: true,
      remaining: this.maxRequests,
      retryAfterSeconds: 0,
    };
  }

  consume(key: string): RateLimitDecision {
    const currentTime = this.now();
    const decision = this.check(key);

    if (!decision.allowed) {
      return decision;
    }

    const active = this.entries.get(key);

    if (active) {
      active.count += 1;

      return {
        allowed: true,
        remaining: Math.max(0, this.maxRequests - active.count),
        retryAfterSeconds: 0,
      };
    }

    this.entries.set(key, {
      count: 1,
      resetAt: currentTime + this.windowMs,
    });

    return {
      allowed: true,
      remaining: Math.max(0, this.maxRequests - 1),
      retryAfterSeconds: 0,
    };
  }
}
