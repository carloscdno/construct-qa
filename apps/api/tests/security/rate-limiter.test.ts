import { describe, expect, it } from "vitest";
import { InMemoryRateLimiter } from "../../src/security/rate-limiter.js";

describe("InMemoryRateLimiter", () => {
  it("enforces per-key limits and resets cleanly after the window expires", () => {
    let now = 1_000;
    const limiter = new InMemoryRateLimiter({
      maxRequests: 2,
      windowMs: 10_000,
      maxEntries: 10,
      now: () => now,
    });

    expect(limiter.consume("10.0.0.1")).toEqual({
      allowed: true,
      remaining: 1,
      retryAfterSeconds: 0,
    });
    expect(limiter.consume("10.0.0.1")).toEqual({
      allowed: true,
      remaining: 0,
      retryAfterSeconds: 0,
    });

    const blocked = limiter.consume("10.0.0.1");
    expect(blocked.allowed).toBe(false);
    expect(blocked.reason).toBe("LIMIT_EXCEEDED");
    expect(blocked.retryAfterSeconds).toBe(10);

    // Independent keys are unaffected.
    expect(limiter.consume("10.0.0.2").allowed).toBe(true);

    // Advance past window expiry -> key resets cleanly.
    now += 10_001;
    expect(limiter.consume("10.0.0.1")).toEqual({
      allowed: true,
      remaining: 1,
      retryAfterSeconds: 0,
    });
  });

  it("enforces bounded memory capacity fail-closed without evicting active entries", () => {
    let now = 10_000;
    const limiter = new InMemoryRateLimiter({
      maxRequests: 2,
      windowMs: 60_000,
      maxEntries: 2,
      now: () => now,
    });

    expect(limiter.consume("ip-1").allowed).toBe(true);
    expect(limiter.consume("ip-1").allowed).toBe(true);
    expect(limiter.consume("ip-2").allowed).toBe(true);
    expect(limiter.size).toBe(2);

    // Capacity reached: new IP is rejected fail-closed without evicting ip-1.
    const overflow = limiter.consume("ip-3");
    expect(overflow.allowed).toBe(false);
    expect(overflow.reason).toBe("CAPACITY_EXCEEDED");
    expect(overflow.retryAfterSeconds).toBeGreaterThan(0);
    expect(limiter.size).toBe(2);

    // Existing rate-limited ip-1 remains enforced (not evicted).
    expect(limiter.consume("ip-1").reason).toBe("LIMIT_EXCEEDED");

    // Existing ip-2 with remaining quota can still consume.
    expect(limiter.consume("ip-2").allowed).toBe(true);

    // Once entries expire, pruning frees capacity for new keys.
    now += 60_001;
    expect(limiter.consume("ip-3").allowed).toBe(true);
    expect(limiter.size).toBe(1);
  });

  it("allows non-mutating check() calls before commit", () => {
    const limiter = new InMemoryRateLimiter({
      maxRequests: 1,
      windowMs: 10_000,
      now: () => 0,
    });

    expect(limiter.check("ip-a").allowed).toBe(true);
    expect(limiter.size).toBe(0);
    expect(limiter.consume("ip-a").allowed).toBe(true);
    expect(limiter.check("ip-a").allowed).toBe(false);
  });
});
