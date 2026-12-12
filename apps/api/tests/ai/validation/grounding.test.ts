import { describe, expect, it } from "vitest";
import type { AIObservation, AIResponse } from "@constructqa/shared";
import type { AIAnalysisContext } from "../../../src/ai/types.js";
import { validateGrounding } from "../../../src/ai/validation/grounding.js";

const context: AIAnalysisContext = {
  projectId: "PRJ-001",
  title: "Water leakage below bathroom sink",
  description: "Water is dripping from the cold water pipe connection.",
  discipline: "PLUMBING",
  locationId: "LOC-001",
  location: {
    id: "LOC-001",
    building: "Building A",
    level: "Level 03",
    zone: "Unit 301",
  },
  locationDetails: "Unit 301",
  referencedDocument: {
    documentNumber: "PL-103",
    title: "Level 03 Plumbing Layout",
    discipline: "PLUMBING",
    currentRevision: "C",
  },
  historicalIssues: [
    {
      id: "ISS-001",
      title: "Bathroom pipe leakage",
      description: "Water leakage observed at the cold water connection.",
      discipline: "PLUMBING",
      locationId: "LOC-001",
      status: "OPEN",
    },
    {
      id: "ISS-002",
      title: "Damaged floor tiles",
      description: "Three floor tiles are damaged near the entrance.",
      discipline: "ARCHITECTURAL",
      locationId: "LOC-003",
      status: "CLOSED",
    },
  ],
};

function createResponse(overrides: Partial<AIResponse> = {}): AIResponse {
  return {
    extractedDetails: {
      affectedComponent: "cold water pipe connection",
      observedCondition: "Water is dripping",
      reportedLocation: "below bathroom sink",
    },
    observations: [],
    ...overrides,
  };
}

function createObservation(
  overrides: Partial<AIObservation> = {},
): AIObservation {
  return {
    code: "AMBIGUOUS_DESCRIPTION",
    message: "Additional clarification may be useful.",
    recommendation: "Clarify the reported condition.",
    evidence: ["Water is dripping"],
    relatedIssueIds: [],
    ...overrides,
  };
}

function createDuplicate(
  overrides: Partial<AIObservation> = {},
): AIObservation {
  return createObservation({
    code: "POTENTIAL_DUPLICATE",
    evidence: ["Water is dripping", "Water leakage observed"],
    relatedIssueIds: ["ISS-001"],
    ...overrides,
  });
}

