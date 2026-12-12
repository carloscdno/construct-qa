import { describe, expect, it, vi } from "vitest";
import type {
  AIAnalysisContext,
  AIProvider,
  AIProviderResult,
} from "../../src/ai/types.js";
import { AIProviderError } from "../../src/ai/errors.js";
import {
  AISafeguardController,
  verifyDemoAccessCode,
} from "../../src/security/ai-safeguards.js";

const SAMPLE_CONTEXT: AIAnalysisContext = {
  projectId: "PRJ-001",
  title: "Water leakage below bathroom sink",
  description: "Water is dripping from the pipe connection in Unit 301.",
  discipline: "PLUMBING",
  locationId: "LOC-001",
  historicalIssues: [],
};

function createDeferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

describe("AISafeguardController", () => {
  describe("demo access code validation", () => {
    it("validates access codes using constant-time digest comparison", () => {
      expect(verifyDemoAccessCode("test-code-123", "test-code-123")).toBe(true);
      expect(verifyDemoAccessCode("  test-code-123  ", "test-code-123")).toBe(
        true,
      );
      expect(verifyDemoAccessCode("wrong-code", "test-code-123")).toBe(false);
      expect(verifyDemoAccessCode("", "test-code-123")).toBe(false);
      expect(verifyDemoAccessCode(undefined, "test-code-123")).toBe(false);
    });

    it("fails closed when requireDemoCode is true and no code is configured", () => {
      const controller = new AISafeguardController({
        requireDemoCode: true,
        demoAccessCode: undefined,
      });

      const decision = controller.admitRequest({
        ip: "127.0.0.1",
        demoAccessCode: "anything",
      });

      expect(decision.allowed).toBe(false);
      if (!decision.allowed) {
        expect(decision.reason).toMatch(/disabled/i);
      }
      expect(controller.getSnapshot().globalCallsUsed).toBe(0);
    });

    it("rejects missing or invalid demo code without consuming IP or global quota", () => {
      const controller = new AISafeguardController({
        requireDemoCode: true,
        demoAccessCode: "expected-secret",
        ipRateLimitMax: 1,
        globalCallLimit: 1,
      });

      expect(
        controller.admitRequest({ ip: "10.0.0.1", demoAccessCode: undefined })
          .allowed,
      ).toBe(false);
      expect(
        controller.admitRequest({ ip: "10.0.0.1", demoAccessCode: "wrong" })
          .allowed,
      ).toBe(false);

      expect(controller.getSnapshot().globalCallsUsed).toBe(0);
      expect(controller.getSnapshot().trackedIpEntries).toBe(0);

      const valid = controller.admitRequest({
        ip: "10.0.0.1",
        demoAccessCode: "expected-secret",
      });
      expect(valid.allowed).toBe(true);
    });
  });

  describe("atomic concurrent budget enforcement", () => {
    it("prevents concurrent bursts from exceeding maxConcurrentCalls or globalCallLimit", async () => {
      const controller = new AISafeguardController({
        ipRateLimitMax: 20,
        globalCallLimit: 3,
        maxConcurrentCalls: 2,
        globalTokenLimit: 200_000,
        unknownUsageReservation: 15_000,
      });

      const deferreds = [
        createDeferred<AIProviderResult>(),
        createDeferred<AIProviderResult>(),
      ];
      let callCount = 0;

      const physicalProvider: AIProvider = {
        analyze: () => {
          const next = deferreds[callCount];
          callCount += 1;
          if (!next) {
            throw new Error("Unexpected extra physical dispatch");
          }
          return next.promise;
        },
      };

      // Launch 5 concurrent admission attempts simultaneously.
      const admissions = Array.from({ length: 5 }, (_, index) =>
        controller.admitRequest({ ip: `10.0.0.${index}` }),
      );

      const allowed = admissions.filter((item) => item.allowed);
      const rejected = admissions.filter((item) => !item.allowed);

      expect(allowed).toHaveLength(2);
      expect(rejected).toHaveLength(3);
      expect(controller.getSnapshot()).toMatchObject({
        activePhysicalCalls: 2,
        globalCallsUsed: 2,
        estimatedTokensReserved: 30_000,
        globalTokensCommitted: 30_000,
      });

      const inFlight = allowed.map((item) => {
        if (!item.allowed) {
          throw new Error("Expected allowed");
        }
        const wrapped = controller.wrapPhysicalProvider(
          physicalProvider,
          item.initialLease,
        );
        return wrapped.analyze({ context: SAMPLE_CONTEXT });
      });

      // Settle both calls with measured usage (2,500 tokens each).
      deferreds[0]!.resolve({
        model: "test-model",
        output: {},
        usage: { inputTokens: 2_000, outputTokens: 500 },
      });
      deferreds[1]!.resolve({
        model: "test-model",
        output: {},
        usage: { inputTokens: 2_000, outputTokens: 500 },
      });

      await Promise.all(inFlight);

      // Reservations reconciled against actual usage; concurrency released.
      expect(controller.getSnapshot()).toMatchObject({
        activePhysicalCalls: 0,
        globalCallsUsed: 2,
        estimatedTokensReserved: 0,
        measuredTokensConsumed: 5_000,
        globalTokensCommitted: 5_000,
      });

      // Third call fits remaining globalCallLimit (3); fourth is rejected.
      const third = controller.admitRequest({ ip: "10.0.0.99" });
      expect(third.allowed).toBe(true);
      if (third.allowed) {
        third.initialLease.completeWithUsage(1_000);
      }

      const fourth = controller.admitRequest({ ip: "10.0.0.100" });
      expect(fourth.allowed).toBe(false);
      if (!fourth.allowed) {
        expect(fourth.reason).toMatch(/global call limit/i);
      }
    });

    it("prevents concurrent bursts from bypassing the soft token budget via reservation", () => {
      const controller = new AISafeguardController({
        ipRateLimitMax: 20,
        globalCallLimit: 20,
        maxConcurrentCalls: 5,
        globalTokenLimit: 35_000,
        unknownUsageReservation: 15_000,
      });

      const first = controller.admitRequest({ ip: "10.0.1.1" });
      const second = controller.admitRequest({ ip: "10.0.1.2" });
      const third = controller.admitRequest({ ip: "10.0.1.3" });

      expect(first.allowed).toBe(true);
      expect(second.allowed).toBe(true);
      // 30,000 reserved + 15,000 would exceed 35,000 soft limit.
      expect(third.allowed).toBe(false);
      if (!third.allowed) {
        expect(third.reason).toMatch(/token budget/i);
      }

      // After first two reconcile to small actual usage (2,000 each), third fits.
      if (first.allowed) {
        first.initialLease.completeWithUsage(2_000);
      }
      if (second.allowed) {
        second.initialLease.completeWithUsage(2_000);
      }

      const retryThird = controller.admitRequest({ ip: "10.0.1.3" });
      expect(retryThird.allowed).toBe(true);
    });
  });

  describe("cancellation, unmeasured usage, and physical retry accounting", () => {
    it("retains concurrency slot while physical provider remains active after client abort and does not refund unknown usage", async () => {
      const controller = new AISafeguardController({
        maxConcurrentCalls: 1,
        globalCallLimit: 5,
        globalTokenLimit: 100_000,
        unknownUsageReservation: 15_000,
      });

      const deferred = createDeferred<AIProviderResult>();
      const physicalProvider: AIProvider = {
        analyze: vi.fn(() => deferred.promise),
      };

      const admission = controller.admitRequest({ ip: "10.0.2.1" });
      expect(admission.allowed).toBe(true);
      if (!admission.allowed) {
        throw new Error("Expected admission");
      }

      const abortController = new AbortController();
      const wrapped = controller.wrapPhysicalProvider(
        physicalProvider,
        admission.initialLease,
      );
      const pending = wrapped.analyze({
        context: SAMPLE_CONTEXT,
        signal: abortController.signal,
      });

      // Client disconnects / cancels while physical operation is still active.
      abortController.abort();

      // Physical concurrency slot MUST remain held until provider promise settles.
      expect(controller.getSnapshot().activePhysicalCalls).toBe(1);
      expect(controller.admitRequest({ ip: "10.0.2.2" }).allowed).toBe(false);

      // Provider eventually rejects due to cancellation.
      deferred.reject(new AIProviderError("CANCELLED", "Cancelled."));
      await expect(pending).rejects.toThrow("Cancelled.");

      // Concurrency released ONLY now; call and unknown reservation are NOT refunded.
      expect(controller.getSnapshot()).toMatchObject({
        activePhysicalCalls: 0,
        globalCallsUsed: 1,
        estimatedTokensReserved: 0,
        unmeasuredTokensRetained: 15_000,
        globalTokensCommitted: 15_000,
      });
    });

    it("retains unknown usage reservation when provider succeeds without usage metadata", async () => {
      const controller = new AISafeguardController({
        unknownUsageReservation: 15_000,
      });

      const provider: AIProvider = {
        analyze: async () => ({
          model: "test-model",
          output: {},
        }),
      };

      const admission = controller.admitRequest({ ip: "10.0.3.1" });
      expect(admission.allowed).toBe(true);
      if (!admission.allowed) {
        throw new Error("Expected admission");
      }

      await controller
        .wrapPhysicalProvider(provider, admission.initialLease)
        .analyze({ context: SAMPLE_CONTEXT });

      expect(controller.getSnapshot()).toMatchObject({
        activePhysicalCalls: 0,
        globalCallsUsed: 1,
        unmeasuredTokensRetained: 15_000,
        globalTokensCommitted: 15_000,
      });
    });

    it("accounts for every physical attempt when a retrying provider dispatches retries", async () => {
      const controller = new AISafeguardController({
        globalCallLimit: 2,
        globalTokenLimit: 100_000,
        unknownUsageReservation: 15_000,
        maxConcurrentCalls: 2,
      });

      let attempt = 0;
      const underlyingPhysical: AIProvider = {
        analyze: async () => {
          attempt += 1;
          if (attempt === 1) {
            throw new AIProviderError("SERVICE_UNAVAILABLE", "Transient 503.");
          }
          return {
            model: "test-model",
            output: {},
            usage: { inputTokens: 3_000, outputTokens: 1_000 },
          };
        },
      };

      const admission = controller.admitRequest({ ip: "10.0.4.1" });
      expect(admission.allowed).toBe(true);
      if (!admission.allowed) {
        throw new Error("Expected admission");
      }

      const accountedPhysical = controller.wrapPhysicalProvider(
        underlyingPhysical,
        admission.initialLease,
      );

      // Simulate a retry layer invoking the accounted physical provider twice.
      await expect(
        accountedPhysical.analyze({ context: SAMPLE_CONTEXT }),
      ).rejects.toThrow("Transient 503.");

      const secondResult = await accountedPhysical.analyze({
        context: SAMPLE_CONTEXT,
      });
      expect(secondResult.model).toBe("test-model");

      // Both physical dispatches counted: attempt 1 retained 15,000 + attempt 2 measured 4,000.
      expect(controller.getSnapshot()).toMatchObject({
        activePhysicalCalls: 0,
        globalCallsUsed: 2,
        unmeasuredTokensRetained: 15_000,
        measuredTokensConsumed: 4_000,
        globalTokensCommitted: 19_000,
      });

      // A third physical retry must be blocked by globalCallLimit (2).
      await expect(
        accountedPhysical.analyze({ context: SAMPLE_CONTEXT }),
      ).rejects.toMatchObject({ code: "RATE_LIMIT" });
    });

    it("handles bounded IP capacity rejection cleanly without crashing", () => {
      const controller = new AISafeguardController({
        maxIpEntries: 1,
        ipRateLimitMax: 5,
      });

      const first = controller.admitRequest({ ip: "10.0.5.1" });
      expect(first.allowed).toBe(true);
      if (first.allowed) {
        first.initialLease.completeWithUsage(1_000);
      }

      const second = controller.admitRequest({ ip: "10.0.5.2" });
      expect(second.allowed).toBe(false);
      if (!second.allowed) {
        expect(second.reason).toMatch(/traffic protection/i);
      }
    });

    it("rolls over global window counters cleanly while preserving active reservations", () => {
      let now = 0;
      const controller = new AISafeguardController(
        {
          globalCallLimit: 1,
          globalWindowMs: 60_000,
          unknownUsageReservation: 15_000,
        },
        { now: () => now },
      );

      const first = controller.admitRequest({ ip: "10.0.6.1" });
      expect(first.allowed).toBe(true);

      // Advance across global window boundary while first call is still active.
      now += 61_000;
      const snapshotDuringRollover = controller.getSnapshot();
      expect(snapshotDuringRollover.windowId).toBe(1);
      expect(snapshotDuringRollover.globalCallsUsed).toBe(0);
      expect(snapshotDuringRollover.globalTokensCommitted).toBe(15_000);

      if (first.allowed) {
        first.initialLease.completeWithUsage(2_000);
      }

      expect(controller.getSnapshot()).toMatchObject({
        activePhysicalCalls: 0,
        estimatedTokensReserved: 0,
        measuredTokensConsumed: 2_000,
        globalTokensCommitted: 2_000,
      });
    });
  });
});
