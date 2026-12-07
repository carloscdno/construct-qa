import { describe, expect, it } from "vitest";
import { createAIProvider } from "../../src/ai/provider-factory.js";
import { GeminiProvider } from "../../src/ai/providers/gemini.js";

const validEnvironment = {
  AI_PROVIDER: "gemini",
  GEMINI_API_KEY: "test-api-key",
  GEMINI_MODEL: "test-model",
  GEMINI_TIMEOUT_MS: "30000",
  GEMINI_MAX_OUTPUT_TOKENS: "8192",
};

describe("createAIProvider", () => {
  it("should disable AI when no provider is configured", () => {
    expect(createAIProvider({})).toBeUndefined();
  });

  it("should disable AI for the none provider", () => {
    expect(
      createAIProvider({
        AI_PROVIDER: "none",
      }),
    ).toBeUndefined();
  });

  it("should disable AI for an empty provider value", () => {
    expect(
      createAIProvider({
        AI_PROVIDER: "",
      }),
    ).toBeUndefined();
  });

  it("should not enable AI merely because Gemini credentials exist", () => {
    expect(
      createAIProvider({
        GEMINI_API_KEY: "test-api-key",
        GEMINI_MODEL: "test-model",
      }),
    ).toBeUndefined();
  });

  it("should create a Gemini provider when explicitly configured", () => {
    expect(createAIProvider(validEnvironment)).toBeInstanceOf(GeminiProvider);
  });

  it("should normalize surrounding whitespace", () => {
    expect(
      createAIProvider({
        ...validEnvironment,
        AI_PROVIDER: " gemini ",
      }),
    ).toBeInstanceOf(GeminiProvider);
  });

  it.each(["openai", "unknown", "GEMINI"])(
    "should reject unsupported provider: %s",
    (provider) => {
      expect(() =>
        createAIProvider({
          AI_PROVIDER: provider,
        }),
      ).toThrow("Unsupported AI provider.");
    },
  );

  it("should reject missing Gemini credentials", () => {
    expect(() =>
      createAIProvider({
        ...validEnvironment,
        GEMINI_API_KEY: "",
      }),
    ).toThrow();
  });

  it("should reject missing Gemini model configuration", () => {
    expect(() =>
      createAIProvider({
        ...validEnvironment,
        GEMINI_MODEL: "",
      }),
    ).toThrow();
  });

  it("should reject invalid Gemini timeout configuration", () => {
    expect(() =>
      createAIProvider({
        ...validEnvironment,
        GEMINI_TIMEOUT_MS: "-1",
      }),
    ).toThrow();
  });

  it("should reject invalid output token configuration", () => {
    expect(() =>
      createAIProvider({
        ...validEnvironment,
        GEMINI_MAX_OUTPUT_TOKENS: "0",
      }),
    ).toThrow();
  });
});
