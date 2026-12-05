import Fastify from "fastify";
import type { ProjectDataset } from "@constructqa/shared";
import { loadDataset } from "./data/dataset.js";
import { assessIssue } from "./validation/engine.js";
import { registerAssessmentRoutes } from "./routes/assessment.js";
import { registerErrorHandlers } from "./errors/handler.js";

export interface AppOptions {
  dataset?: ProjectDataset;
  assessmentEngine?: typeof assessIssue;
  logger?: boolean;
}

export function buildApp(options: AppOptions = {}) {
  const dataset = options.dataset ?? loadDataset();

  const assessmentEngine = options.assessmentEngine ?? assessIssue;

  const app = Fastify({
    logger: options.logger ?? false,
    bodyLimit: 64 * 1024,
  });

  registerErrorHandlers(app);

  app.get("/api/health", async () => ({
    status: "ok",
    service: "constructqa-api",
  }));

  registerAssessmentRoutes(app, {
    dataset,
    assessmentEngine,
  });

  return app;
}
