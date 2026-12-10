import { describe, it, expect } from "vitest";
import { ProjectContextSchema } from "../src/index.js";

describe("ProjectContextSchema", () => {
  const validContext = {
    projects: [
      {
        id: "PRJ-001",
        name: "Riverside Residential Complex",
        description: "Two multi-story residential buildings.",
      },
    ],
    locations: [
      {
        id: "LOC-001",
        projectId: "PRJ-001",
        building: "Building A",
        level: "Level 03",
        zone: "Unit 301",
      },
    ],
    documents: [
      {
        id: "DOC-001",
        projectId: "PRJ-001",
        documentNumber: "PL-103",
        title: "Level 03 Plumbing Layout",
        discipline: "PLUMBING" as const,
        currentRevision: "C",
      },
    ],
  };

  it("should accept a valid project context payload", () => {
    const result = ProjectContextSchema.safeParse(validContext);

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data).toEqual(validContext);
    }
  });

  it("should accept empty locations and documents arrays when projects are present", () => {
    const result = ProjectContextSchema.safeParse({
      projects: validContext.projects,
      locations: [],
      documents: [],
    });

    expect(result.success).toBe(true);
  });

  it("should reject an empty projects array", () => {
    const result = ProjectContextSchema.safeParse({
      ...validContext,
      projects: [],
    });

    expect(result.success).toBe(false);
  });

  it("should reject unexpected fields such as historical issues", () => {
    const result = ProjectContextSchema.safeParse({
      ...validContext,
      issues: [],
    });

    expect(result.success).toBe(false);
  });

  it("should reject invalid nested document entries", () => {
    const result = ProjectContextSchema.safeParse({
      ...validContext,
      documents: [
        {
          id: "DOC-001",
          projectId: "PRJ-001",
          documentNumber: "PL-103",
          title: "Level 03 Plumbing Layout",
          discipline: "INVALID_DISCIPLINE",
          currentRevision: "C",
        },
      ],
    });

    expect(result.success).toBe(false);
  });
});
