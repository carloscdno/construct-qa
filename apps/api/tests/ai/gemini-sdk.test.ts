import { beforeEach, describe, expect, it, vi } from "vitest";

import type { GeminiConfig } from "../../src/ai/config.js";
import type { AIAnalysisContext } from "../../src/ai/types.js";

import { GeminiProvider } from "../../src/ai/providers/gemini.js";

const mocks = vi.hoisted(() => ({
  generateContent: vi.fn(),
  constructor: vi.fn(),
}));

vi.mock("@google/genai", () => ({
  GoogleGenAI: class {
    constructor(options: unknown) {
      mocks.constructor(options);
    }

    models = {
      generateContent: mocks.generateContent,
    };
  },
}));

const config: GeminiConfig = {
  apiKey: "test-api-key",
  model: "test-model",
  timeoutMs: 1000,
  maxOutputTokens: 8192,
};

const context: AIAnalysisContext = {
  projectId: "PRJ-001",
  title: "Damaged bedroom door",
  description: "The bedroom door in Unit 301 has scratches.",
  discipline: "ARCHITECTURAL",
  locationId: "LOC-001",
  historicalIssues: [],
};

describe("Gemini SDK integration", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it("should initialize the SDK with the configured credentials", () => {
    new GeminiProvider(config);

    expect(mocks.constructor).toHaveBeenCalledExactlyOnceWith({
      apiKey: "test-api-key",
      vertexai: false,
    });
  });

  it("should delegate analysis requests to the Gemini SDK", async () => {
    const output = {
      extractedDetails: {
        affectedComponent: "bedroom door",
        observedCondition: "scratches",
        reportedLocation: "Unit 301",
      },
      observations: [],
    };

    mocks.generateContent.mockResolvedValue({
      text: JSON.stringify(output),
      candidates: [{ finishReason: "STOP" }],
      modelVersion: "test-model-version",
      usageMetadata: {
        promptTokenCount: 100,
        candidatesTokenCount: 50,
        thoughtsTokenCount: 20,
      },
    });

    const provider = new GeminiProvider(config);

    const result = await provider.analyze({ context });

    expect(mocks.generateContent).toHaveBeenCalledTimes(1);

    expect(mocks.generateContent).toHaveBeenCalledWith(
      expect.objectContaining({
        model: "test-model",
        contents: expect.any(String),
        config: expect.objectContaining({
          systemInstruction: expect.any(String),
          responseMimeType: "application/json",
          temperature: 0.2,
          maxOutputTokens: 8192,
          candidateCount: 1,
        }),
      }),
    );

    expect(result).toEqual({
      model: "test-model-version",
      output,
      usage: {
        inputTokens: 100,
        outputTokens: 70,
      },
    });
  });
});
