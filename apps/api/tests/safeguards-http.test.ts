import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { FastifyInstance } from "fastify";
import {
  ApiErrorResponseSchema,
  ValidationResultSchema,
  type AIResponse,
} from "@constructqa/shared";
import { buildApp } from "../src/app.js";
import type {
  AIProvider,
  AIProviderRequest,
  AIProviderResult,
} from "../src/ai/types.js";
import {
  AISafeguardController,
  DEMO_ACCESS_CODE_HEADER,
} from "../src/security/ai-safeguards.js";
import { InMemoryRateLimiter } from "../src/security/rate-limiter.js";

const VALID_DRAFT = {
  projectId: "PRJ-001",
  title: "Water leakage below bathroom sink",
  description:
    "Water is dripping from the cold water pipe connection below the bathroom sink in Unit 301.",
  discipline: "PLUMBING",
  locationId: "LOC-001",
  evidence: [],
};

const VALID_AI_OUTPUT: AIResponse = {
  extractedDetails: {
    affectedComponent: "cold water pipe connection",
    observedCondition: "Water is dripping",
    reportedLocation: "Unit 301",
  },
  observations: [],
};

const apps: FastifyInstance[] = [];
const tempDirs: string[] = [];

afterEach(async () => {
  while (apps.length > 0) {
    const app = apps.pop();
    if (app) {
      await app.close();
    }
  }

  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir) {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  }
});

