import { GoogleGenAI, type GenerateContentParameters } from "@google/genai";
import type { GeminiConfig } from "../config.js";
import type {
  AIProvider,
  AIProviderRequest,
  AIProviderResult,
} from "../types.js";
import { AIProviderError } from "../errors.js";
import { buildAnalysisPrompt } from "../prompt-builder.js";
import { GEMINI_RESPONSE_SCHEMA } from "./gemini-schema.js";

export interface GeminiResponse {
  text?: string;
  modelVersion?: string;
  candidates?: {
    finishReason?: string;
  }[];
  promptFeedback?: {
    blockReason?: string;
  };
  usageMetadata?: {
    promptTokenCount?: number;
    candidatesTokenCount?: number;
    thoughtsTokenCount?: number;
  };
}

export const GEMINI_TEMPERATURE = 0.2;
export interface GeminiClient {
  generateContent(request: GenerateContentParameters): Promise<GeminiResponse>;
}

const BLOCKED_FINISH_REASONS = new Set([
  "SAFETY",
  "BLOCKLIST",
  "PROHIBITED_CONTENT",
  "RECITATION",
  "SPII",
]);

function createGeminiClient(config: GeminiConfig): GeminiClient {
  const client = new GoogleGenAI({
    apiKey: config.apiKey,
    vertexai: false,
  });

  return {
    generateContent: (request) => client.models.generateContent(request),
  };
}

function extractHttpStatus(error: unknown): number | undefined {
  if (typeof error !== "object" || error === null || !("status" in error)) {
    return undefined;
  }

  const status = error.status;

  if (
    typeof status !== "number" ||
    !Number.isInteger(status) ||
    status < 400 ||
    status > 599
  ) {
    return undefined;
  }

  return status;
}

function normalizeProviderError(error: unknown): AIProviderError {
  if (error instanceof AIProviderError) {
    return error;
  }

  const status = extractHttpStatus(error);

  const invalidApiKey =
    status === 400 &&
    typeof error === "object" &&
    error !== null &&
    "message" in error &&
    typeof error.message === "string" &&
    error.message.includes("API_KEY_INVALID");

  if (status === 401 || status === 403 || invalidApiKey) {
    return new AIProviderError(
      "AUTHENTICATION_ERROR",
      "AI provider authentication or authorization failed.",
      status,
    );
  }

  if (status === 429) {
    return new AIProviderError(
      "RATE_LIMIT",
      "The AI provider request limit was exceeded.",
      status,
    );
  }

  if (status === 408 || status === 504) {
    return new AIProviderError(
      "TIMEOUT",
      "The AI provider request timed out.",
      status,
    );
  }

  if (status === 503) {
    return new AIProviderError(
      "SERVICE_UNAVAILABLE",
      "The AI provider is temporarily unavailable.",
      status,
    );
  }

  if (
    error instanceof TypeError &&
    error.message.toLowerCase().includes("fetch failed")
  ) {
    return new AIProviderError(
      "CONNECTION_ERROR",
      "Unable to connect to the AI provider.",
      status,
    );
  }

  return new AIProviderError(
    "PROVIDER_ERROR",
    "The AI provider could not process the request.",
    status,
  );
}

function parseProviderResponse(
  response: GeminiResponse,
  configuredModel: string,
): AIProviderResult {
  const blockReason = response.promptFeedback?.blockReason;

  if (blockReason && blockReason !== "BLOCK_REASON_UNSPECIFIED") {
    throw new AIProviderError(
      "REFUSED_RESPONSE",
      "The AI provider blocked the analysis prompt.",
    );
  }

  const candidate = response.candidates?.[0];

  if (!candidate) {
    throw new AIProviderError(
      "EMPTY_RESPONSE",
      "The AI provider returned no candidates.",
    );
  }

  const finishReason = candidate.finishReason;

  if (finishReason && BLOCKED_FINISH_REASONS.has(finishReason)) {
    throw new AIProviderError(
      "REFUSED_RESPONSE",
      "The AI provider blocked the generated analysis.",
    );
  }

  if (finishReason !== "STOP") {
    throw new AIProviderError(
      "INCOMPLETE_RESPONSE",
      "The AI provider did not complete the analysis.",
    );
  }

  const text = response.text?.trim();

  if (!text) {
    throw new AIProviderError(
      "EMPTY_RESPONSE",
      "The AI provider returned no analysis.",
    );
  }

  let output: unknown;

  try {
    output = JSON.parse(text);
  } catch {
    throw new AIProviderError(
      "INVALID_JSON",
      "The AI provider returned invalid JSON.",
    );
  }

  const usage = response.usageMetadata;

  const inputTokens = usage?.promptTokenCount;
  const candidateTokens = usage?.candidatesTokenCount;

  return {
    model: response.modelVersion || configuredModel,
    output,
    ...(inputTokens !== undefined && candidateTokens !== undefined
      ? {
          usage: {
            inputTokens,
            outputTokens: candidateTokens + (usage?.thoughtsTokenCount ?? 0),
          },
        }
      : {}),
  };
}

function buildGeminiRequest(
  context: AIProviderRequest["context"],
  config: GeminiConfig,
  signal: AbortSignal,
): GenerateContentParameters {
  const prompt = buildAnalysisPrompt(context);

  const systemMessage = prompt.messages.find(
    (message) => message.role === "system",
  );

  const userMessage = prompt.messages.find(
    (message) => message.role === "user",
  );

  if (!systemMessage || !userMessage) {
    throw new AIProviderError(
      "PROVIDER_ERROR",
      "The analysis prompt is incomplete.",
    );
  }

  return {
    model: config.model,
    contents: userMessage.content,
    config: {
      systemInstruction: systemMessage.content,
      responseMimeType: "application/json",
      responseJsonSchema: GEMINI_RESPONSE_SCHEMA,
      temperature: GEMINI_TEMPERATURE,
      maxOutputTokens: config.maxOutputTokens,
      candidateCount: 1,
      abortSignal: signal,
      httpOptions: {
        retryOptions: {
          attempts: 1,
        },
      },
    },
  };
}

export class GeminiProvider implements AIProvider {
  private readonly client: GeminiClient;

  constructor(
    private readonly config: GeminiConfig,
    client?: GeminiClient,
  ) {
    this.client = client ?? createGeminiClient(config);
  }

  async analyze(request: AIProviderRequest): Promise<AIProviderResult> {
    if (request.signal?.aborted) {
      throw new AIProviderError("CANCELLED", "AI analysis was cancelled.");
    }

    const controller = new AbortController();

    const parameters = buildGeminiRequest(
      request.context,
      this.config,
      controller.signal,
    );

    let timeout: ReturnType<typeof setTimeout> | undefined;
    let cancelRequest: (() => void) | undefined;

    const interruption = new Promise<never>((_, reject) => {
      cancelRequest = () => {
        reject(new AIProviderError("CANCELLED", "AI analysis was cancelled."));

        controller.abort();
      };

      request.signal?.addEventListener("abort", cancelRequest, { once: true });

      timeout = setTimeout(() => {
        reject(
          new AIProviderError("TIMEOUT", "The AI provider request timed out."),
        );

        controller.abort();
      }, this.config.timeoutMs);
    });

    try {
      const response = await Promise.race([
        Promise.resolve().then(() => this.client.generateContent(parameters)),
        interruption,
      ]);

      return parseProviderResponse(response, this.config.model);
    } catch (error) {
      throw normalizeProviderError(error);
    } finally {
      clearTimeout(timeout);

      if (cancelRequest) {
        request.signal?.removeEventListener("abort", cancelRequest);
      }
    }
  }
}
