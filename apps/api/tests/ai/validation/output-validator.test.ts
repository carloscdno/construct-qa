import { describe, expect, it } from "vitest";
import {
  ValidationFindingSchema,
  type AIObservation,
  type AIResponse,
} from "@constructqa/shared";
import type { AIAnalysisContext } from "../../../src/ai/types.js";
import { validateAIOutput } from "../../../src/ai/validation/output-validator.js";

const context: AIAnalysisContext = {
  projectId: "PRJ-001",
  title: "Bathroom pipe leakage",
  description: "Water is dripping from the pipe connection.",
  discipline: "PLUMBING",
  locationId: "LOC-001",
  historicalIssues: [
    {
      id: "ISS-001",
      title: "Pipe connection leakage",
      description: "Water leakage observed below the bathroom sink.",
      discipline: "PLUMBING",
      locationId: "LOC-001",
      status: "OPEN",
    },
  ],
};

function createObservation(
  overrides: Partial<AIObservation> = {},
): AIObservation {
  return {
    code: "AMBIGUOUS_DESCRIPTION",
    message: "Additional clarification may be useful.",
    recommendation: "Clarify the affected connection.",
    evidence: ["Water is dripping"],
    relatedIssueIds: [],
    ...overrides,
  };
}

function createOutput(overrides: Partial<AIResponse> = {}): AIResponse {
  return {
    extractedDetails: {
      affectedComponent: "pipe connection",
      observedCondition: "Water is dripping",
      reportedLocation: null,
    },
    observations: [],
    ...overrides,
  };
}

