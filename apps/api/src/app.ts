import path from "node:path";
import Fastify from "fastify";
import fastifyStatic from "@fastify/static";
import type { ProjectDataset } from "@constructqa/shared";
import type { AIProvider } from "./ai/types.js";
import {
  DEFAULT_AI_SAFEGUARDS,
  DEFAULT_API_RATE_LIMIT,
} from "./config/server-config.js";
import { loadDataset } from "./data/dataset.js";
import { registerErrorHandlers } from "./errors/handler.js";
import { registerAssessmentRoutes } from "./routes/assessment.js";
import { registerContextRoutes } from "./routes/context.js";
import {
  AISafeguardController,
  DEMO_ACCESS_CODE_HEADER,
} from "./security/ai-safeguards.js";
import { InMemoryRateLimiter } from "./security/rate-limiter.js";
import { assessIssue } from "./validation/engine.js";
import { assessIssueHybrid } from "./validation/hybrid-engine.js";

export interface AppOptions {
  dataset?: ProjectDataset;
  assessmentEngine?: typeof assessIssue;
  hybridAssessmentEngine?: typeof assessIssueHybrid;
  aiProvider?: AIProvider;
  logger?: boolean;
  trustProxy?: boolean | number;
  staticWebDir?: string;
  apiRateLimiter?: InMemoryRateLimiter | null;
  aiSafeguards?: AISafeguardController | null;
}

function resolveFastifyTrustProxy(
  trustProxy: boolean | number | undefined,
): boolean | ((address: string, hop: number) => boolean) {
  if (typeof trustProxy === "number") {
    return (_address: string, hop: number) => hop <= trustProxy;
  }

  return trustProxy ?? false;
}

export function buildApp(options: AppOptions = {}) {
  const dataset = options.dataset ?? loadDataset();

  const assessmentEngine = options.assessmentEngine ?? assessIssue;

  const hybridAssessmentEngine =
    options.hybridAssessmentEngine ?? assessIssueHybrid;

  const apiRateLimiter =
    options.apiRateLimiter === undefined
      ? new InMemoryRateLimiter(DEFAULT_API_RATE_LIMIT)
      : (options.apiRateLimiter ?? undefined);

  const aiSafeguards =
    options.aiSafeguards === undefined
      ? new AISafeguardController(DEFAULT_AI_SAFEGUARDS)
      : (options.aiSafeguards ?? undefined);

  const staticWebRoot = options.staticWebDir
    ? path.resolve(options.staticWebDir)
    : undefined;

  const app = Fastify({
    logger: options.logger
      ? {
          redact: {
            paths: [
              `req.headers["${DEMO_ACCESS_CODE_HEADER}"]`,
              "req.headers.authorization",
            ],
            censor: "[REDACTED]",
          },
        }
      : false,
    trustProxy: resolveFastifyTrustProxy(options.trustProxy),
    bodyLimit: 64 * 1024,
  });

  registerErrorHandlers(app, {
    serveSpaIndex: staticWebRoot !== undefined,
  });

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
    apiRateLimiter,
    aiSafeguards,
  });

  if (staticWebRoot) {
    void app.register(fastifyStatic, {
      root: staticWebRoot,
      wildcard: false,
      index: ["index.html"],
    });
  }

  return app;
}
