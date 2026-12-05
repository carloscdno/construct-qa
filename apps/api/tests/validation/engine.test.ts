import { describe, expect, it } from "vitest";
import { IssueDraftSchema, ValidationResultSchema } from "@constructqa/shared";
import type { IssueDraft } from "@constructqa/shared";
import { loadDataset } from "../../src/data/dataset.js";
import { assessIssue } from "../../src/validation/engine.js";
import type { AssessmentDependencies } from "../../src/validation/engine.js";
import { ZodError } from "zod";

const dataset = loadDataset();

const dependencies: AssessmentDependencies = {
  generateId: () => "ASSESSMENT-001",
  now: () => new Date("2026-12-05T12:00:00.000Z"),
};

const validDraft = IssueDraftSchema.parse({
  projectId: "PRJ-001",
  title: "Water leakage below bathroom sink",
  description: "Water is dripping from the pipe connection.",
  discipline: "PLUMBING",
  locationId: "LOC-001",
  documentReference: {
    documentNumber: "PL-103",
    revision: "C",
  },
  evidence: [
    {
      type: "PHOTO",
      fileName: "water-leak.jpg",
    },
  ],
});

function assess(overrides: Partial<IssueDraft> = {}) {
  const draft = IssueDraftSchema.parse({
    ...validDraft,
    ...overrides,
  });

  return assessIssue({ draft, dataset }, dependencies);
}

