import { describe, it, expect, beforeEach, afterEach } from "vitest";
import type { FastifyInstance } from "fastify";
import { ProjectContextSchema, type ProjectDataset } from "@constructqa/shared";
import { buildApp } from "../src/app.js";

describe("GET /api/context", () => {
  let app: FastifyInstance;

  beforeEach(() => {
    app = buildApp();
  });

  afterEach(async () => {
    await app.close();
  });

  it("should return HTTP 200 with a JSON content type", async () => {
    const response = await app.inject({
      method: "GET",
      url: "/api/context",
    });

    expect(response.statusCode).toBe(200);
    expect(response.headers["content-type"]).toContain("application/json");
  });

  it("should return a schema-valid context without historical issues", async () => {
    const response = await app.inject({
      method: "GET",
      url: "/api/context",
    });

    const body: unknown = response.json();
    const parsed = ProjectContextSchema.safeParse(body);

    expect(parsed.success).toBe(true);
    expect(body).not.toHaveProperty("issues");

    if (parsed.success) {
      expect(parsed.data.projects.map((project) => project.id)).toEqual([
        "PRJ-001",
        "PRJ-002",
      ]);
      expect(parsed.data.locations).toHaveLength(9);
      expect(parsed.data.documents).toHaveLength(8);
    }
  });

  it("should serve an injected dataset when provided to buildApp", async () => {
    const customDataset: ProjectDataset = {
      projects: [
        {
          id: "PRJ-CUSTOM",
          name: "Custom Test Project",
        },
      ],
      locations: [
        {
          id: "LOC-CUSTOM",
          projectId: "PRJ-CUSTOM",
          building: "Tower 1",
          level: "Level 01",
        },
      ],
      documents: [],
      issues: [
        {
          id: "ISS-CUSTOM",
          projectId: "PRJ-CUSTOM",
          title: "Internal historical record",
          description: "Must not be exposed by /api/context.",
          discipline: "CIVIL",
          locationId: "LOC-CUSTOM",
          status: "OPEN",
          createdAt: "2026-12-01T10:00:00Z",
          evidence: [],
        },
      ],
    };

    const customApp = buildApp({ dataset: customDataset });

    try {
      const response = await customApp.inject({
        method: "GET",
        url: "/api/context",
      });

      expect(response.statusCode).toBe(200);
      expect(response.json()).toEqual({
        projects: customDataset.projects,
        locations: customDataset.locations,
        documents: customDataset.documents,
      });
    } finally {
      await customApp.close();
    }
  });
});
