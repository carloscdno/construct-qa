import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { FastifyInstance } from "fastify";
import {
  ApiErrorResponseSchema,
  ValidationResultSchema,
} from "@constructqa/shared";
import { buildApp } from "../src/app.js";
import { assessIssue } from "../src/validation/engine.js";

const endpoint = "/api/assessments";

const validDraft = {
  projectId: "PRJ-001",
  title: "Water leakage below bathroom sink",
  description: "Water is dripping from the pipe connection.",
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

describe("POST /api/assessments", () => {
  let app: FastifyInstance;

  beforeEach(() => {
    app = buildApp();
  });

  afterEach(async () => {
    await app.close();
  });

  function submit(payload: object) {
    return app.inject({
      method: "POST",
      url: endpoint,
      payload,
    });
  }

  describe("successful assessments", () => {
    it("should assess a complete issue", async () => {
      const response = await submit(validDraft);

      expect(response.statusCode).toBe(200);

      const result = ValidationResultSchema.parse(response.json());

      expect(result.status).toBe("NO_BLOCKING_FINDINGS");
      expect(result.findings).toEqual([]);
      expect(result.aiAnalysis.status).toBe("NOT_REQUESTED");
    });

    it("should assess an empty draft", async () => {
      const response = await submit({});

      expect(response.statusCode).toBe(200);

      const result = ValidationResultSchema.parse(response.json());

      expect(result.status).toBe("INCOMPLETE");

      expect(result.findings.map((finding) => finding.code).sort()).toEqual(
        [
          "MISSING_PROJECT",
          "MISSING_TITLE",
          "MISSING_DESCRIPTION",
          "MISSING_DISCIPLINE",
          "MISSING_LOCATION",
          "MISSING_EVIDENCE",
        ].sort(),
      );
    });

    it("should return document revision warnings", async () => {
      const response = await submit({
        ...validDraft,
        documentReference: {
          documentNumber: "PL-103",
          revision: "A",
        },
      });

      expect(response.statusCode).toBe(200);

      const result = ValidationResultSchema.parse(response.json());

      expect(result.status).toBe("NEEDS_REVIEW");
      expect(result.findings).toHaveLength(1);
      expect(result.findings[0]?.code).toBe("DOCUMENT_REVISION_MISMATCH");
    });

    it("should return informational findings without blocking", async () => {
      const response = await submit({
        ...validDraft,
        evidence: [],
      });

      expect(response.statusCode).toBe(200);

      const result = ValidationResultSchema.parse(response.json());

      expect(result.status).toBe("NO_BLOCKING_FINDINGS");
      expect(result.findings).toHaveLength(1);
      expect(result.findings[0]?.code).toBe("MISSING_EVIDENCE");
    });

    it("should return business errors for unknown projects", async () => {
      const response = await submit({
        ...validDraft,
        projectId: "PRJ-999",
      });

      expect(response.statusCode).toBe(200);

      const result = ValidationResultSchema.parse(response.json());

      expect(result.status).toBe("INCOMPLETE");
      expect(result.findings).toHaveLength(1);
      expect(result.findings[0]?.code).toBe("UNKNOWN_PROJECT");
    });
  });

  describe("structural validation", () => {
    const invalidPayloads = [
      {
        name: "numeric title",
        payload: { ...validDraft, title: 123 },
        path: "title",
      },
      {
        name: "unsupported discipline",
        payload: { ...validDraft, discipline: "INVALID" },
        path: "discipline",
      },
      {
        name: "unexpected property",
        payload: { ...validDraft, approved: true },
        path: "$",
      },
      {
        name: "invalid evidence metadata",
        payload: {
          ...validDraft,
          evidence: [
            {
              type: "PHOTO",
              fileName: 123,
            },
          ],
        },
        path: "evidence.0.fileName",
      },
    ];

    it.each(invalidPayloads)(
      "should reject $name",
      async ({ payload, path }) => {
        const response = await submit(payload);

        expect(response.statusCode).toBe(400);

        const result = ApiErrorResponseSchema.parse(response.json());

        expect(result.error.code).toBe("INVALID_REQUEST");

        expect(result.error.details).toEqual(
          expect.arrayContaining([expect.objectContaining({ path })]),
        );
      },
    );

    it("should reject a null body", async () => {
      const response = await app.inject({
        method: "POST",
        url: endpoint,
        headers: {
          "content-type": "application/json",
        },
        payload: "null",
      });

      expect(response.statusCode).toBe(400);

      const result = ApiErrorResponseSchema.parse(response.json());

      expect(result.error.code).toBe("INVALID_REQUEST");
    });

    it("should reject an array body", async () => {
      const response = await app.inject({
        method: "POST",
        url: endpoint,
        headers: {
          "content-type": "application/json",
        },
        payload: "[]",
      });

      expect(response.statusCode).toBe(400);

      const result = ApiErrorResponseSchema.parse(response.json());

      expect(result.error.code).toBe("INVALID_REQUEST");
    });
  });

  describe("HTTP protocol and transport", () => {
    it("should reject malformed JSON", async () => {
      const response = await app.inject({
        method: "POST",
        url: endpoint,
        headers: {
          "content-type": "application/json",
        },
        payload: '{"title":',
      });

      expect(response.statusCode).toBe(400);

      const result = ApiErrorResponseSchema.parse(response.json());

      expect(result.error.code).toBe("MALFORMED_JSON");
    });

    it("should reject a missing request body", async () => {
      const response = await app.inject({
        method: "POST",
        url: endpoint,
      });

      expect(response.statusCode).toBe(400);

      const result = ApiErrorResponseSchema.parse(response.json());

      expect(result.error.code).toBe("INVALID_REQUEST");
    });

    it("should reject unsupported media types", async () => {
      const response = await app.inject({
        method: "POST",
        url: endpoint,
        headers: {
          "content-type": "application/xml",
        },
        payload: "<issue>Water leakage</issue>",
      });

      expect(response.statusCode).toBe(415);

      const result = ApiErrorResponseSchema.parse(response.json());

      expect(result.error.code).toBe("UNSUPPORTED_MEDIA_TYPE");
    });

    it("should reject payloads exceeding the body limit", async () => {
      const response = await submit({
        ...validDraft,
        description: "a".repeat(70 * 1024),
      });

      expect(response.statusCode).toBe(413);

      const result = ApiErrorResponseSchema.parse(response.json());

      expect(result.error.code).toBe("PAYLOAD_TOO_LARGE");
    });

    it("should return not found for an unsupported route method", async () => {
      const response = await app.inject({
        method: "GET",
        url: endpoint,
      });

      expect(response.statusCode).toBe(404);

      const result = ApiErrorResponseSchema.parse(response.json());

      expect(result.error.code).toBe("NOT_FOUND");
    });

    it("should return a JSON response", async () => {
      const response = await submit(validDraft);

      expect(response.statusCode).toBe(200);

      expect(response.headers["content-type"]).toContain("application/json");
    });

    it("should reject plain text content accepted by the Fastify parser", async () => {
      const response = await app.inject({
        method: "POST",
        url: "/api/assessments",
        headers: {
          "content-type": "text/plain",
        },
        payload: "Water is dripping from the pipe.",
      });

      expect(response.statusCode).toBe(415);

      expect(response.json()).toEqual({
        error: {
          code: "UNSUPPORTED_MEDIA_TYPE",
          message: "Content-Type must be application/json.",
        },
      });
    });

    it("should accept application/json with a charset parameter", async () => {
      const response = await app.inject({
        method: "POST",
        url: "/api/assessments",
        headers: {
          "content-type": "application/json; charset=utf-8",
        },
        payload: JSON.stringify(validDraft),
      });

      expect(response.statusCode).toBe(200);

      const result = ValidationResultSchema.parse(response.json());

      expect(result.status).toBe("NO_BLOCKING_FINDINGS");
    });
  });

  describe("isolation and error handling", () => {
    it("should isolate consecutive assessments", async () => {
      const firstResponse = await submit({});
      const secondResponse = await submit(validDraft);

      expect(firstResponse.statusCode).toBe(200);
      expect(secondResponse.statusCode).toBe(200);

      const first = ValidationResultSchema.parse(firstResponse.json());

      const second = ValidationResultSchema.parse(secondResponse.json());

      expect(first.status).toBe("INCOMPLETE");
      expect(second.status).toBe("NO_BLOCKING_FINDINGS");
      expect(second.findings).toEqual([]);

      expect(first.assessmentId).not.toBe(second.assessmentId);
    });

    it("should handle unexpected engine failures safely", async () => {
      await app.close();

      app = buildApp({
        assessmentEngine: () => {
          throw new Error("Sensitive internal information");
        },
      });

      const response = await submit(validDraft);

      expect(response.statusCode).toBe(500);

      const result = ApiErrorResponseSchema.parse(response.json());

      expect(result).toEqual({
        error: {
          code: "INTERNAL_ERROR",
          message: "An unexpected error occurred.",
        },
      });

      expect(response.body).not.toContain("Sensitive internal information");

      expect(response.body).not.toContain("stack");
    });

    it("should not execute the engine for invalid requests", async () => {
      await app.close();

      const assessmentEngine = vi.fn(assessIssue);

      app = buildApp({ assessmentEngine });

      const response = await submit({
        ...validDraft,
        title: 123,
      });

      expect(response.statusCode).toBe(400);
      expect(assessmentEngine).not.toHaveBeenCalled();
    });
  });
});
