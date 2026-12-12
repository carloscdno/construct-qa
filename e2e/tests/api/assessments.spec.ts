import { expect, test } from "@playwright/test";
import {
  ApiErrorResponseSchema,
  ValidationResultSchema,
} from "@constructqa/shared";
import { INCOMPLETE_DRAFT, VALID_PLUMBING_DRAFT } from "../../test-data/drafts";

test.describe("Black-box API: assessments contract & boundaries", () => {
  test("POST /api/assessments evaluates a valid draft deterministically with AI not requested", async ({
    request,
  }) => {
    const response = await request.post("/api/assessments", {
      data: VALID_PLUMBING_DRAFT,
    });

    expect(response.status()).toBe(200);
    const result = ValidationResultSchema.parse(await response.json());

    expect(result.status).toBe("NO_BLOCKING_FINDINGS");
    expect(result.aiAnalysis.status).toBe("NOT_REQUESTED");
    expect(result.findings).toEqual([]);
  });

  test("POST /api/assessments returns HTTP 200 with individual deterministic ERROR findings for incomplete drafts", async ({
    request,
  }) => {
    const response = await request.post("/api/assessments", {
      data: INCOMPLETE_DRAFT,
    });

    expect(response.status()).toBe(200);
    const result = ValidationResultSchema.parse(await response.json());

    expect(result.status).toBe("INCOMPLETE");
    expect(result.aiAnalysis.status).toBe("NOT_REQUESTED");

    const codes = result.findings.map((finding) => finding.code);
    expect(codes).toContain("MISSING_DESCRIPTION");
    expect(codes).toContain("MISSING_DISCIPLINE");
    expect(codes).toContain("MISSING_LOCATION");
    expect(codes).toContain("MISSING_EVIDENCE");
  });

  test("POST /api/assessments?enableAI=true skips AI when deterministic blocking errors exist", async ({
    request,
  }) => {
    const response = await request.post("/api/assessments?enableAI=true", {
      data: INCOMPLETE_DRAFT,
    });

    expect(response.status()).toBe(200);
    const result = ValidationResultSchema.parse(await response.json());

    expect(result.status).toBe("INCOMPLETE");
    expect(result.aiAnalysis.status).toBe("SKIPPED");
    expect(result.aiAnalysis.reason).toBeTruthy();
  });

  test("POST /api/assessments?enableAI=true skips AI cleanly when AI_PROVIDER=none", async ({
    request,
  }) => {
    const response = await request.post("/api/assessments?enableAI=true", {
      data: {
        ...VALID_PLUMBING_DRAFT,
        evidence: [],
      },
    });

    expect(response.status()).toBe(200);
    const result = ValidationResultSchema.parse(await response.json());

    expect(result.aiAnalysis.status).toBe("SKIPPED");
    expect(result.aiAnalysis.reason).toMatch(/not configured/i);
    expect(
      result.findings.some(
        (finding) =>
          finding.code === "MISSING_EVIDENCE" &&
          finding.source === "DETERMINISTIC",
      ),
    ).toBe(true);
  });

  test("rejects invalid query parameter with HTTP 400", async ({ request }) => {
    const response = await request.post("/api/assessments?enableAI=yes", {
      data: VALID_PLUMBING_DRAFT,
    });

    expect(response.status()).toBe(400);
    const body = ApiErrorResponseSchema.parse(await response.json());
    expect(body.error.code).toBe("INVALID_REQUEST");
  });

  test("rejects invalid body types with HTTP 400", async ({ request }) => {
    const response = await request.post("/api/assessments", {
      data: {
        ...VALID_PLUMBING_DRAFT,
        title: 12345,
      },
    });

    expect(response.status()).toBe(400);
    const body = ApiErrorResponseSchema.parse(await response.json());
    expect(body.error.code).toBe("INVALID_REQUEST");
  });

  test("rejects malformed JSON with HTTP 400", async ({ request }) => {
    const response = await request.post("/api/assessments", {
      headers: { "content-type": "application/json" },
      data: Buffer.from("{ malformed json", "utf-8"),
    });

    expect(response.status()).toBe(400);
    const body = ApiErrorResponseSchema.parse(await response.json());
    expect(body.error.code).toBe("MALFORMED_JSON");
  });

  test("rejects unsupported content type with HTTP 415", async ({
    request,
  }) => {
    const response = await request.post("/api/assessments", {
      headers: { "content-type": "text/plain" },
      data: "plain text payload",
    });

    expect(response.status()).toBe(415);
    const body = ApiErrorResponseSchema.parse(await response.json());
    expect(body.error.code).toBe("UNSUPPORTED_MEDIA_TYPE");
  });

  test("rejects payloads exceeding 64 KiB with HTTP 413", async ({
    request,
  }) => {
    const oversizedPayload = JSON.stringify({
      title: "Oversized",
      description: "x".repeat(70_000),
    });

    const response = await request.post("/api/assessments", {
      headers: { "content-type": "application/json" },
      data: oversizedPayload,
    });

    expect(response.status()).toBe(413);
    const body = ApiErrorResponseSchema.parse(await response.json());
    expect(body.error.code).toBe("PAYLOAD_TOO_LARGE");
  });
});