describe("assessIssue", () => {
  describe("integrated business rules", () => {
    it("should assess a complete issue without findings", () => {
      const result = assess();

      expect(result.findings).toEqual([]);
      expect(result.status).toBe("NO_BLOCKING_FINDINGS");
    });

    it("should report all applicable findings for an empty draft", () => {
      const draft = IssueDraftSchema.parse({});

      const result = assessIssue({ draft, dataset }, dependencies);

      expect(result.status).toBe("INCOMPLETE");

      expect(result.findings.map((finding) => finding.code)).toEqual([
        "MISSING_PROJECT",
        "MISSING_TITLE",
        "MISSING_DESCRIPTION",
        "MISSING_DISCIPLINE",
        "MISSING_LOCATION",
        "MISSING_EVIDENCE",
      ]);
    });

    it("should not block an issue with missing evidence only", () => {
      const result = assess({
        evidence: [],
      });

      expect(result.status).toBe("NO_BLOCKING_FINDINGS");

      expect(result.findings.map((finding) => finding.code)).toEqual([
        "MISSING_EVIDENCE",
      ]);
    });

    it("should require review when a document revision differs", () => {
      const result = assess({
        documentReference: {
          documentNumber: "PL-103",
          revision: "A",
        },
      });

      expect(result.status).toBe("NEEDS_REVIEW");

      expect(result.findings.map((finding) => finding.code)).toEqual([
        "DOCUMENT_REVISION_MISMATCH",
      ]);
    });

    it("should continue evaluating after an error is found", () => {
      const result = assess({
        title: "",
        documentReference: {
          documentNumber: "PL-103",
          revision: "A",
        },
        evidence: [],
      });

      expect(result.status).toBe("INCOMPLETE");

      expect(result.findings.map((finding) => finding.code)).toEqual([
        "MISSING_TITLE",
        "DOCUMENT_REVISION_MISMATCH",
        "MISSING_EVIDENCE",
      ]);

      expect(result.findings.map((finding) => finding.severity)).toEqual([
        "ERROR",
        "WARNING",
        "INFO",
      ]);
    });

    it("should prioritize warnings over informational findings", () => {
      const result = assess({
        documentReference: {
          documentNumber: "PL-103",
          revision: "A",
        },
        evidence: [],
      });

      expect(result.status).toBe("NEEDS_REVIEW");

      expect(result.findings.map((finding) => finding.code)).toEqual([
        "DOCUMENT_REVISION_MISMATCH",
        "MISSING_EVIDENCE",
      ]);
    });

    it("should suppress dependent checks for an unknown project", () => {
      const result = assess({
        projectId: "PRJ-999",
      });

      expect(result.status).toBe("INCOMPLETE");

      expect(result.findings.map((finding) => finding.code)).toEqual([
        "UNKNOWN_PROJECT",
      ]);
    });

    it("should evaluate an empty document reference", () => {
      const result = assess({
        documentReference: {},
      });

      expect(result.status).toBe("NEEDS_REVIEW");

      expect(result.findings.map((finding) => finding.code)).toEqual([
        "MISSING_DOCUMENT_NUMBER",
        "MISSING_DOCUMENT_REVISION",
      ]);
    });

    it("should preserve independent checks when the project is unknown", () => {
      const result = assess({
        projectId: "PRJ-999",
        documentReference: {},
        evidence: [],
      });

      expect(result.status).toBe("INCOMPLETE");

      expect(result.findings.map((finding) => finding.code)).toEqual([
        "UNKNOWN_PROJECT",
        "MISSING_DOCUMENT_NUMBER",
        "MISSING_DOCUMENT_REVISION",
        "MISSING_EVIDENCE",
      ]);
    });

    it("should use project-specific document revisions", () => {
      const result = assess({
        projectId: "PRJ-002",
        locationId: "LOC-007",
        documentReference: {
          documentNumber: "PL-103",
          revision: "A",
        },
      });

      expect(result.findings).toEqual([]);
      expect(result.status).toBe("NO_BLOCKING_FINDINGS");
    });
  });

  describe("assessment metadata", () => {
    it("should use the supplied assessment identifier", () => {
      expect(assess().assessmentId).toBe("ASSESSMENT-001");
    });

    it("should use the supplied timestamp in ISO format", () => {
      expect(assess().assessedAt).toBe("2026-12-05T12:00:00.000Z");
    });

    it("should indicate that AI analysis was not requested", () => {
      expect(assess().aiAnalysis).toEqual({
        status: "NOT_REQUESTED",
      });
    });

    it("should generate a UUID by default", () => {
      const result = assessIssue({
        draft: validDraft,
        dataset,
      });

      expect(result.assessmentId).toMatch(
        /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
      );
    });

    it("should generate different identifiers for separate assessments", () => {
      const first = assessIssue({
        draft: validDraft,
        dataset,
      });

      const second = assessIssue({
        draft: validDraft,
        dataset,
      });

      expect(first.assessmentId).not.toBe(second.assessmentId);
    });

    it("should generate a current timestamp by default", () => {
      const before = Date.now();

      const result = assessIssue({
        draft: validDraft,
        dataset,
      });

      const after = Date.now();
      const timestamp = Date.parse(result.assessedAt);

      expect(timestamp).toBeGreaterThanOrEqual(before);
      expect(timestamp).toBeLessThanOrEqual(after);
    });
  });

  describe("result contract", () => {
    it("should produce a schema-valid assessment", () => {
      const result = assess({
        title: "",
        evidence: [],
      });

      expect(ValidationResultSchema.safeParse(result).success).toBe(true);
    });

    it("should contain only deterministic findings", () => {
      const result = assess({
        title: "",
        evidence: [],
      });

      expect(result.findings).toHaveLength(2);

      expect(
        result.findings.every((finding) => finding.source === "DETERMINISTIC"),
      ).toBe(true);
    });

    it("should not generate duplicate finding codes for the same condition", () => {
      const result = assess({
        title: "",
        description: "",
        documentReference: {},
        evidence: [],
      });

      const codes = result.findings.map((finding) => finding.code);

      expect(codes).toHaveLength(5);
      expect(new Set(codes).size).toBe(codes.length);
    });

    it("should reject an invalid generated assessment identifier", () => {
      const runAssessment = () =>
        assessIssue(
          { draft: validDraft, dataset },
          {
            ...dependencies,
            generateId: () => "",
          },
        );

      expect(runAssessment).toThrow(ZodError);

      expect(runAssessment).toThrow(
        expect.objectContaining({
          issues: expect.arrayContaining([
            expect.objectContaining({
              path: ["assessmentId"],
            }),
          ]),
        }),
      );
    });
  });

  describe("function behavior", () => {
    it("should not modify the validation context", () => {
      const context = {
        draft: structuredClone(validDraft),
        dataset: structuredClone(dataset),
      };

      context.draft.evidence = [];
      context.draft.title = "";

      const original = structuredClone(context);

      assessIssue(context, dependencies);

      expect(context).toEqual(original);
    });

    it("should produce identical results with controlled dependencies", () => {
      const overrides = {
        title: "",
        evidence: [],
      };

      expect(assess(overrides)).toEqual(assess(overrides));
    });

    it("should produce identical findings and status across independent assessments", () => {
      const draft = IssueDraftSchema.parse({
        ...validDraft,
        evidence: [],
      });

      const first = assessIssue({ draft, dataset });
      const second = assessIssue({ draft, dataset });

      expect(first.findings).toEqual(second.findings);
      expect(first.status).toBe(second.status);
    });

    it("should not retain findings between assessments", () => {
      const first = assess({
        title: "",
        evidence: [],
      });

      const second = assess();

      expect(first.findings).toHaveLength(2);
      expect(second.findings).toEqual([]);
      expect(second.status).toBe("NO_BLOCKING_FINDINGS");
    });
  });
});
