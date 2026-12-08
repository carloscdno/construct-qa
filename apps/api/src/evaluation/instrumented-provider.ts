import { AIProviderError } from "../ai/errors.js";
import type {
  AIProvider,
  AIProviderRequest,
  AIProviderResult,
} from "../ai/types.js";

import type {
  ProviderCallTelemetry,
  ProviderErrorDetails,
} from "./runner-types.js";

function normalizeError(error: unknown): ProviderErrorDetails {
  if (!(error instanceof Error)) {
    return {
      name: "UnknownError",
    };
  }

  const details: ProviderErrorDetails = {
    name: error.name,
  };

  if (
    "code" in error &&
    typeof error.code === "string" &&
    /^[A-Z0-9_]{1,80}$/.test(error.code)
  ) {
    details.code = error.code;
  }

  if (
    error instanceof AIProviderError &&
    typeof error.httpStatus === "number" &&
    Number.isInteger(error.httpStatus) &&
    error.httpStatus >= 400 &&
    error.httpStatus <= 599
  ) {
    details.httpStatus = error.httpStatus;
  }

  return details;
}
export class InstrumentedAIProvider implements AIProvider {
  private readonly calls: ProviderCallTelemetry[] = [];

  constructor(
    private readonly provider: AIProvider,
    private readonly now: () => number = () => performance.now(),
  ) {}

  async analyze(request: AIProviderRequest): Promise<AIProviderResult> {
    const startedAt = this.now();

    try {
      const result = await this.provider.analyze(request);

      this.calls.push({
        status: "COMPLETED",
        durationMs: this.now() - startedAt,
        model: result.model,
        usage: result.usage ? { ...result.usage } : undefined,
        rawOutput: result.output,
      });

      return result;
    } catch (error: unknown) {
      this.calls.push({
        status: "FAILED",
        durationMs: this.now() - startedAt,
        error: normalizeError(error),
      });

      throw error;
    }
  }

  getCalls(): ProviderCallTelemetry[] {
    return [...this.calls];
  }
}
