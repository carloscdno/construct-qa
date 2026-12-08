import { describe, expect, it, vi } from "vitest";
import type { GenerateContentParameters } from "@google/genai";
import { AIResponseSchema } from "@constructqa/shared";
import {
  GeminiProvider,
  type GeminiClient,
  type GeminiResponse,
} from "../../src/ai/providers/gemini.js";
import { AIProviderError } from "../../src/ai/errors.js";
import { GEMINI_RESPONSE_SCHEMA } from "../../src/ai/providers/gemini-schema.js";
import { ISSUE_ANALYSIS_SYSTEM_PROMPT } from "../../src/ai/prompts/issue-analysis.js";
import type { GeminiConfig } from "../../src/ai/config.js";
import type { AIAnalysisContext } from "../../src/ai/types.js";

const config: GeminiConfig = {
  apiKey: "synthetic-test-key",
  model: "gemini-3.5-flash-lite",
  timeoutMs: 30000,
  maxOutputTokens: 8192,
};

const context: AIAnalysisContext = {
  projectId: "PRJ-001",
  title: "Water leakage below bathroom sink",
  description: "Water is dripping from the pipe connection.",
  discipline: "PLUMBING",
  locationId: "LOC-001",
  historicalIssues: [],
};

const validOutput = {
  extractedDetails: {
    affectedComponent: "pipe connection",
    observedCondition: "Water is dripping",
    reportedLocation: "below bathroom sink",
  },
  observations: [],
};

function createResponse(
  overrides: Partial<GeminiResponse> = {},
): GeminiResponse {
  return {
    text: JSON.stringify(validOutput),
    modelVersion: config.model,
    candidates: [
      {
        finishReason: "STOP",
      },
    ],
    usageMetadata: {
      promptTokenCount: 1000,
      candidatesTokenCount: 100,
    },
    ...overrides,
  };
}

function setup(response = createResponse(), customConfig = config) {
  const generateContent =
    vi.fn<(request: GenerateContentParameters) => Promise<GeminiResponse>>();

  generateContent.mockResolvedValue(response);

  const client: GeminiClient = {
    generateContent,
  };

  const provider = new GeminiProvider(customConfig, client);

  return { provider, generateContent };
}

