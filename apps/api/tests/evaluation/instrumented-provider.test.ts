import { describe, expect, it, vi } from "vitest";

import type {
  AIProvider,
  AIProviderRequest,
  AIProviderResult,
} from "../../src/ai/types.js";

import { InstrumentedAIProvider } from "../../src/evaluation/instrumented-provider.js";

function createRequest(): AIProviderRequest {
  return {
    context: {
      projectId: "PRJ-001",
      title: "Pipe leakage",
      description: "The pipe is leaking.",
      discipline: "PLUMBING",
      locationId: "LOC-001",
      historicalIssues: [],
    },
  };
}

function createResponse(): AIProviderResult {
  return {
    model: "test-model",
    output: {
      extractedDetails: {
        affectedComponent: "pipe",
        observedCondition: "leaking",
        reportedLocation: null,
      },
      observations: [],
    },
    usage: {
      inputTokens: 100,
      outputTokens: 50,
    },
  };
}

function createProvider() {
  const analyze = vi
    .fn<AIProvider["analyze"]>()
    .mockResolvedValue(createResponse());

  return {
    analyze,
  };
}

describe("InstrumentedAIProvider", () => {
  it("should delegate requests to the underlying provider", async () => {
    const provider = createProvider();
    const instrumented = new InstrumentedAIProvider(provider);
    const request = createRequest();

    await instrumented.analyze(request);

    expect(provider.analyze).toHaveBeenCalledExactlyOnceWith(request);
  });

  it("should return the original provider response", async () => {
    const response = createResponse();

    const provider = createProvider();
    provider.analyze.mockResolvedValue(response);

    const instrumented = new InstrumentedAIProvider(provider);

    expect(await instrumented.analyze(createRequest())).toBe(response);
  });

  it("should capture successful provider telemetry", async () => {
    const instrumented = new InstrumentedAIProvider(createProvider());

    await instrumented.analyze(createRequest());

    const calls = instrumented.getCalls();

    expect(calls).toHaveLength(1);

    expect(calls[0]).toMatchObject({
      status: "COMPLETED",
      model: "test-model",
      usage: {
        inputTokens: 100,
        outputTokens: 50,
      },
      rawOutput: createResponse().output,
    });
  });

  it("should measure provider latency", async () => {
    const clock = vi
      .fn<() => number>()
      .mockReturnValueOnce(100)
      .mockReturnValueOnce(350);

    const instrumented = new InstrumentedAIProvider(createProvider(), clock);

    await instrumented.analyze(createRequest());

    expect(instrumented.getCalls()[0]?.durationMs).toBe(250);
  });

  it("should preserve missing token usage", async () => {
    const provider = createProvider();

    provider.analyze.mockResolvedValue({
      model: "test-model",
      output: {},
    });

    const instrumented = new InstrumentedAIProvider(provider);

    await instrumented.analyze(createRequest());

    expect(instrumented.getCalls()[0]?.usage).toBeUndefined();
  });

  it("should preserve the original provider error", async () => {
    const provider = createProvider();
    const error = new Error("Provider failed.");

    provider.analyze.mockRejectedValue(error);

    const instrumented = new InstrumentedAIProvider(provider);

    await expect(instrumented.analyze(createRequest())).rejects.toBe(error);
  });

  it("should capture failed provider calls", async () => {
    const provider = createProvider();

    provider.analyze.mockRejectedValue(new Error("Provider failed."));

    const instrumented = new InstrumentedAIProvider(provider);

    await expect(instrumented.analyze(createRequest())).rejects.toThrow();

    expect(instrumented.getCalls()).toHaveLength(1);

    expect(instrumented.getCalls()[0]).toMatchObject({
      status: "FAILED",
      error: {
        name: "Error",
      },
    });
  });

  it("should capture normalized provider error codes", async () => {
    const provider = createProvider();

    const error = Object.assign(new Error("Provider timed out."), {
      code: "TIMEOUT",
    });

    provider.analyze.mockRejectedValue(error);

    const instrumented = new InstrumentedAIProvider(provider);

    await expect(instrumented.analyze(createRequest())).rejects.toThrow();

    expect(instrumented.getCalls()[0]?.error?.code).toBe("TIMEOUT");
  });

  it("should not store raw error messages", async () => {
    const provider = createProvider();

    provider.analyze.mockRejectedValue(
      new Error("Sensitive provider information."),
    );

    const instrumented = new InstrumentedAIProvider(provider);

    await expect(instrumented.analyze(createRequest())).rejects.toThrow();

    expect(JSON.stringify(instrumented.getCalls())).not.toContain(
      "Sensitive provider information.",
    );
  });

  it("should handle non-Error rejections", async () => {
    const provider = createProvider();

    provider.analyze.mockRejectedValue("Unknown failure");

    const instrumented = new InstrumentedAIProvider(provider);

    await expect(instrumented.analyze(createRequest())).rejects.toBe(
      "Unknown failure",
    );

    expect(instrumented.getCalls()[0]?.error?.name).toBe("UnknownError");
  });

  it("should forward the abort signal", async () => {
    const provider = createProvider();
    const controller = new AbortController();

    const instrumented = new InstrumentedAIProvider(provider);

    await instrumented.analyze({
      ...createRequest(),
      signal: controller.signal,
    });

    expect(provider.analyze.mock.calls[0]?.[0].signal).toBe(controller.signal);
  });

  it("should record multiple calls independently", async () => {
    const instrumented = new InstrumentedAIProvider(createProvider());

    await instrumented.analyze(createRequest());
    await instrumented.analyze(createRequest());

    expect(instrumented.getCalls()).toHaveLength(2);
  });

  it("should protect its internal telemetry array", async () => {
    const instrumented = new InstrumentedAIProvider(createProvider());

    await instrumented.analyze(createRequest());

    const calls = instrumented.getCalls();

    calls.length = 0;

    expect(instrumented.getCalls()).toHaveLength(1);
  });
});