describe("validateGrounding", () => {
  describe("extracted details", () => {
    it("should accept grounded extracted details", () => {
      expect(validateGrounding(createResponse(), context)).toEqual([]);
    });

    it("should accept unknown extracted details", () => {
      const response = createResponse({
        extractedDetails: {
          affectedComponent: null,
          observedCondition: null,
          reportedLocation: null,
        },
      });

      expect(validateGrounding(response, context)).toEqual([]);
    });

    it.each([
      ["affectedComponent", "Damaged PVC pipe"],
      ["observedCondition", "Incorrect installation"],
      ["reportedLocation", "Unit 999"],
    ] as const)("should reject invented %s", (field, value) => {
      const response = createResponse();

      response.extractedDetails[field] = value;

      expect(validateGrounding(response, context)).toEqual([
        expect.objectContaining({
          code: "UNGROUNDED_EXTRACTION",
          path: `extractedDetails.${field}`,
        }),
      ]);
    });

    it("should reject extraction from historical issues", () => {
      const response = createResponse();

      response.extractedDetails.affectedComponent = "Three floor tiles";

      expect(validateGrounding(response, context)).toContainEqual(
        expect.objectContaining({
          code: "UNGROUNDED_EXTRACTION",
        }),
      );
    });

    it("should reject extraction from locationDetails", () => {
      const response = createResponse();

      response.extractedDetails.reportedLocation = "Unit 301";

      expect(validateGrounding(response, context)).toContainEqual(
        expect.objectContaining({
          code: "UNGROUNDED_EXTRACTION",
          path: "extractedDetails.reportedLocation",
        }),
      );
    });

    it("should reject extraction from structured identifiers", () => {
      const response = createResponse();

      response.extractedDetails.reportedLocation = "LOC-001";

      expect(validateGrounding(response, context)).toContainEqual(
        expect.objectContaining({
          code: "UNGROUNDED_EXTRACTION",
        }),
      );
    });

    it("should reject extraction from resolved location or referencedDocument metadata", () => {
      const locationExtract = createResponse();
      locationExtract.extractedDetails.reportedLocation = "Building A";

      expect(validateGrounding(locationExtract, context)).toContainEqual(
        expect.objectContaining({
          code: "UNGROUNDED_EXTRACTION",
          path: "extractedDetails.reportedLocation",
        }),
      );

      const docExtract = createResponse();
      docExtract.extractedDetails.affectedComponent =
        "Level 03 Plumbing Layout";

      expect(validateGrounding(docExtract, context)).toContainEqual(
        expect.objectContaining({
          code: "UNGROUNDED_EXTRACTION",
          path: "extractedDetails.affectedComponent",
        }),
      );
    });

    it("should enforce case-sensitive matching", () => {
      const response = createResponse();

      response.extractedDetails.observedCondition = "water is dripping";

      expect(validateGrounding(response, context)).toContainEqual(
        expect.objectContaining({
          code: "UNGROUNDED_EXTRACTION",
        }),
      );
    });

    it("should reject text assembled across fields", () => {
      const response = createResponse();

      response.extractedDetails.observedCondition = "sink Water";

      expect(validateGrounding(response, context)).toContainEqual(
        expect.objectContaining({
          code: "UNGROUNDED_EXTRACTION",
        }),
      );
    });
  });

  describe("current issue evidence", () => {
    it.each(["AMBIGUOUS_DESCRIPTION", "INCONSISTENT_DESCRIPTION"] as const)(
      "should accept current issue evidence for %s",
      (code) => {
        const response = createResponse({
          observations: [createObservation({ code })],
        });

        expect(validateGrounding(response, context)).toEqual([]);
      },
    );

    it("should accept evidence from the current title", () => {
      const response = createResponse({
        observations: [
          createObservation({
            evidence: ["Water leakage"],
          }),
        ],
      });

      expect(validateGrounding(response, context)).toEqual([]);
    });

    it("should accept evidence from locationDetails", () => {
      const response = createResponse({
        observations: [
          createObservation({
            evidence: ["Unit 301"],
          }),
        ],
      });

      expect(validateGrounding(response, context)).toEqual([]);
    });

    it.each(["AMBIGUOUS_DESCRIPTION", "INCONSISTENT_DESCRIPTION"] as const)(
      "should reject historical evidence for %s",
      (code) => {
        const response = createResponse({
          observations: [
            createObservation({
              code,
              evidence: ["Three floor tiles"],
            }),
          ],
        });

        expect(validateGrounding(response, context)).toContainEqual(
          expect.objectContaining({
            code: "UNGROUNDED_EVIDENCE",
            path: "observations.0.evidence.0",
          }),
        );
      },
    );

    it("should reject invented evidence", () => {
      const response = createResponse({
        observations: [
          createObservation({
            evidence: ["The pipe is fractured"],
          }),
        ],
      });

      expect(validateGrounding(response, context)).toContainEqual(
        expect.objectContaining({
          code: "UNGROUNDED_EVIDENCE",
        }),
      );
    });

    it("should reject partially grounded evidence arrays", () => {
      const response = createResponse({
        observations: [
          createObservation({
            evidence: ["Water is dripping", "Invented evidence"],
          }),
        ],
      });

      expect(validateGrounding(response, context)).toContainEqual(
        expect.objectContaining({
          code: "UNGROUNDED_EVIDENCE",
          path: "observations.0.evidence.1",
        }),
      );
    });

    it("should accept grounded text + structured location evidence for DEF-001 inconsistency", () => {
      const locationMismatchContext: AIAnalysisContext = {
        ...context,
        title: "Crack on a wall of unit 907",
        description: "There's a crack on a wall",
        locationId: "LOC-002",
        location: {
          id: "LOC-002",
          building: "Building A",
          level: "Level 03",
          zone: "Unit 302",
        },
        locationDetails: undefined,
      };

      const response = createResponse({
        extractedDetails: {
          affectedComponent: "wall",
          observedCondition: "crack",
          reportedLocation: "unit 907",
        },
        observations: [
          createObservation({
            code: "INCONSISTENT_DESCRIPTION",
            evidence: ["unit 907", "Unit 302"],
          }),
        ],
      });

      expect(validateGrounding(response, locationMismatchContext)).toEqual([]);
    });

    it("should accept grounded text + discipline/document evidence for DEF-002 inconsistency", () => {
      const tradeMismatchContext: AIAnalysisContext = {
        ...context,
        title: "Light fixtures are not turning on",
        description: "Ceiling light fixtures do not power on in Unit 301.",
        discipline: "PLUMBING",
        referencedDocument: {
          documentNumber: "PL-103",
          title: "Level 03 Plumbing Layout",
          discipline: "PLUMBING",
          currentRevision: "C",
        },
      };

      const response = createResponse({
        extractedDetails: {
          affectedComponent: "Light fixtures",
          observedCondition: "not turning on",
          reportedLocation: "Unit 301",
        },
        observations: [
          createObservation({
            code: "INCONSISTENT_DESCRIPTION",
            evidence: [
              "Light fixtures are not turning on",
              "PLUMBING",
              "PL-103",
              "Level 03 Plumbing Layout",
            ],
          }),
        ],
      });

      expect(validateGrounding(response, tradeMismatchContext)).toEqual([]);
    });

    it("should reject INCONSISTENT_DESCRIPTION that cites only structured metadata without text evidence", () => {
      const response = createResponse({
        observations: [
          createObservation({
            code: "INCONSISTENT_DESCRIPTION",
            evidence: ["PLUMBING", "PL-103"],
          }),
        ],
      });

      expect(validateGrounding(response, context)).toContainEqual(
        expect.objectContaining({
          code: "MISSING_CURRENT_ISSUE_EVIDENCE",
          path: "observations.0.evidence",
        }),
      );
    });

    it("should reject structured metadata evidence for AMBIGUOUS_DESCRIPTION", () => {
      const response = createResponse({
        observations: [
          createObservation({
            code: "AMBIGUOUS_DESCRIPTION",
            evidence: ["Water is dripping", "Level 03 Plumbing Layout"],
          }),
        ],
      });

      expect(validateGrounding(response, context)).toContainEqual(
        expect.objectContaining({
          code: "UNGROUNDED_EVIDENCE",
          path: "observations.0.evidence.1",
        }),
      );
    });
  });

  describe("duplicate evidence", () => {
    it("should accept grounded duplicate observations", () => {
      const response = createResponse({
        observations: [createDuplicate()],
      });

      expect(validateGrounding(response, context)).toEqual([]);
    });

    it("should reject unknown historical issue IDs", () => {
      const response = createResponse({
        observations: [
          createDuplicate({
            relatedIssueIds: ["ISS-999"],
          }),
        ],
      });

      expect(validateGrounding(response, context)).toContainEqual(
        expect.objectContaining({
          code: "UNKNOWN_RELATED_ISSUE",
          path: "observations.0.relatedIssueIds.0",
        }),
      );
    });

    it("should reject references when no candidates exist", () => {
      const response = createResponse({
        observations: [createDuplicate()],
      });

      expect(
        validateGrounding(response, {
          ...context,
          historicalIssues: [],
        }),
      ).toContainEqual(
        expect.objectContaining({
          code: "UNKNOWN_RELATED_ISSUE",
        }),
      );
    });

    it("should require current issue evidence", () => {
      const response = createResponse({
        observations: [
          createDuplicate({
            evidence: ["Water leakage observed"],
          }),
        ],
      });

      expect(validateGrounding(response, context)).toContainEqual(
        expect.objectContaining({
          code: "MISSING_CURRENT_ISSUE_EVIDENCE",
        }),
      );
    });

    it("should require historical issue evidence", () => {
      const response = createResponse({
        observations: [
          createDuplicate({
            evidence: ["Water is dripping"],
          }),
        ],
      });

      expect(validateGrounding(response, context)).toContainEqual(
        expect.objectContaining({
          code: "MISSING_HISTORICAL_ISSUE_EVIDENCE",
        }),
      );
    });

    it("should reject evidence from unrelated candidates", () => {
      const response = createResponse({
        observations: [
          createDuplicate({
            evidence: [
              "Water is dripping",
              "Water leakage observed",
              "Three floor tiles",
            ],
          }),
        ],
      });

      expect(validateGrounding(response, context)).toContainEqual(
        expect.objectContaining({
          code: "UNGROUNDED_EVIDENCE",
          path: "observations.0.evidence.2",
        }),
      );
    });

    it("should require evidence for every referenced issue", () => {
      const response = createResponse({
        observations: [
          createDuplicate({
            relatedIssueIds: ["ISS-001", "ISS-002"],
          }),
        ],
      });

      expect(validateGrounding(response, context)).toContainEqual(
        expect.objectContaining({
          code: "MISSING_HISTORICAL_ISSUE_EVIDENCE",
          path: "observations.0.relatedIssueIds.1",
        }),
      );
    });

    it("should accept grounded evidence for multiple references", () => {
      const response = createResponse({
        observations: [
          createDuplicate({
            relatedIssueIds: ["ISS-001", "ISS-002"],
            evidence: [
              "Water is dripping",
              "Water leakage observed",
              "Three floor tiles",
            ],
          }),
        ],
      });

      expect(validateGrounding(response, context)).toEqual([]);
    });

    it("should allow shared evidence present in both sources", () => {
      const response = createResponse({
        observations: [
          createDuplicate({
            evidence: ["cold water"],
          }),
        ],
      });

      expect(validateGrounding(response, context)).toEqual([]);
    });

    it("should reject invented duplicate evidence", () => {
      const response = createResponse({
        observations: [
          createDuplicate({
            evidence: [
              "Water is dripping",
              "Water leakage observed",
              "Confirmed identical root cause",
            ],
          }),
        ],
      });

      expect(validateGrounding(response, context)).toContainEqual(
        expect.objectContaining({
          code: "UNGROUNDED_EVIDENCE",
        }),
      );
    });
  });

  describe("validation behavior", () => {
    it("should collect violations across observations", () => {
      const response = createResponse({
        observations: [
          createObservation({
            evidence: ["Invented evidence"],
          }),
          createDuplicate({
            relatedIssueIds: ["ISS-999"],
          }),
        ],
      });

      const violations = validateGrounding(response, context);

      expect(violations).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            code: "UNGROUNDED_EVIDENCE",
            path: "observations.0.evidence.0",
          }),
          expect.objectContaining({
            code: "UNKNOWN_RELATED_ISSUE",
            path: "observations.1.relatedIssueIds.0",
          }),
        ]),
      );
    });

    it("should not mutate its inputs", () => {
      const response = createResponse({
        observations: [createDuplicate()],
      });

      const originalResponse = structuredClone(response);
      const originalContext = structuredClone(context);

      validateGrounding(response, context);

      expect(response).toEqual(originalResponse);
      expect(context).toEqual(originalContext);
    });

    it("should produce deterministic validation results", () => {
      const response = createResponse({
        observations: [
          createDuplicate({
            relatedIssueIds: ["ISS-999"],
          }),
        ],
      });

      expect(validateGrounding(response, context)).toEqual(
        validateGrounding(response, context),
      );
    });
  });
});
