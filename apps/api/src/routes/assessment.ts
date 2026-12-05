import type { FastifyInstance } from "fastify";
import { IssueDraftSchema } from "@constructqa/shared";
import type { ProjectDataset } from "@constructqa/shared";
import type { assessIssue } from "../validation/engine.js";
import { createApiError } from "../errors/response.js";

interface AssessmentRouteOptions {
  dataset: ProjectDataset;
  assessmentEngine: typeof assessIssue;
}

export function registerAssessmentRoutes(
  app: FastifyInstance,
  options: AssessmentRouteOptions,
): void {
  const { dataset, assessmentEngine } = options;

  app.post("/api/assessments", async (request, reply) => {
    const contentType = request.headers["content-type"];

    if (
      contentType &&
      contentType.split(";")[0]?.trim().toLowerCase() !== "application/json"
    ) {
      return reply
        .code(415)
        .send(
          createApiError(
            "UNSUPPORTED_MEDIA_TYPE",
            "Content-Type must be application/json.",
          ),
        );
    }

    const parsed = IssueDraftSchema.safeParse(request.body);

    if (!parsed.success) {
      const details = parsed.error.issues.map((issue) => ({
        path: issue.path.map(String).join(".") || "$",
        message: issue.message,
      }));

      return reply
        .code(400)
        .send(
          createApiError(
            "INVALID_REQUEST",
            "The request does not match the expected schema.",
            details,
          ),
        );
    }

    const result = assessmentEngine({
      draft: parsed.data,
      dataset,
    });

    return reply.code(200).send(result);
  });
}
