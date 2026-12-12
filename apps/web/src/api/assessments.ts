import {
  ApiErrorResponseSchema,
  ValidationResultSchema,
} from "@constructqa/shared";
import type {
  ApiErrorCode,
  ApiErrorDetail,
  IssueDraft,
  ValidationResult,
} from "@constructqa/shared";

export class AssessmentApiError extends Error {
  readonly status: number;
  readonly code?: ApiErrorCode;
  readonly details?: readonly ApiErrorDetail[];

  constructor(
    message: string,
    status: number,
    code?: ApiErrorCode,
    details?: readonly ApiErrorDetail[],
  ) {
    super(message);
    this.name = "AssessmentApiError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export interface AssessIssueOptions {
  enableAI: boolean;
  demoAccessCode?: string;
  signal?: AbortSignal;
}

export async function assessIssueDraft(
  draft: IssueDraft,
  options: AssessIssueOptions,
): Promise<ValidationResult> {
  const query = options.enableAI ? "true" : "false";
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  const trimmedCode = options.demoAccessCode?.trim();

  if (options.enableAI && trimmedCode) {
    headers["X-ConstructQA-Demo-Code"] = trimmedCode;
  }

  const response = await fetch(`/api/assessments?enableAI=${query}`, {
    method: "POST",
    headers,
    body: JSON.stringify(draft),
    signal: options.signal,
  });

  if (!response.ok) {
    let errorMessage = `Assessment request failed with HTTP ${response.status}.`;
    let errorCode: ApiErrorCode | undefined;
    let errorDetails: readonly ApiErrorDetail[] | undefined;

    try {
      const errorBody: unknown = await response.json();
      const parsedError = ApiErrorResponseSchema.safeParse(errorBody);

      if (parsedError.success) {
        errorMessage = parsedError.data.error.message;
        errorCode = parsedError.data.error.code;
        errorDetails = parsedError.data.error.details;
      }
    } catch {
      // Fallback to generic HTTP error message when response body is not JSON.
    }

    throw new AssessmentApiError(
      errorMessage,
      response.status,
      errorCode,
      errorDetails,
    );
  }

  const data: unknown = await response.json();
  const parsed = ValidationResultSchema.safeParse(data);

  if (!parsed.success) {
    throw new AssessmentApiError(
      "Received an invalid assessment response from the API.",
      response.status,
    );
  }

  return parsed.data;
}
