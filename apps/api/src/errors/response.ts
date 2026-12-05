import { ApiErrorResponseSchema } from "@constructqa/shared";
import type {
  ApiErrorCode,
  ApiErrorDetail,
  ApiErrorResponse,
} from "@constructqa/shared";

export function createApiError(
  code: ApiErrorCode,
  message: string,
  details?: ApiErrorDetail[],
): ApiErrorResponse {
  return ApiErrorResponseSchema.parse({
    error: {
      code,
      message,
      ...(details === undefined ? {} : { details }),
    },
  });
}
