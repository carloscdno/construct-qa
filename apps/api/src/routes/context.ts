import type { FastifyInstance } from "fastify";
import { ProjectContextSchema, type ProjectDataset } from "@constructqa/shared";

interface ContextRouteOptions {
  dataset: ProjectDataset;
}

export function registerContextRoutes(
  app: FastifyInstance,
  options: ContextRouteOptions,
): void {
  app.get("/api/context", async (_request, reply) => {
    const payload = ProjectContextSchema.parse({
      projects: options.dataset.projects,
      locations: options.dataset.locations,
      documents: options.dataset.documents,
    });

    return reply.code(200).send(payload);
  });
}
