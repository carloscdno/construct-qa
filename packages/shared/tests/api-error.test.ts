import { describe, expect, it } from "vitest";
import { ApiErrorResponseSchema } from "../src/schemas/api-error.js";

const validError = {
  error: {
    code: "INVALID_REQUEST",
    message: "The request is invalid.",
    details: [
      {
        path: "title",
        message: "Expected a string.",
      },
    ],
  },
};

describe("ApiErrorResponseSchema", () => {
  it("should accept a valid error response", () => {
    expect(ApiErrorResponseSchema.safeParse(validError).success).toBe(true);
  });

  it("should accept an error without details", () => {
    expect(
      ApiErrorResponseSchema.safeParse({
        error: {
          code: "INTERNAL_ERROR",
          message: "An unexpected error occurred.",
        },
      }).success,
    ).toBe(true);
  });

  it("should accept RATE_LIMITED error code without details", () => {
    expect(
      ApiErrorResponseSchema.safeParse({
        error: {
          code: "RATE_LIMITED",
          message: "Too many assessment requests. Please retry later.",
        },
      }).success,
    ).toBe(true);
  });

  it("should reject an unsupported error code", () => {
    expect(
      ApiErrorResponseSchema.safeParse({
        error: {
          ...validError.error,
          code: "UNKNOWN_ERROR",
        },
      }).success,
    ).toBe(false);
  });

  it("should reject a missing error message", () => {
    expect(
      ApiErrorResponseSchema.safeParse({
        error: {
          code: "INVALID_REQUEST",
        },
      }).success,
    ).toBe(false);
  });

  it("should reject an empty error message", () => {
    expect(
      ApiErrorResponseSchema.safeParse({
        error: {
          ...validError.error,
          message: "",
        },
      }).success,
    ).toBe(false);
  });

  it("should reject invalid error details", () => {
    expect(
      ApiErrorResponseSchema.safeParse({
        error: {
          ...validError.error,
          details: [
            {
              path: 123,
              message: "Invalid field.",
            },
          ],
        },
      }).success,
    ).toBe(false);
  });

  it("should reject unexpected properties", () => {
    expect(
      ApiErrorResponseSchema.safeParse({
        ...validError,
        stack: "Internal stack trace",
      }).success,
    ).toBe(false);
  });

  it("should accept nested field paths", () => {
    expect(
      ApiErrorResponseSchema.safeParse({
        error: {
          ...validError.error,
          details: [
            {
              path: "evidence.0.fileName",
              message: "Expected a string.",
            },
          ],
        },
      }).success,
    ).toBe(true);
  });
});
