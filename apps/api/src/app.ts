import Fastify from "fastify";
import type { ProjectDataset } from "@constructqa/shared";
import type { AIProvider } from "./ai/types.js";
import { loadDataset } from "./data/dataset.js";
import { registerErrorHandlers } from "./errors/handler.js";
import { registerAssessmentRoutes } from "./routes/assessment.js";
import { registerContextRoutes } from "./routes/context.js";
import { assessIssue } from "./validation/engine.js";
import { assessIssueHybrid } from "./validation/hybrid-engine.js";

export interface AppOptions {
  dataset?: ProjectDataset;
  assessmentEngine?: typeof assessIssue;
  hybridAssessmentEngine?: typeof assessIssueHybrid;
  aiProvider?: AIProvider;
  logger?: boolean;
}

export function buildApp(options: AppOptions = {}) {
  const dataset = options.dataset ?? loadDataset();

  const assessmentEngine = options.assessmentEngine ?? assessIssue;

  const hybridAssessmentEngine =
    options.hybridAssessmentEngine ?? assessIssueHybrid;

  const app = Fastify({
    logger: options.logger ?? false,
    bodyLimit: 64 * 1024,
  });

  registerErrorHandlers(app);

  app.get("/api/health", async () => ({
    status: "ok",
    service: "constructqa-api",
  }));

  registerContextRoutes(app, {
    dataset,
  });

  registerAssessmentRoutes(app, {
    dataset,
    assessmentEngine,
    hybridAssessmentEngine,
    aiProvider: options.aiProvider,
  });

  return app;
}
