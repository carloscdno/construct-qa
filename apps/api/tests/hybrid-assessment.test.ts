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

const validDraft = {
  projectId: "PRJ-001",
  title: "Water leakage below bathroom sink",
  description:
    "Water is dripping from the cold water pipe connection below the bathroom sink in Unit 301.",
  discipline: "PLUMBING",
  locationId: "LOC-001",
  documentReference: {
    documentNumber: "PL-103",
    revision: "C",
  },
  evidence: [
    {
      type: "PHOTO",
      fileName: "water-leak.jpg",
    },
  ],
};

function createOutput(): AIResponse {
  return {
    extractedDetails: {
      affectedComponent: "cold water pipe connection",
      observedCondition: "Water is dripping",
      reportedLocation: "Unit 301",
    },
    observations: [],
  };
}

function createDuplicateOutput(): AIResponse {
  return {
    ...createOutput(),
    observations: [
      {
        code: "POTENTIAL_DUPLICATE",
        message: "This issue may duplicate ISS-001.",
        recommendation: "Review the existing issue.",
        evidence: ["Water is dripping", "Unit 301"],
        relatedIssueIds: ["ISS-001"],
      },
    ],
  };
}

function createProvider(output: unknown = createOutput()) {
  const analyze = vi.fn<
    (request: AIProviderRequest) => Promise<AIProviderResult>
  >(async () => ({
    model: "test-model",
    output,
  }));

  return { analyze } satisfies AIProvider;
}

const applications: FastifyInstance[] = [];

function createApp(options: Parameters<typeof buildApp>[0] = {}) {
  const app = buildApp(options);

  applications.push(app);

  return app;
}

afterEach(async () => {
  await Promise.all(applications.splice(0).map((app) => app.close()));
});

