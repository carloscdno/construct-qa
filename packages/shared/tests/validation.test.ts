import { describe, expect, it } from "vitest";
import {
  deriveAssessmentStatus,
  ValidationFindingSchema,
  ValidationResultSchema,
} from "../src/index.js";
import type { FindingSeverity } from "../src/index.js";

function createFinding(severity: FindingSeverity) {
  return ValidationFindingSchema.parse({
    code: "MISSING_TITLE",
    source: "DETERMINISTIC",
    severity,
    category: "COMPLETENESS",
    message: "Example finding.",
    recommendation: "Review the issue.",
  });
}

const validResult = {
  assessmentId: "ASM-001",
  assessedAt: "2026-12-04T12:00:00Z",
  status: "NO_BLOCKING_FINDINGS",
  findings: [],
  aiAnalysis: {
    status: "NOT_REQUESTED",
  },
};

describe("deriveAssessmentStatus", () => {
  it("should return NO_BLOCKING_FINDINGS for no findings", () => {
    expect(deriveAssessmentStatus([])).toBe("NO_BLOCKING_FINDINGS");
  });

  it("should return NO_BLOCKING_FINDINGS for INFO findings", () => {
    expect(deriveAssessmentStatus([createFinding("INFO")])).toBe(
      "NO_BLOCKING_FINDINGS",
    );
  });

  it("should return NEEDS_REVIEW for WARNING findings", () => {
    expect(deriveAssessmentStatus([createFinding("WARNING")])).toBe(
      "NEEDS_REVIEW",
    );
  });

  it("should return INCOMPLETE for ERROR findings", () => {
    expect(deriveAssessmentStatus([createFinding("ERROR")])).toBe("INCOMPLETE");
  });

  it("should prioritize errors over warnings and info", () => {
    const findings = [
      createFinding("INFO"),
      createFinding("WARNING"),
      createFinding("ERROR"),
    ];

    expect(deriveAssessmentStatus(findings)).toBe("INCOMPLETE");
  });

  it("should prioritize warnings over informational findings", () => {
    const findings = [createFinding("INFO"), createFinding("WARNING")];

    expect(deriveAssessmentStatus(findings)).toBe("NEEDS_REVIEW");
  });
});

describe("ValidationResultSchema", () => {
  it("should accept a valid assessment result", () => {
    expect(ValidationResultSchema.safeParse(validResult).success).toBe(true);
  });

  it("should reject a status inconsistent with its findings", () => {
    expect(
      ValidationResultSchema.safeParse({
        ...validResult,
        findings: [createFinding("ERROR")],
      }).success,
    ).toBe(false);
  });

  it("should accept deterministic results when AI fails", () => {
    expect(
      ValidationResultSchema.safeParse({
        ...validResult,
        status: "INCOMPLETE",
        findings: [createFinding("ERROR")],
        aiAnalysis: {
          status: "FAILED",
          reason: "Provider timeout",
        },
      }).success,
    ).toBe(true);
  });

  it("should reject failed AI analysis without a reason", () => {
    expect(
      ValidationResultSchema.safeParse({
        ...validResult,
        aiAnalysis: {
          status: "FAILED",
        },
      }).success,
    ).toBe(false);
  });

  it("should reject skipped AI analysis without a reason", () => {
    expect(
      ValidationResultSchema.safeParse({
        ...validResult,
        aiAnalysis: {
          status: "SKIPPED",
        },
      }).success,
    ).toBe(false);
  });

  it("should reject completed AI analysis without a model", () => {
    expect(
      ValidationResultSchema.safeParse({
        ...validResult,
        aiAnalysis: {
          status: "COMPLETED",
        },
      }).success,
    ).toBe(false);
  });

  const aiFinding = ValidationFindingSchema.parse({
    code: "AMBIGUOUS_DESCRIPTION",
    source: "AI",
    severity: "WARNING",
    category: "CLARITY",
    message: "The description lacks specificity.",
    recommendation: "Identify the affected component.",
  });

  it.each(["NOT_REQUESTED", "FAILED", "SKIPPED"])(
    "should reject AI findings when AI status is %s",
    (status) => {
      expect(
        ValidationResultSchema.safeParse({
          ...validResult,
          status: "NEEDS_REVIEW",
          findings: [aiFinding],
          aiAnalysis: {
            status,
            reason: "Example reason",
          },
        }).success,
      ).toBe(false);
    },
  );

  it("should accept findings from a completed AI analysis", () => {
    expect(
      ValidationResultSchema.safeParse({
        ...validResult,
        status: "NEEDS_REVIEW",
        findings: [aiFinding],
        aiAnalysis: {
          status: "COMPLETED",
          model: "synthetic-test-model",
        },
      }).success,
    ).toBe(true);
  });
});

describe("AI extracted details in validation results", () => {
  const extractedDetails = {
    affectedComponent: "cold water pipe",
    observedCondition: "Water is dripping",
    reportedLocation: null,
  };

  const baseResult = {
    assessmentId: "assessment-001",
    assessedAt: "2026-12-07T16:00:00.000Z",
    status: "NO_BLOCKING_FINDINGS",
    findings: [],
  };

  it("should accept extracted details for completed AI analysis", () => {
    const result = ValidationResultSchema.safeParse({
      ...baseResult,
      aiAnalysis: {
        status: "COMPLETED",
        model: "test-model",
        extractedDetails,
      },
    });

    expect(result.success).toBe(true);
  });

  it.each(["NOT_REQUESTED", "SKIPPED", "FAILED"])(
    "should reject extracted details when AI status is %s",
    (status) => {
      const result = ValidationResultSchema.safeParse({
        ...baseResult,
        aiAnalysis: {
          status,
          ...(status === "NOT_REQUESTED"
            ? {}
            : { reason: "Analysis unavailable." }),
          extractedDetails,
        },
      });

      expect(result.success).toBe(false);
    },
  );

  it("should reject malformed extracted details", () => {
    const result = ValidationResultSchema.safeParse({
      ...baseResult,
      aiAnalysis: {
        status: "COMPLETED",
        model: "test-model",
        extractedDetails: {
          affectedComponent: 123,
          observedCondition: "Water is dripping",
          reportedLocation: null,
        },
      },
    });

    expect(result.success).toBe(false);
  });

  it("should accept completed analysis with unknown extracted details", () => {
    const result = ValidationResultSchema.safeParse({
      ...baseResult,
      aiAnalysis: {
        status: "COMPLETED",
        model: "test-model",
        extractedDetails: {
          affectedComponent: null,
          observedCondition: null,
          reportedLocation: null,
        },
      },
    });

    expect(result.success).toBe(true);
  });
});