describe("HTTP safeguards, proxy trust, cancellation, and static serving", () => {
  it("returns 429 RATE_LIMITED with Retry-After when general assessment rate limit is exceeded", async () => {
    const app = buildApp({
      apiRateLimiter: new InMemoryRateLimiter({
        maxRequests: 2,
        windowMs: 60_000,
      }),
    });
    apps.push(app);

    const r1 = await app.inject({
      method: "POST",
      url: "/api/assessments",
      payload: VALID_DRAFT,
    });
    const r2 = await app.inject({
      method: "POST",
      url: "/api/assessments",
      payload: VALID_DRAFT,
    });
    const r3 = await app.inject({
      method: "POST",
      url: "/api/assessments",
      payload: VALID_DRAFT,
    });

    expect(r1.statusCode).toBe(200);
    expect(r2.statusCode).toBe(200);
    expect(r3.statusCode).toBe(429);
    expect(Number(r3.headers["retry-after"])).toBeGreaterThan(0);

    const errorBody = ApiErrorResponseSchema.parse(r3.json());
    expect(errorBody.error.code).toBe("RATE_LIMITED");
  });

  it("ignores spoofed X-Forwarded-For headers when trustProxy is false", async () => {
    const app = buildApp({
      trustProxy: false,
      apiRateLimiter: new InMemoryRateLimiter({
        maxRequests: 1,
        windowMs: 60_000,
      }),
    });
    apps.push(app);

    const first = await app.inject({
      method: "POST",
      url: "/api/assessments",
      headers: { "x-forwarded-for": "198.51.100.10" },
      payload: VALID_DRAFT,
    });
    const spoofedSecond = await app.inject({
      method: "POST",
      url: "/api/assessments",
      headers: { "x-forwarded-for": "203.0.113.99" },
      payload: VALID_DRAFT,
    });

    expect(first.statusCode).toBe(200);
    // Still rate-limited under the real socket IP because trustProxy is disabled.
    expect(spoofedSecond.statusCode).toBe(429);
  });

  it("respects forwarded client IP when trustProxy is explicitly configured", async () => {
    const app = buildApp({
      trustProxy: 1,
      apiRateLimiter: new InMemoryRateLimiter({
        maxRequests: 1,
        windowMs: 60_000,
      }),
    });
    apps.push(app);

    const first = await app.inject({
      method: "POST",
      url: "/api/assessments",
      headers: { "x-forwarded-for": "198.51.100.10" },
      payload: VALID_DRAFT,
    });
    const secondClient = await app.inject({
      method: "POST",
      url: "/api/assessments",
      headers: { "x-forwarded-for": "203.0.113.99" },
      payload: VALID_DRAFT,
    });

    expect(first.statusCode).toBe(200);
    expect(secondClient.statusCode).toBe(200);
  });

  it("returns AI SKIPPED preserving deterministic findings on missing/invalid demo code and completes with valid code without false cancellation", async () => {
    let observedSignal: AbortSignal | undefined;
    const provider: AIProvider = {
      analyze: vi.fn(async (request: AIProviderRequest) => {
        observedSignal = request.signal;
        return {
          model: "controlled-test-model",
          output: VALID_AI_OUTPUT,
          usage: { inputTokens: 1_500, outputTokens: 300 },
        } satisfies AIProviderResult;
      }),
    };

    const aiSafeguards = new AISafeguardController({
      requireDemoCode: true,
      demoAccessCode: "controlled-demo-secret",
      ipRateLimitMax: 2,
      globalCallLimit: 5,
    });

    const app = buildApp({
      aiProvider: provider,
      aiSafeguards,
    });
    apps.push(app);

    // 1. Missing demo code -> HTTP 200 with deterministic findings + AI SKIPPED.
    const missingCode = await app.inject({
      method: "POST",
      url: "/api/assessments?enableAI=true",
      payload: VALID_DRAFT,
    });
    expect(missingCode.statusCode).toBe(200);
    const missingResult = ValidationResultSchema.parse(missingCode.json());
    expect(missingResult.aiAnalysis.status).toBe("SKIPPED");
    expect(missingResult.aiAnalysis.reason).toMatch(/demo access code/i);
    expect(
      missingResult.findings.some((f) => f.code === "MISSING_EVIDENCE"),
    ).toBe(true);
    expect(provider.analyze).not.toHaveBeenCalled();

    // 2. Wrong demo code -> HTTP 200 with deterministic findings + AI SKIPPED.
    const wrongCode = await app.inject({
      method: "POST",
      url: "/api/assessments?enableAI=true",
      headers: { [DEMO_ACCESS_CODE_HEADER]: "wrong-code" },
      payload: VALID_DRAFT,
    });
    expect(wrongCode.statusCode).toBe(200);
    const wrongResult = ValidationResultSchema.parse(wrongCode.json());
    expect(wrongResult.aiAnalysis.status).toBe("SKIPPED");
    expect(provider.analyze).not.toHaveBeenCalled();

    // 3. Valid demo code -> AI COMPLETED, and normal HTTP completion does NOT abort signal.
    const validResponse = await app.inject({
      method: "POST",
      url: "/api/assessments?enableAI=true",
      headers: { [DEMO_ACCESS_CODE_HEADER]: "controlled-demo-secret" },
      payload: VALID_DRAFT,
    });
    expect(validResponse.statusCode).toBe(200);
    const validResult = ValidationResultSchema.parse(validResponse.json());
    expect(validResult.aiAnalysis.status).toBe("COMPLETED");
    expect(observedSignal).toBeDefined();
    expect(observedSignal?.aborted).toBe(false);
    expect(aiSafeguards.getSnapshot()).toMatchObject({
      activePhysicalCalls: 0,
      globalCallsUsed: 1,
      measuredTokensConsumed: 1_800,
    });
  });

  it("serves compiled frontend assets, SPA fallback, 404 for missing static assets, and JSON 404 for unknown API routes", async () => {
    const tempStaticDir = fs.mkdtempSync(
      path.join(os.tmpdir(), "constructqa-static-test-"),
    );
    tempDirs.push(tempStaticDir);

    fs.mkdirSync(path.join(tempStaticDir, "assets"), { recursive: true });
    fs.writeFileSync(
      path.join(tempStaticDir, "index.html"),
      "<!doctype html><html><body><div id='root'>ConstructQA</div></body></html>",
      "utf-8",
    );
    fs.writeFileSync(
      path.join(tempStaticDir, "assets", "app.js"),
      "console.log('constructqa');",
      "utf-8",
    );
    fs.writeFileSync(
      path.join(tempStaticDir, "favicon.svg"),
      "<svg xmlns='http://www.w3.org/2000/svg'></svg>",
      "utf-8",
    );

    const app = buildApp({
      staticWebDir: tempStaticDir,
    });
    apps.push(app);

    const indexResponse = await app.inject({ method: "GET", url: "/" });
    expect(indexResponse.statusCode).toBe(200);
    expect(indexResponse.headers["content-type"]).toContain("text/html");
    expect(indexResponse.body).toContain("ConstructQA");

    const jsResponse = await app.inject({
      method: "GET",
      url: "/assets/app.js",
    });
    expect(jsResponse.statusCode).toBe(200);
    expect(jsResponse.headers["content-type"]).toMatch(/javascript/i);

    const svgResponse = await app.inject({
      method: "GET",
      url: "/favicon.svg",
    });
    expect(svgResponse.statusCode).toBe(200);
    expect(svgResponse.headers["content-type"]).toContain("image/svg+xml");

    // Client-side SPA route falls back to index.html.
    const spaRoute = await app.inject({ method: "GET", url: "/review" });
    expect(spaRoute.statusCode).toBe(200);
    expect(spaRoute.headers["content-type"]).toContain("text/html");

    // Missing static assets MUST return 404, never index.html.
    const missingAsset = await app.inject({
      method: "GET",
      url: "/assets/nonexistent.js",
    });
    expect(missingAsset.statusCode).toBe(404);
    expect(missingAsset.body).not.toContain("<!doctype html>");

    const missingRootFile = await app.inject({
      method: "GET",
      url: "/missing.css",
    });
    expect(missingRootFile.statusCode).toBe(404);
    expect(missingRootFile.body).not.toContain("<!doctype html>");

    // Unknown API routes MUST continue returning structured JSON errors.
    const unknownApi = await app.inject({
      method: "GET",
      url: "/api/does-not-exist",
    });
    expect(unknownApi.statusCode).toBe(404);
    expect(unknownApi.headers["content-type"]).toContain("application/json");
    const apiError = ApiErrorResponseSchema.parse(unknownApi.json());
    expect(apiError.error.code).toBe("NOT_FOUND");
  });
});