describe("validateAIOutput", () => {
  describe("valid responses", () => {
    it("should accept a response with no observations", () => {
      const output = createOutput();

      expect(validateAIOutput(output, context)).toEqual({
        status: "VALID",
        extractedDetails: output.extractedDetails,
        findings: [],
      });
    });

    it("should preserve grounded extracted details", () => {
      const output = createOutput();
      const result = validateAIOutput(output, context);

      expect(result).toMatchObject({
        status: "VALID",
        extractedDetails: output.extractedDetails,
      });
    });

    it("should map valid observations to findings", () => {
      const output = createOutput({
        observations: [createObservation()],
      });

      expect(validateAIOutput(output, context)).toMatchObject({
        status: "VALID",
        findings: [
          {
            code: "AMBIGUOUS_DESCRIPTION",
            category: "CLARITY",
            severity: "WARNING",
            source: "AI",
          },
        ],
      });
    });

    it("should accept a grounded duplicate observation", () => {
      const output = createOutput({
        observations: [
          createObservation({
            code: "POTENTIAL_DUPLICATE",
            evidence: ["Water is dripping", "Water leakage observed"],
            relatedIssueIds: ["ISS-001"],
          }),
        ],
      });

      expect(validateAIOutput(output, context)).toMatchObject({
        status: "VALID",
        findings: [
          {
            code: "POTENTIAL_DUPLICATE",
            category: "DUPLICATION",
            relatedIssueIds: ["ISS-001"],
          },
        ],
      });
    });

    it("should preserve observation order", () => {
      const output = createOutput({
        observations: [
          createObservation(),
          createObservation({
            code: "INCONSISTENT_DESCRIPTION",
          }),
        ],
      });

      const result = validateAIOutput(output, context);

      expect(result.status).toBe("VALID");

      if (result.status !== "VALID") {
        throw new Error("Expected valid output.");
      }

      expect(result.findings.map((finding) => finding.code)).toEqual([
        "AMBIGUOUS_DESCRIPTION",
        "INCONSISTENT_DESCRIPTION",
      ]);
    });

    it("should produce schema-valid application findings", () => {
      const output = createOutput({
        observations: [createObservation()],
      });

      const result = validateAIOutput(output, context);

      expect(result.status).toBe("VALID");

      if (result.status !== "VALID") {
        throw new Error("Expected valid output.");
      }

      expect(
        result.findings.every(
          (finding) => ValidationFindingSchema.safeParse(finding).success,
        ),
      ).toBe(true);
    });
  });

  describe("schema validation", () => {
    it.each([null, undefined, [], {}, "not an object", 123])(
      "should reject invalid root input: %j",
      (output) => {
        const result = validateAIOutput(output, context);

        expect(result.status).toBe("INVALID");

        if (result.status !== "INVALID") {
          throw new Error("Expected invalid output.");
        }

        expect(result.violations.length).toBeGreaterThan(0);

        expect(
          result.violations.every(
            (violation) => violation.code === "INVALID_RESPONSE_SCHEMA",
          ),
        ).toBe(true);
      },
    );

    it("should report all missing required root properties", () => {
      const result = validateAIOutput({}, context);

      expect(result.status).toBe("INVALID");

      if (result.status !== "INVALID") {
        throw new Error("Expected invalid output.");
      }

      expect(result.violations).toHaveLength(2);

      expect(result.violations).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            code: "INVALID_RESPONSE_SCHEMA",
            path: "extractedDetails",
          }),
          expect.objectContaining({
            code: "INVALID_RESPONSE_SCHEMA",
            path: "observations",
          }),
        ]),
      );
    });

    it("should report the root path", () => {
      expect(validateAIOutput(null, context)).toMatchObject({
        violations: [
          expect.objectContaining({
            path: "$",
          }),
        ],
      });
    });

    it("should reject unauthorized root properties", () => {
      const output = {
        ...createOutput(),
        approved: true,
      };

      expect(validateAIOutput(output, context)).toMatchObject({
        status: "INVALID",
        violations: [
          expect.objectContaining({
            code: "INVALID_RESPONSE_SCHEMA",
          }),
        ],
      });
    });

    it("should reject AI-controlled severity", () => {
      const output = {
        ...createOutput(),
        observations: [
          {
            ...createObservation(),
            severity: "ERROR",
          },
        ],
      };

      expect(validateAIOutput(output, context)).toMatchObject({
        status: "INVALID",
        violations: [
          expect.objectContaining({
            code: "INVALID_RESPONSE_SCHEMA",
          }),
        ],
      });
    });

    it("should reject unsupported observation codes", () => {
      const output = {
        ...createOutput(),
        observations: [
          {
            ...createObservation(),
            code: "STRUCTURAL_FAILURE",
          },
        ],
      };

      expect(validateAIOutput(output, context)).toMatchObject({
        status: "INVALID",
        violations: [
          expect.objectContaining({
            code: "INVALID_RESPONSE_SCHEMA",
            path: "observations.0.code",
          }),
        ],
      });
    });

    it("should reject duplicate observations without references", () => {
      const output = createOutput({
        observations: [
          createObservation({
            code: "POTENTIAL_DUPLICATE",
          }),
        ],
      });

      expect(validateAIOutput(output, context)).toMatchObject({
        status: "INVALID",
        violations: [
          expect.objectContaining({
            code: "INVALID_RESPONSE_SCHEMA",
            path: "observations.0.relatedIssueIds",
          }),
        ],
      });
    });

    it("should collect multiple schema violations", () => {
      const output = {
        extractedDetails: {},
        observations: "invalid",
      };

      const result = validateAIOutput(output, context);

      expect(result.status).toBe("INVALID");

      if (result.status !== "INVALID") {
        throw new Error("Expected invalid output.");
      }

      expect(result.violations.length).toBeGreaterThan(1);
    });
  });

  describe("grounding validation", () => {
    it("should reject invented extracted details", () => {
      const output = createOutput();

      output.extractedDetails.affectedComponent = "Broken PVC valve";

      expect(validateAIOutput(output, context)).toMatchObject({
        status: "INVALID",
        violations: [
          expect.objectContaining({
            code: "UNGROUNDED_EXTRACTION",
          }),
        ],
      });
    });

    it("should reject invented evidence", () => {
      const output = createOutput({
        observations: [
          createObservation({
            evidence: ["Incorrect installation"],
          }),
        ],
      });

      expect(validateAIOutput(output, context)).toMatchObject({
        status: "INVALID",
        violations: [
          expect.objectContaining({
            code: "UNGROUNDED_EVIDENCE",
          }),
        ],
      });
    });

    it("should reject unauthorized historical references", () => {
      const output = createOutput({
        observations: [
          createObservation({
            code: "POTENTIAL_DUPLICATE",
            relatedIssueIds: ["ISS-999"],
          }),
        ],
      });

      const result = validateAIOutput(output, context);

      expect(result).toMatchObject({
        status: "INVALID",
        violations: expect.arrayContaining([
          expect.objectContaining({
            code: "UNKNOWN_RELATED_ISSUE",
          }),
        ]),
      });
    });

    it("should reject the entire response if one observation is invalid", () => {
      const output = createOutput({
        observations: [
          createObservation(),
          createObservation({
            evidence: ["Invented evidence"],
          }),
        ],
      });

      const result = validateAIOutput(output, context);

      expect(result.status).toBe("INVALID");
      expect(result).not.toHaveProperty("findings");
      expect(result).not.toHaveProperty("extractedDetails");
    });

    it("should validate normalized schema output", () => {
      const output = createOutput({
        observations: [
          createObservation({
            evidence: ["  Water is dripping  "],
          }),
        ],
      });

      expect(validateAIOutput(output, context)).toMatchObject({
        status: "VALID",
        findings: [
          {
            evidence: ["Water is dripping"],
          },
        ],
      });
    });
  });

  describe("validation behavior", () => {
    it("should not mutate the original output", () => {
      const output = createOutput({
        observations: [
          createObservation({
            evidence: ["  Water is dripping  "],
          }),
        ],
      });

      const original = structuredClone(output);

      validateAIOutput(output, context);

      expect(output).toEqual(original);
    });

    it("should produce deterministic results", () => {
      const output = createOutput({
        observations: [createObservation()],
      });

      expect(validateAIOutput(output, context)).toEqual(
        validateAIOutput(output, context),
      );
    });

    it("should not retain findings between validations", () => {
      validateAIOutput(
        createOutput({
          observations: [createObservation()],
        }),
        context,
      );

      expect(validateAIOutput(createOutput(), context)).toMatchObject({
        status: "VALID",
        findings: [],
      });
    });

    it("should stop before grounding when schema validation fails", () => {
      const output = {
        ...createOutput(),
        approved: true,
        observations: [
          createObservation({
            evidence: ["Invented evidence"],
          }),
        ],
      };

      const result = validateAIOutput(output, context);

      expect(result.status).toBe("INVALID");

      if (result.status !== "INVALID") {
        throw new Error("Expected invalid output.");
      }

      expect(
        result.violations.every(
          (violation) => violation.code === "INVALID_RESPONSE_SCHEMA",
        ),
      ).toBe(true);
    });
  });
});
