export interface GeminiConfig {
  apiKey: string;
  model: string;
  timeoutMs: number;
  maxOutputTokens: number;
}

function readPositiveInteger(
  value: string | undefined,
  defaultValue: number,
  variableName: string,
  maximum: number,
): number {
  const parsed = value === undefined ? defaultValue : Number(value);

  if (!Number.isInteger(parsed) || parsed < 1 || parsed > maximum) {
    throw new Error(
      `${variableName} must be an integer between 1 and ${maximum}.`,
    );
  }

  return parsed;
}

export function loadGeminiConfig(
  env: NodeJS.ProcessEnv = process.env,
): GeminiConfig {
  const apiKey = env.GEMINI_API_KEY?.trim();

  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is required.");
  }

  const model = (env.GEMINI_MODEL ?? "gemini-3.5-flash-lite").trim();

  if (!model) {
    throw new Error("GEMINI_MODEL must not be empty.");
  }

  return {
    apiKey,
    model,
    timeoutMs: readPositiveInteger(
      env.GEMINI_TIMEOUT_MS,
      30000,
      "GEMINI_TIMEOUT_MS",
      120000,
    ),
    maxOutputTokens: readPositiveInteger(
      env.GEMINI_MAX_OUTPUT_TOKENS,
      8192,
      "GEMINI_MAX_OUTPUT_TOKENS",
      16384,
    ),
  };
}
