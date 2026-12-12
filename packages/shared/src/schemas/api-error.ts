import { z } from "zod";

export const ApiErrorCodeSchema = z.enum([
  "INVALID_REQUEST",
  "MALFORMED_JSON",
  "PAYLOAD_TOO_LARGE",
  "UNSUPPORTED_MEDIA_TYPE",
  "RATE_LIMITED",
  "NOT_FOUND",
  "INTERNAL_ERROR",
]);

export const ApiErrorDetailSchema = z.strictObject({
  path: z.string().trim().min(1),
  message: z.string().trim().min(1),
});

export const ApiErrorResponseSchema = z.strictObject({
  error: z.strictObject({
    code: ApiErrorCodeSchema,
    message: z.string().trim().min(1),
    details: z.array(ApiErrorDetailSchema).optional(),
  }),
});

export type ApiErrorCode = z.infer<typeof ApiErrorCodeSchema>;

export type ApiErrorDetail = z.infer<typeof ApiErrorDetailSchema>;

export type ApiErrorResponse = z.infer<typeof ApiErrorResponseSchema>;
