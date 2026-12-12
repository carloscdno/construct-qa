import path from "node:path";
import type { FastifyInstance } from "fastify";
import type { ApiErrorCode } from "@constructqa/shared";
import { createApiError } from "./response.js";

export interface ErrorHandlerOptions {
  serveSpaIndex?: boolean;
}

interface HttpErrorDefinition {
  statusCode: number;
  code: ApiErrorCode;
  message: string;
}

const knownErrors = new Map<string, HttpErrorDefinition>([
  [
    "FST_ERR_CTP_INVALID_JSON_BODY",
    {
      statusCode: 400,
      code: "MALFORMED_JSON",
      message: "The request body contains malformed JSON.",
    },
  ],
  [
    "FST_ERR_CTP_EMPTY_JSON_BODY",
    {
      statusCode: 400,
      code: "INVALID_REQUEST",
      message: "The request body is missing or invalid.",
    },
  ],
  [
    "FST_ERR_CTP_INVALID_CONTENT_LENGTH",
    {
      statusCode: 400,
      code: "INVALID_REQUEST",
      message: "The request body is missing or invalid.",
    },
  ],
  [
    "FST_ERR_CTP_BODY_TOO_LARGE",
    {
      statusCode: 413,
      code: "PAYLOAD_TOO_LARGE",
      message: "The request body exceeds the allowed size.",
    },
  ],
  [
    "FST_ERR_CTP_INVALID_MEDIA_TYPE",
    {
      statusCode: 415,
      code: "UNSUPPORTED_MEDIA_TYPE",
      message: "The request content type is not supported.",
    },
  ],
]);

function getErrorCode(error: unknown): string | undefined {
  if (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    typeof error.code === "string"
  ) {
    return error.code;
  }

  return undefined;
}

function isApiPath(pathname: string): boolean {
  return pathname === "/api" || pathname.startsWith("/api/");
}

function isStaticAssetPath(pathname: string): boolean {
  if (pathname.startsWith("/assets/")) {
    return true;
  }

  const baseName = path.posix.basename(pathname);
  return baseName.includes(".");
}

export function registerErrorHandlers(
  app: FastifyInstance,
  options: ErrorHandlerOptions = {},
): void {
  app.setErrorHandler((error, request, reply) => {
    const definition = knownErrors.get(getErrorCode(error) ?? "");

    if (definition) {
      return reply
        .code(definition.statusCode)
        .send(createApiError(definition.code, definition.message));
    }

    request.log.error({ err: error }, "Unexpected request processing failure");

    return reply
      .code(500)
      .send(createApiError("INTERNAL_ERROR", "An unexpected error occurred."));
  });

  app.setNotFoundHandler((request, reply) => {
    const pathname = request.url.split("?")[0] ?? "/";

    if (isApiPath(pathname)) {
      return reply
        .code(404)
        .send(
          createApiError("NOT_FOUND", "The requested endpoint was not found."),
        );
    }

    if (
      options.serveSpaIndex &&
      (request.method === "GET" || request.method === "HEAD")
    ) {
      if (isStaticAssetPath(pathname)) {
        return reply
          .code(404)
          .type("text/plain; charset=utf-8")
          .send("Not Found");
      }

      return reply.sendFile("index.html");
    }

    return reply
      .code(404)
      .send(
        createApiError("NOT_FOUND", "The requested endpoint was not found."),
      );
  });
}
