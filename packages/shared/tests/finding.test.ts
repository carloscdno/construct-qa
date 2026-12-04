import { describe, expect, it } from "vitest";
import { ValidationFindingSchema } from "../src/index.js";

const validFinding = {
  code: "MISSING_TITLE",
  source: "DETERMINISTIC",
  severity: "ERROR",
  category: "COMPLETENESS",
  field: "title",
  message: "The issue title is missing.",
  recommendation: "Provide a descriptive title.",
};

describe("ValidationFindingSchema", () => {
  it("should accept a valid deterministic finding", () => {
    expect(ValidationFindingSchema.safeParse(validFinding).success).toBe(true);
  });

  it("should reject an unsupported finding code", () => {
    expect(
      ValidationFindingSchema.safeParse({
        ...validFinding,
        code: "UNKNOWN_CODE",
      }).success,
    ).toBe(false);
  });

  it("should reject an empty recommendation", () => {
    expect(
      ValidationFindingSchema.safeParse({
        ...validFinding,
        recommendation: "",
      }).success,
    ).toBe(false);
  });

  it("should reject an AI finding with ERROR severity", () => {
    const result = ValidationFindingSchema.safeParse({
      ...validFinding,
      source: "AI",
      severity: "ERROR",
    });

    expect(result.success).toBe(false);

    if (!result.success) {
      expect(result.error.issues).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            path: ["severity"],
            code: "custom",
          }),
        ]),
      );
    }
  });

  it.each(["WARNING", "INFO"])(
    "should accept an AI finding with %s severity",
    (severity) => {
      expect(
        ValidationFindingSchema.safeParse({
          ...validFinding,
          source: "AI",
          code: "AMBIGUOUS_DESCRIPTION",
          category: "CLARITY",
          severity,
        }).success,
      ).toBe(true);
    },
  );

  it("should reject a potential duplicate without issue IDs", () => {
    expect(
      ValidationFindingSchema.safeParse({
        ...validFinding,
        code: "POTENTIAL_DUPLICATE",
        category: "DUPLICATION",
        severity: "WARNING",
      }).success,
    ).toBe(false);
  });

  it("should accept a potential duplicate with related issue IDs", () => {
    expect(
      ValidationFindingSchema.safeParse({
        ...validFinding,
        code: "POTENTIAL_DUPLICATE",
        category: "DUPLICATION",
        severity: "WARNING",
        relatedIssueIds: ["ISS-001"],
      }).success,
    ).toBe(true);
  });
});
