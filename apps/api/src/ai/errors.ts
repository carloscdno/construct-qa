export type AIProviderErrorCode =
  | "AUTHENTICATION_ERROR"
  | "RATE_LIMIT"
  | "TIMEOUT"
  | "CANCELLED"
  | "CONNECTION_ERROR"
  | "PROVIDER_ERROR"
  | "INCOMPLETE_RESPONSE"
  | "REFUSED_RESPONSE"
  | "EMPTY_RESPONSE"
  | "INVALID_JSON";

export class AIProviderError extends Error {
  constructor(
    public readonly code: AIProviderErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "AIProviderError";
  }
}
