import { describe, expect, it, vi } from "vitest";

import { GeminiProvider } from "../../src/ai/providers/gemini.js";

import type { GeminiClient } from "../../src/ai/providers/gemini.js";

import type { GeminiConfig } from "../../src/ai/config.js";

import type { AIProviderRequest } from "../../src/ai/types.js";

const config: GeminiConfig = {
  apiKey: "test-api-key",
  model: "test-model",
  timeoutMs: 1000,
  maxOutputTokens: 8192,
};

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

function createFailingProvider(error: unknown) {
  const client: GeminiClient = {
    generateContent: vi.fn().mockRejectedValue(error),
  };

  return new GeminiProvider(config, client);
}

describe("Gemini provider error observability", () => {
  it.each([
    [400, "PROVIDER_ERROR"],
    [401, "AUTHENTICATION_ERROR"],
    [403, "AUTHENTICATION_ERROR"],
    [408, "TIMEOUT"],
    [429, "RATE_LIMIT"],
    [500, "PROVIDER_ERROR"],
    [502, "PROVIDER_ERROR"],
    [503, "SERVICE_UNAVAILABLE"],
    [504, "TIMEOUT"],
  ])("preserves HTTP %s and classifies it as %s", async (status, code) => {
    const provider = createFailingProvider({
      status,
      message: "Provider request failed.",
    });

    await expect(provider.analyze(request)).rejects.toMatchObject({
      name: "AIProviderError",
      code,
      httpStatus: status,
    });
  });

  it("preserves HTTP 400 for an invalid API key", async () => {
    const provider = createFailingProvider({
      status: 400,
      message: "API_KEY_INVALID",
    });

    await expect(provider.analyze(request)).rejects.toMatchObject({
      code: "AUTHENTICATION_ERROR",
      httpStatus: 400,
    });
  });

  it.each([undefined, null, "503", 200, 399, 600, 503.5, NaN, Infinity])(
    "rejects invalid HTTP status metadata: %s",
    async (status) => {
      const provider = createFailingProvider({
        status,
        message: "Provider request failed.",
      });

      await expect(provider.analyze(request)).rejects.toMatchObject({
        code: "PROVIDER_ERROR",
        httpStatus: undefined,
      });
    },
  );

  it("handles errors without HTTP status metadata", async () => {
    const provider = createFailingProvider(
      new Error("Unexpected provider error"),
    );

    await expect(provider.analyze(request)).rejects.toMatchObject({
      code: "PROVIDER_ERROR",
      httpStatus: undefined,
    });
  });

  it("does not expose the original provider error message", async () => {
    const provider = createFailingProvider({
      status: 503,
      message: "Sensitive information: secret-api-key",
    });

    await expect(provider.analyze(request)).rejects.toMatchObject({
      code: "SERVICE_UNAVAILABLE",
      message: "The AI provider is temporarily unavailable.",
      httpStatus: 503,
    });
  });

  it("preserves connection error classification", async () => {
    const provider = createFailingProvider(new TypeError("fetch failed"));

    await expect(provider.analyze(request)).rejects.toMatchObject({
      code: "CONNECTION_ERROR",
      httpStatus: undefined,
    });
  });
});
