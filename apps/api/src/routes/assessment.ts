import type { FastifyInstance } from "fastify";
import {
  AssessmentQuerySchema,
  IssueDraftSchema,
  type ProjectDataset,
} from "@constructqa/shared";
import type { AIProvider } from "../ai/types.js";
import { createApiError } from "../errors/response.js";
import type { assessIssue } from "../validation/engine.js";
import type { assessIssueHybrid } from "../validation/hybrid-engine.js";

interface AssessmentRouteOptions {
  dataset: ProjectDataset;
  assessmentEngine: typeof assessIssue;
  hybridAssessmentEngine: typeof assessIssueHybrid;
  aiProvider?: AIProvider;
}

export function registerAssessmentRoutes(
  app: FastifyInstance,
  options: AssessmentRouteOptions,
): void {
  app.post("/api/assessments", async (request, reply) => {
    const contentType = request.headers["content-type"]
      ?.split(";")[0]
      ?.trim()
      .toLowerCase();

    if (contentType !== undefined && contentType !== "application/json") {
      return reply
        .code(415)
        .send(
          createApiError(
            "UNSUPPORTED_MEDIA_TYPE",
            "Content-Type must be application/json.",
          ),
        );
    }

    const query = AssessmentQuerySchema.safeParse(request.query);

    if (!query.success) {
      return reply.code(400).send(
        createApiError(
          "INVALID_REQUEST",
          "Invalid assessment query parameters.",
          query.error.issues.map((issue) => ({
            path: ["query", ...issue.path.map(String)].join("."),
            message: issue.message,
          })),
        ),
      );
    }

    const parsed = IssueDraftSchema.safeParse(request.body);

    if (!parsed.success) {
      return reply.code(400).send(
        createApiError(
          "INVALID_REQUEST",
          "Invalid assessment request.",
          parsed.error.issues.map((issue) => ({
            path: issue.path.map(String).join(".") || "$",
            message: issue.message,
          })),
        ),
      );
    }

    const context = {
      draft: parsed.data,
      dataset: options.dataset,
    };

    if (!query.data.enableAI) {
      const result = options.assessmentEngine(context);

      return reply.code(200).send(result);
    }

    const result = await options.hybridAssessmentEngine(context, {
      enableAI: true,
      provider: options.aiProvider,
    });

    return reply.code(200).send(result);
  });
}
