import { describe, expect, it } from "vitest";
import { loadGeminiConfig } from "../../src/ai/config.js";

const validEnv = {
  GEMINI_API_KEY: "synthetic-test-key",
};

describe("loadGeminiConfig", () => {
  it("should load default configuration", () => {
    expect(loadGeminiConfig(validEnv)).toEqual({
      apiKey: "synthetic-test-key",
      model: "gemini-3.5-flash-lite",
      timeoutMs: 30000,
      maxOutputTokens: 8192,
    });
  });

  it("should load custom configuration", () => {
    expect(
      loadGeminiConfig({
        ...validEnv,
        GEMINI_MODEL: "custom-model",
        GEMINI_TIMEOUT_MS: "15000",
        GEMINI_MAX_OUTPUT_TOKENS: "2048",
      }),
    ).toEqual({
      apiKey: "synthetic-test-key",
      model: "custom-model",
      timeoutMs: 15000,
      maxOutputTokens: 2048,
    });
  });

  it.each([undefined, "", "   "])(
    "should reject missing or blank API key: %s",
    (apiKey) => {
      expect(() =>
        loadGeminiConfig({
          GEMINI_API_KEY: apiKey,
        }),
      ).toThrow("GEMINI_API_KEY");
    },
  );

  it("should reject a blank model name", () => {
    expect(() =>
      loadGeminiConfig({
        ...validEnv,
        GEMINI_MODEL: "   ",
      }),
    ).toThrow("GEMINI_MODEL");
  });

  it.each(["0", "-1", "abc", "1.5", "120001"])(
    "should reject invalid timeout: %s",
    (timeout) => {
      expect(() =>
        loadGeminiConfig({
          ...validEnv,
          GEMINI_TIMEOUT_MS: timeout,
        }),
      ).toThrow("GEMINI_TIMEOUT_MS");
    },
  );

  it.each(["0", "-1", "abc", "1.5", "16385"])(
    "should reject invalid output token limit: %s",
    (limit) => {
      expect(() =>
        loadGeminiConfig({
          ...validEnv,
          GEMINI_MAX_OUTPUT_TOKENS: limit,
        }),
      ).toThrow("GEMINI_MAX_OUTPUT_TOKENS");
    },
  );

  it("should trim configuration strings", () => {
    const config = loadGeminiConfig({
      GEMINI_API_KEY: "  synthetic-test-key  ",
      GEMINI_MODEL: "  custom-model  ",
    });

    expect(config.apiKey).toBe("synthetic-test-key");
    expect(config.model).toBe("custom-model");
  });

  it("should not modify the supplied environment", () => {
    const env = { ...validEnv };
    const original = { ...env };

    loadGeminiConfig(env);

    expect(env).toEqual(original);
  });
});
