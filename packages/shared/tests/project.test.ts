import { describe, expect, it } from "vitest";
import { ConstructionProjectSchema } from "../src/index.js";

describe("ConstructionProjectSchema", () => {
  const validProject = {
    id: "PRJ-001",
    name: "Riverside Residential Complex",
    description: "Residential development",
  };

  it("should accept a valid construction project", () => {
    const result = ConstructionProjectSchema.safeParse(validProject);

    expect(result.success).toBe(true);
  });

  it("should accept a project without a description", () => {
    const result = ConstructionProjectSchema.safeParse({
      id: "PRJ-001",
      name: "Riverside Residential Complex",
    });

    expect(result.success).toBe(true);
  });

  it.each(["", "   "])("should reject an empty project name: %j", (name) => {
    const result = ConstructionProjectSchema.safeParse({
      ...validProject,
      name,
    });

    expect(result.success).toBe(false);
  });

  it("should reject an invalid project identifier", () => {
    const result = ConstructionProjectSchema.safeParse({
      ...validProject,
      id: 123,
    });

    expect(result.success).toBe(false);
  });

  it("should reject a missing project identifier", () => {
    const result = ConstructionProjectSchema.safeParse({
      name: validProject.name,
    });

    expect(result.success).toBe(false);
  });

  it("should reject unknown properties", () => {
    const result = ConstructionProjectSchema.safeParse({
      ...validProject,
      budget: 500000,
    });

    expect(result.success).toBe(false);
  });

  it("should trim surrounding whitespace", () => {
    const result = ConstructionProjectSchema.parse({
      id: " PRJ-001 ",
      name: " Riverside ",
    });

    expect(result.id).toBe("PRJ-001");
    expect(result.name).toBe("Riverside");
  });
});
