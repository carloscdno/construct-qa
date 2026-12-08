import { describe, expect, it, vi } from "vitest";

import { AIProviderError } from "../../src/ai/errors.js";

import type { AIProvider, AIProviderRequest } from "../../src/ai/types.js";

import { InstrumentedAIProvider } from "../../src/evaluation/instrumented-provider.js";

const request: AIProviderRequest = {
  context: {
    projectId: "PRJ-001",
    title: "Loose electrical outlet",
    description: "The electrical outlet is loose.",
    discipline: "ELECTRICAL",
    locationId: "LOC-004",
    historicalIssues: [],
  },
};

function createInstrumentedProvider(error: unknown) {
  const provider: AIProvider = {
    analyze: vi.fn().mockRejectedValue(error),
  };

  return new InstrumentedAIProvider(provider);
}

describe("Provider error telemetry observability", () => {
  it("records HTTP status in failed provider telemetry", async () => {
    const error = new AIProviderError(
      "SERVICE_UNAVAILABLE",
      "Provider unavailable.",
      503,
    );

    const instrumented = createInstrumentedProvider(error);

    await expect(instrumented.analyze(request)).rejects.toBe(error);

    expect(instrumented.getCalls()).toEqual([
      {
        status: "FAILED",
        durationMs: expect.any(Number),
        error: {
          name: "AIProviderError",
          code: "SERVICE_UNAVAILABLE",
          httpStatus: 503,
        },
      },
    ]);
  });

  it.each([400, 401, 403, 408, 429, 500, 502, 503, 504, 599])(
    "preserves valid HTTP status %s",
    async (status) => {
      const error = new AIProviderError(
        "PROVIDER_ERROR",
        "Provider error.",
        status,
      );

      const instrumented = createInstrumentedProvider(error);

      await expect(instrumented.analyze(request)).rejects.toBe(error);

      expect(instrumented.getCalls()[0]?.error?.httpStatus).toBe(status);
    },
  );

  it.each([200, 399, 600, 503.5, NaN, Infinity])(
    "excludes invalid HTTP status %s",
    async (status) => {
      const error = new AIProviderError(
        "PROVIDER_ERROR",
        "Provider error.",
        status,
      );

      const instrumented = createInstrumentedProvider(error);

      await expect(instrumented.analyze(request)).rejects.toBe(error);

      expect(instrumented.getCalls()[0]?.error).not.toHaveProperty(
        "httpStatus",
      );
    },
  );

  it("supports provider errors without HTTP status", async () => {
    const error = new AIProviderError("TIMEOUT", "Provider timed out.");

    const instrumented = createInstrumentedProvider(error);

    await expect(instrumented.analyze(request)).rejects.toBe(error);

    expect(instrumented.getCalls()[0]?.error).toEqual({
      name: "AIProviderError",
      code: "TIMEOUT",
    });
  });

  it("does not trust HTTP status from unnormalized errors", async () => {
    const error = Object.assign(new Error("Unexpected error"), {
      httpStatus: 503,
    });

    const instrumented = createInstrumentedProvider(error);

    await expect(instrumented.analyze(request)).rejects.toBe(error);

    expect(instrumented.getCalls()[0]?.error).not.toHaveProperty("httpStatus");
  });

  it("does not expose sensitive error messages or stack traces", async () => {
    const error = new AIProviderError(
      "SERVICE_UNAVAILABLE",
      "Sensitive information: secret-api-key",
      503,
    );

    const instrumented = createInstrumentedProvider(error);

    await expect(instrumented.analyze(request)).rejects.toBe(error);

    const telemetry = instrumented.getCalls()[0]?.error;

    expect(telemetry).not.toHaveProperty("message");
    expect(telemetry).not.toHaveProperty("stack");

    expect(JSON.stringify(telemetry)).not.toContain("secret-api-key");
  });
});
