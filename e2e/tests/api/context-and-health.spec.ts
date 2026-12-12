import { expect, test } from "@playwright/test";
import { ProjectContextSchema } from "@constructqa/shared";

test.describe("Black-box API: health and project context", () => {
  test("GET /api/health returns service status contract", async ({
    request,
  }) => {
    const response = await request.get("/api/health");

    expect(response.status()).toBe(200);
    await expect(response.json()).resolves.toEqual({
      status: "ok",
      service: "constructqa-api",
    });
  });

  test("GET /api/context returns schema-valid reference catalog without historical issues", async ({
    request,
  }) => {
    const response = await request.get("/api/context");

    expect(response.status()).toBe(200);
    const rawBody: unknown = await response.json();
    const parsed = ProjectContextSchema.parse(rawBody);

    expect(parsed.projects.map((project) => project.id)).toEqual([
      "PRJ-001",
      "PRJ-002",
    ]);
    expect(parsed.locations.length).toBeGreaterThan(0);
    expect(parsed.documents.length).toBeGreaterThan(0);

    // Historical issues must not be leaked through the read-only context catalog.
    expect(rawBody).not.toHaveProperty("issues");
  });
});