describe("GeminiProvider", () => {
  describe("successful responses", () => {
    it("should return parsed JSON output", async () => {
      const { provider } = setup();

      const result = await provider.analyze({ context });

      expect(result.output).toEqual(validOutput);
      expect(AIResponseSchema.safeParse(result.output).success).toBe(true);
    });

    it("should return the actual response model", async () => {
      const { provider } = setup(
        createResponse({
          modelVersion: "actual-model-version",
        }),
      );

      const result = await provider.analyze({ context });

      expect(result.model).toBe("actual-model-version");
    });

    it("should fall back to the configured model", async () => {
      const { provider } = setup(createResponse({ modelVersion: undefined }));

      const result = await provider.analyze({ context });

      expect(result.model).toBe(config.model);
    });

    it("should return token usage", async () => {
      const { provider } = setup();

      const result = await provider.analyze({ context });

      expect(result.usage).toEqual({
        inputTokens: 1000,
        outputTokens: 100,
      });
    });

    it("should include thinking tokens in output usage", async () => {
      const { provider } = setup(
        createResponse({
          usageMetadata: {
            promptTokenCount: 1000,
            candidatesTokenCount: 100,
            thoughtsTokenCount: 50,
          },
        }),
      );

      const result = await provider.analyze({ context });

      expect(result.usage).toEqual({
        inputTokens: 1000,
        outputTokens: 150,
      });
    });

    it("should support missing usage metadata", async () => {
      const { provider } = setup(createResponse({ usageMetadata: undefined }));

      const result = await provider.analyze({ context });

      expect(result).not.toHaveProperty("usage");
    });

    it("should omit incomplete usage metadata", async () => {
      const { provider } = setup(
        createResponse({
          usageMetadata: {
            promptTokenCount: 1000,
          },
        }),
      );

      const result = await provider.analyze({ context });

      expect(result).not.toHaveProperty("usage");
    });

    it("should leave application schema validation to the application", async () => {
      const invalidOutput = { unexpected: true };

      const { provider } = setup(
        createResponse({
          text: JSON.stringify(invalidOutput),
        }),
      );

      const result = await provider.analyze({ context });

      expect(result.output).toEqual(invalidOutput);
      expect(AIResponseSchema.safeParse(result.output).success).toBe(false);
    });
  });

  describe("request construction", () => {
    it("should send the configured model", async () => {
      const { provider, generateContent } = setup();

      await provider.analyze({ context });

      expect(generateContent).toHaveBeenCalledWith(
        expect.objectContaining({
          model: config.model,
        }),
      );
    });

    it("should send system instructions separately", async () => {
      const { provider, generateContent } = setup();

      await provider.analyze({ context });

      expect(generateContent.mock.calls[0]?.[0].config?.systemInstruction).toBe(
        ISSUE_ANALYSIS_SYSTEM_PROMPT,
      );
    });

    it("should send the serialized context as contents", async () => {
      const { provider, generateContent } = setup();

      await provider.analyze({ context });

      expect(generateContent.mock.calls[0]?.[0].contents).toBe(
        JSON.stringify(context),
      );
    });

    it("should request structured JSON output", async () => {
      const { provider, generateContent } = setup();

      await provider.analyze({ context });

      expect(generateContent.mock.calls[0]?.[0].config).toMatchObject({
        responseMimeType: "application/json",
        responseJsonSchema: GEMINI_RESPONSE_SCHEMA,
      });
    });

    it("should send the configured output token limit", async () => {
      const { provider, generateContent } = setup();

      await provider.analyze({ context });

      expect(generateContent.mock.calls[0]?.[0].config?.maxOutputTokens).toBe(
        config.maxOutputTokens,
      );
    });

    it("should configure the initial temperature", async () => {
      const { provider, generateContent } = setup();

      await provider.analyze({ context });

      expect(generateContent.mock.calls[0]?.[0].config?.temperature).toBe(0.2);
    });

    it("should not enable external tools", async () => {
      const { provider, generateContent } = setup();

      await provider.analyze({ context });

      expect(generateContent.mock.calls[0]?.[0].config).not.toHaveProperty(
        "tools",
      );
    });

    it("should not include credentials in generation parameters", async () => {
      const { provider, generateContent } = setup();

      await provider.analyze({ context });

      expect(JSON.stringify(generateContent.mock.calls[0]?.[0])).not.toContain(
        config.apiKey,
      );
    });

    it("should request a single SDK attempt", async () => {
      const { provider, generateContent } = setup();

      await provider.analyze({ context });

      expect(
        generateContent.mock.calls[0]?.[0].config?.httpOptions?.retryOptions
          ?.attempts,
      ).toBe(1);
    });
  });

  describe("response failures", () => {
    it("should reject a blocked prompt", async () => {
      const { provider } = setup(
        createResponse({
          promptFeedback: {
            blockReason: "SAFETY",
          },
          candidates: [],
        }),
      );

      await expect(provider.analyze({ context })).rejects.toMatchObject({
        code: "REFUSED_RESPONSE",
      });
    });

    it.each(["SAFETY", "BLOCKLIST", "PROHIBITED_CONTENT", "RECITATION"])(
      "should reject a blocked generation: %s",
      async (finishReason) => {
        const { provider } = setup(
          createResponse({
            candidates: [{ finishReason }],
          }),
        );

        await expect(provider.analyze({ context })).rejects.toMatchObject({
          code: "REFUSED_RESPONSE",
        });
      },
    );

    it.each(["MAX_TOKENS", "OTHER"])(
      "should reject an incomplete generation: %s",
      async (finishReason) => {
        const { provider } = setup(
          createResponse({
            candidates: [{ finishReason }],
          }),
        );

        await expect(provider.analyze({ context })).rejects.toMatchObject({
          code: "INCOMPLETE_RESPONSE",
        });
      },
    );

    it("should reject missing candidates", async () => {
      const { provider } = setup(createResponse({ candidates: undefined }));

      await expect(provider.analyze({ context })).rejects.toMatchObject({
        code: "EMPTY_RESPONSE",
      });
    });

    it("should reject missing finish reason", async () => {
      const { provider } = setup(createResponse({ candidates: [{}] }));

      await expect(provider.analyze({ context })).rejects.toMatchObject({
        code: "INCOMPLETE_RESPONSE",
      });
    });

    it.each([undefined, "", "   "])(
      "should reject empty output: %s",
      async (text) => {
        const { provider } = setup(createResponse({ text }));

        await expect(provider.analyze({ context })).rejects.toMatchObject({
          code: "EMPTY_RESPONSE",
        });
      },
    );

    it("should reject malformed JSON", async () => {
      const { provider } = setup(
        createResponse({
          text: "{invalid json",
        }),
      );

      await expect(provider.analyze({ context })).rejects.toMatchObject({
        code: "INVALID_JSON",
      });
    });
  });

  describe("provider failures", () => {
    it.each([
      [401, "AUTHENTICATION_ERROR"],
      [403, "AUTHENTICATION_ERROR"],
      [429, "RATE_LIMIT"],
      [408, "TIMEOUT"],
      [504, "TIMEOUT"],
      [400, "PROVIDER_ERROR"],
      [500, "PROVIDER_ERROR"],
      [503, "SERVICE_UNAVAILABLE"],
    ] as const)("should map HTTP %s to %s", async (status, code) => {
      const { provider, generateContent } = setup();

      generateContent.mockRejectedValue({
        status,
        message: "Internal provider details",
      });

      await expect(provider.analyze({ context })).rejects.toMatchObject({
        code,
      });

      expect(generateContent).toHaveBeenCalledTimes(1);
    });

    it("should recognize invalid API keys reported as HTTP 400", async () => {
      const { provider, generateContent } = setup();

      generateContent.mockRejectedValue({
        status: 400,
        message: JSON.stringify({
          error: {
            details: [
              {
                reason: "API_KEY_INVALID",
              },
            ],
          },
        }),
      });

      await expect(provider.analyze({ context })).rejects.toMatchObject({
        code: "AUTHENTICATION_ERROR",
      });
    });

    it("should handle network failures", async () => {
      const { provider, generateContent } = setup();

      generateContent.mockRejectedValue(new TypeError("fetch failed"));

      await expect(provider.analyze({ context })).rejects.toMatchObject({
        code: "CONNECTION_ERROR",
      });
    });

    it("should normalize unexpected errors", async () => {
      const { provider, generateContent } = setup();

      generateContent.mockRejectedValue(new Error("Unexpected failure"));

      await expect(provider.analyze({ context })).rejects.toMatchObject({
        code: "PROVIDER_ERROR",
      });
    });

    it("should reject an already cancelled request", async () => {
      const { provider, generateContent } = setup();

      const controller = new AbortController();
      controller.abort();

      await expect(
        provider.analyze({
          context,
          signal: controller.signal,
        }),
      ).rejects.toMatchObject({
        code: "CANCELLED",
      });

      expect(generateContent).not.toHaveBeenCalled();
    });

    it("should cancel an active request", async () => {
      const { provider, generateContent } = setup();

      generateContent.mockImplementation(() => new Promise(() => {}));

      const controller = new AbortController();

      const pending = provider.analyze({
        context,
        signal: controller.signal,
      });

      const assertion = expect(pending).rejects.toMatchObject({
        code: "CANCELLED",
      });

      controller.abort();

      await assertion;

      expect(
        generateContent.mock.calls[0]?.[0].config?.abortSignal?.aborted,
      ).toBe(true);
    });

    it("should enforce the configured timeout", async () => {
      const { provider, generateContent } = setup(createResponse(), {
        ...config,
        timeoutMs: 10,
      });

      generateContent.mockImplementation(() => new Promise(() => {}));

      await expect(provider.analyze({ context })).rejects.toMatchObject({
        code: "TIMEOUT",
      });

      expect(
        generateContent.mock.calls[0]?.[0].config?.abortSignal?.aborted,
      ).toBe(true);
    });

    it("should not expose raw provider error details", async () => {
      const { provider, generateContent } = setup();

      generateContent.mockRejectedValue({
        status: 500,
        message: "Sensitive synthetic error details",
      });

      const error = await provider
        .analyze({ context })
        .catch((failure: unknown) => failure);

      expect(error).toBeInstanceOf(AIProviderError);

      expect(String(error)).not.toContain("Sensitive synthetic error details");
    });
  });
});
