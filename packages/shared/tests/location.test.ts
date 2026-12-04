import { describe, expect, it } from "vitest";
import { ProjectLocationSchema } from "../src/index.js";

describe("ProjectLocationSchema", () => {
  const validLocation = {
    id: "LOC-001",
    projectId: "PRJ-001",
    building: "Building A",
    level: "Level 03",
    zone: "Unit 301",
  };

  it("should accept a valid project location", () => {
    expect(ProjectLocationSchema.safeParse(validLocation).success).toBe(true);
  });

  it("should accept a location without a zone", () => {
    const result = ProjectLocationSchema.safeParse({
      id: "LOC-001",
      projectId: "PRJ-001",
      building: "Building A",
      level: "Level 03",
    });

    expect(result.success).toBe(true);
  });

  it.each(["building", "level", "projectId", "id"] as const)(
    "should reject an empty %s",
    (field) => {
      const result = ProjectLocationSchema.safeParse({
        ...validLocation,
        [field]: "",
      });

      expect(result.success).toBe(false);
    },
  );
});
