import { loadGeminiConfig } from "./config.js";
import { GeminiProvider } from "./providers/gemini.js";
import type { AIProvider } from "./types.js";

export function createAIProvider(
  env: NodeJS.ProcessEnv = process.env,
): AIProvider | undefined {
  const provider = env.AI_PROVIDER?.trim() || "none";

  switch (provider) {
    case "none":
      return undefined;

    case "gemini":
      return new GeminiProvider(loadGeminiConfig(env));

    default:
      throw new Error("Unsupported AI provider.");
  }
}
