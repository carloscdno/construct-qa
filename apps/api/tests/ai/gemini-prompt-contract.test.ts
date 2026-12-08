import { beforeEach, describe, expect, it, vi } from "vitest";

import type { GeminiConfig } from "../../src/ai/config.js";
import type { AIAnalysisContext, AIPrompt } from "../../src/ai/types.js";

import {
  GeminiProvider,
  type GeminiClient,
} from "../../src/ai/providers/gemini.js";

import { buildAnalysisPrompt } from "../../src/ai/prompt-builder.js";

vi.mock("../../src/ai/prompt-builder.js", () => ({
  buildAnalysisPrompt: vi.fn(),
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
  description: "The bedroom door has scratches.",
  discipline: "ARCHITECTURAL",
  locationId: "LOC-001",
  historicalIssues: [],
};

describe("Gemini prompt contract", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  const cases: {
    name: string;
    messages: AIPrompt["messages"];
  }[] = [
    {
      name: "missing system message",
      messages: [
        {
          role: "user",
          content: "Analyze the issue.",
        },
      ],
    },
    {
      name: "missing user message",
      messages: [
        {
          role: "system",
          content: "You are an issue analysis assistant.",
        },
      ],
    },
    {
      name: "missing both messages",
      messages: [],
    },
  ];

  it.each(cases)("should reject a prompt with $name", async ({ messages }) => {
    vi.mocked(buildAnalysisPrompt).mockReturnValue({
      version: "1.0.0",
      messages,
    });

    const generateContent = vi.fn();

    const client: GeminiClient = {
      generateContent,
    };

    const provider = new GeminiProvider(config, client);

    await expect(provider.analyze({ context })).rejects.toMatchObject({
      code: "PROVIDER_ERROR",
      message: "The analysis prompt is incomplete.",
    });

    expect(generateContent).not.toHaveBeenCalled();
  });
});