describe("Hybrid Assessment API", () => {
  describe("backward compatibility", () => {
    it("should preserve deterministic behavior without query parameters", async () => {
      const provider = createProvider();
      const app = createApp({ aiProvider: provider });

      const response = await app.inject({
        method: "POST",
        url: "/api/assessments",
        payload: validDraft,
      });

      expect(response.statusCode).toBe(200);

      const result = ValidationResultSchema.parse(response.json());

      expect(result.aiAnalysis.status).toBe("NOT_REQUESTED");

      expect(result.status).toBe("NO_BLOCKING_FINDINGS");

      expect(result.findings).toEqual([]);

      expect(provider.analyze).not.toHaveBeenCalled();
    });

    it("should disable AI when explicitly requested", async () => {
      const provider = createProvider();
      const app = createApp({ aiProvider: provider });

      const response = await app.inject({
        method: "POST",
        url: "/api/assessments?enableAI=false",
        payload: validDraft,
      });

      expect(response.statusCode).toBe(200);

      expect(
        ValidationResultSchema.parse(response.json()).aiAnalysis.status,
      ).toBe("NOT_REQUESTED");

      expect(provider.analyze).not.toHaveBeenCalled();
    });

    it("should preserve existing incomplete assessment behavior", async () => {
      const provider = createProvider();
      const app = createApp({ aiProvider: provider });

      const response = await app.inject({
        method: "POST",
        url: "/api/assessments",
        payload: {},
      });

      expect(response.statusCode).toBe(200);

      const result = ValidationResultSchema.parse(response.json());

      expect(result.status).toBe("INCOMPLETE");
      expect(result.aiAnalysis.status).toBe("NOT_REQUESTED");

      expect(provider.analyze).not.toHaveBeenCalled();
    });
  });

  describe("query validation", () => {
    it.each([
      "enableAI=yes",
      "enableAI=1",
      "enableAI=0",
      "enableAI=TRUE",
      "enableAI=",
      "enableAI",
      "enableAI=%20true%20",
      "enableAI=true&enableAI=false",
      "enableAI=true&enableAI=true",
      "model=custom-model",
      "enableAI=true&maxCandidates=100",
    ])("should reject invalid query: %s", async (query) => {
      const provider = createProvider();
      const app = createApp({ aiProvider: provider });

      const response = await app.inject({
        method: "POST",
        url: `/api/assessments?${query}`,
        payload: validDraft,
      });

      expect(response.statusCode).toBe(400);

      const body = ApiErrorResponseSchema.parse(response.json());

      expect(body.error.code).toBe("INVALID_REQUEST");

      expect(provider.analyze).not.toHaveBeenCalled();
    });
  });

  describe("successful hybrid assessments", () => {
    it("should execute AI when explicitly enabled", async () => {
      const provider = createProvider();
      const app = createApp({ aiProvider: provider });

      const response = await app.inject({
        method: "POST",
        url: "/api/assessments?enableAI=true",
        payload: validDraft,
      });

      expect(response.statusCode).toBe(200);

      const result = ValidationResultSchema.parse(response.json());

      expect(result.aiAnalysis.status).toBe("COMPLETED");
      expect(result.aiAnalysis.model).toBe("test-model");

      expect(result.aiAnalysis.extractedDetails).toEqual(
        createOutput().extractedDetails,
      );

      expect(provider.analyze).toHaveBeenCalledTimes(1);
    });

    it("should return validated AI duplicate findings", async () => {
      const provider = createProvider(createDuplicateOutput());

      const app = createApp({ aiProvider: provider });

      const response = await app.inject({
        method: "POST",
        url: "/api/assessments?enableAI=true",
        payload: validDraft,
      });

      expect(response.statusCode).toBe(200);

      const result = ValidationResultSchema.parse(response.json());

      expect(result.status).toBe("NEEDS_REVIEW");

      expect(result.findings).toContainEqual(
        expect.objectContaining({
          code: "POTENTIAL_DUPLICATE",
          source: "AI",
          severity: "WARNING",
          relatedIssueIds: ["ISS-001"],
        }),
      );
    });

    it("should consolidate deterministic and AI findings", async () => {
      const provider = createProvider(createDuplicateOutput());

      const app = createApp({ aiProvider: provider });

      const response = await app.inject({
        method: "POST",
        url: "/api/assessments?enableAI=true",
        payload: {
          ...validDraft,
          evidence: [],
        },
      });

      expect(response.statusCode).toBe(200);

      const result = ValidationResultSchema.parse(response.json());

      expect(result.findings.map((finding) => finding.code)).toEqual([
        "MISSING_EVIDENCE",
        "POTENTIAL_DUPLICATE",
      ]);

      expect(result.status).toBe("NEEDS_REVIEW");
    });

    it("should preserve historical project isolation", async () => {
      const provider = createProvider();
      const app = createApp({ aiProvider: provider });

      await app.inject({
        method: "POST",
        url: "/api/assessments?enableAI=true",
        payload: validDraft,
      });

      const request = provider.analyze.mock.calls[0]?.[0];

      expect(request).toBeDefined();

      const ids =
        request?.context.historicalIssues.map((issue) => issue.id) ?? [];

      expect(ids.length).toBeGreaterThan(0);

      expect(ids).not.toContain("ISS-007");
      expect(ids).not.toContain("ISS-008");
      expect(ids).not.toContain("ISS-009");
    });
  });

  describe("AI eligibility", () => {
    it.each([
      { title: "" },
      { projectId: "PRJ-999" },
      { locationId: "LOC-007" },
    ])("should skip AI for ineligible issues: %j", async (overrides) => {
      const provider = createProvider();
      const app = createApp({ aiProvider: provider });

      const response = await app.inject({
        method: "POST",
        url: "/api/assessments?enableAI=true",
        payload: {
          ...validDraft,
          ...overrides,
        },
      });

      expect(response.statusCode).toBe(200);

      const result = ValidationResultSchema.parse(response.json());

      expect(result.status).toBe("INCOMPLETE");
      expect(result.aiAnalysis.status).toBe("SKIPPED");
      expect(provider.analyze).not.toHaveBeenCalled();
    });

    it("should skip AI when no provider is configured", async () => {
      const app = createApp();

      const response = await app.inject({
        method: "POST",
        url: "/api/assessments?enableAI=true",
        payload: validDraft,
      });

      expect(response.statusCode).toBe(200);

      const result = ValidationResultSchema.parse(response.json());

      expect(result.aiAnalysis).toEqual({
        status: "SKIPPED",
        reason: "AI provider is not configured.",
      });
    });
  });

  describe("graceful degradation", () => {
    it("should return HTTP 200 when the provider fails", async () => {
      const provider = createProvider();

      provider.analyze.mockRejectedValueOnce(
        new Error("Sensitive provider failure"),
      );

      const app = createApp({ aiProvider: provider });

      const response = await app.inject({
        method: "POST",
        url: "/api/assessments?enableAI=true",
        payload: {
          ...validDraft,
          evidence: [],
        },
      });

      expect(response.statusCode).toBe(200);

      const result = ValidationResultSchema.parse(response.json());

      expect(result.aiAnalysis.status).toBe("FAILED");

      expect(result.findings).toEqual([
        expect.objectContaining({
          code: "MISSING_EVIDENCE",
          source: "DETERMINISTIC",
        }),
      ]);

      expect(response.body).not.toContain("Sensitive provider failure");
    });

    it("should return HTTP 200 when AI output is invalid", async () => {
      const provider = createProvider({
        approved: true,
      });

      const app = createApp({ aiProvider: provider });

      const response = await app.inject({
        method: "POST",
        url: "/api/assessments?enableAI=true",
        payload: validDraft,
      });

      expect(response.statusCode).toBe(200);

      const result = ValidationResultSchema.parse(response.json());

      expect(result.aiAnalysis.status).toBe("FAILED");
      expect(result.findings).toEqual([]);

      expect(result.aiAnalysis.extractedDetails).toBeUndefined();
    });
  });

  describe("request protection", () => {
    it("should reject invalid issue bodies before invoking AI", async () => {
      const provider = createProvider();
      const app = createApp({ aiProvider: provider });

      const response = await app.inject({
        method: "POST",
        url: "/api/assessments?enableAI=true",
        payload: {
          ...validDraft,
          title: 123,
        },
      });

      expect(response.statusCode).toBe(400);
      expect(provider.analyze).not.toHaveBeenCalled();
    });

    it("should reject AI options inside the issue body", async () => {
      const provider = createProvider();
      const app = createApp({ aiProvider: provider });

      const response = await app.inject({
        method: "POST",
        url: "/api/assessments",
        payload: {
          ...validDraft,
          enableAI: true,
        },
      });

      expect(response.statusCode).toBe(400);
      expect(provider.analyze).not.toHaveBeenCalled();
    });

    it("should reject malformed JSON before invoking AI", async () => {
      const provider = createProvider();
      const app = createApp({ aiProvider: provider });

      const response = await app.inject({
        method: "POST",
        url: "/api/assessments?enableAI=true",
        headers: {
          "content-type": "application/json",
        },
        payload: '{"title":',
      });

      expect(response.statusCode).toBe(400);
      expect(provider.analyze).not.toHaveBeenCalled();
    });

    it("should reject unsupported content types before invoking AI", async () => {
      const provider = createProvider();
      const app = createApp({ aiProvider: provider });

      const response = await app.inject({
        method: "POST",
        url: "/api/assessments?enableAI=true",
        headers: {
          "content-type": "text/plain",
        },
        payload: "Invalid body",
      });

      expect(response.statusCode).toBe(415);
      expect(provider.analyze).not.toHaveBeenCalled();
    });

    it("should reject oversized requests before invoking AI", async () => {
      const provider = createProvider();
      const app = createApp({ aiProvider: provider });

      const response = await app.inject({
        method: "POST",
        url: "/api/assessments?enableAI=true",
        payload: {
          ...validDraft,
          description: "a".repeat(70 * 1024),
        },
      });

      expect(response.statusCode).toBe(413);
      expect(provider.analyze).not.toHaveBeenCalled();
    });
  });

  describe("application integrity", () => {
    it("should return HTTP 500 for unexpected hybrid engine errors", async () => {
      const app = createApp({
        hybridAssessmentEngine: async () => {
          throw new Error("Internal application failure");
        },
      });

      const response = await app.inject({
        method: "POST",
        url: "/api/assessments?enableAI=true",
        payload: validDraft,
      });

      expect(response.statusCode).toBe(500);

      const body = ApiErrorResponseSchema.parse(response.json());

      expect(body.error.code).toBe("INTERNAL_ERROR");

      expect(response.body).not.toContain("Internal application failure");
    });

    it("should not retain AI findings between requests", async () => {
      const provider = createProvider(createDuplicateOutput());

      const app = createApp({ aiProvider: provider });

      const first = await app.inject({
        method: "POST",
        url: "/api/assessments?enableAI=true",
        payload: validDraft,
      });

      const second = await app.inject({
        method: "POST",
        url: "/api/assessments",
        payload: validDraft,
      });

      expect(first.statusCode).toBe(200);
      expect(second.statusCode).toBe(200);

      const firstResult = ValidationResultSchema.parse(first.json());

      const secondResult = ValidationResultSchema.parse(second.json());

      expect(firstResult.aiAnalysis.status).toBe("COMPLETED");

      expect(secondResult.aiAnalysis.status).toBe("NOT_REQUESTED");

      expect(secondResult.findings).toEqual([]);

      expect(firstResult.assessmentId).not.toBe(secondResult.assessmentId);

      expect(provider.analyze).toHaveBeenCalledTimes(1);
    });

    it("should not require AI availability for the health endpoint", async () => {
      const provider = createProvider();

      provider.analyze.mockRejectedValue(new Error("Provider unavailable"));

      const app = createApp({ aiProvider: provider });

      const response = await app.inject({
        method: "GET",
        url: "/api/health",
      });

      expect(response.statusCode).toBe(200);

      expect(response.json()).toEqual({
        status: "ok",
        service: "constructqa-api",
      });

      expect(provider.analyze).not.toHaveBeenCalled();
    });
  });
});
