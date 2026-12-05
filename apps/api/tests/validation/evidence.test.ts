import { describe, expect, it } from "vitest";
import {
  IssueDraftSchema,
  ValidationFindingSchema,
  deriveAssessmentStatus,
} from "@constructqa/shared";
import type { EvidenceMetadata, EvidenceType } from "@constructqa/shared";
import { loadDataset } from "../../src/data/dataset.js";
import { validateEvidence } from "../../src/validation/rules/evidence.js";

const dataset = loadDataset();

function assess(evidence?: EvidenceMetadata[]) {
  const draft = IssueDraftSchema.parse({
    evidence,
  });

  return validateEvidence({
    draft,
    dataset,
  });
}

function createEvidence(count: number): EvidenceMetadata[] {
  return Array.from({ length: count }, (_, index) => ({
    type: "PHOTO",
    fileName: `evidence-${index + 1}.jpg`,
  }));
}

const evidenceTypes: EvidenceType[] = ["PHOTO", "VIDEO", "DOCUMENT", "OTHER"];

describe("validateEvidence", () => {
  describe("business rule scenarios", () => {
    it("should report missing evidence when evidence is omitted", () => {
      const findings = assess();

      expect(findings).toHaveLength(1);
      expect(findings[0]?.code).toBe("MISSING_EVIDENCE");
    });

    it("should report missing evidence when the array is empty", () => {
      const findings = assess([]);

      expect(findings).toHaveLength(1);
      expect(findings[0]?.code).toBe("MISSING_EVIDENCE");
    });

    it.each([1, 2, 19, 20])(
      "should not report missing evidence when %i records exist",
      (count) => {
        expect(assess(createEvidence(count))).toEqual([]);
      },
    );

    it.each(evidenceTypes)(
      "should accept evidence metadata of type %s",
      (type) => {
        const findings = assess([
          {
            type,
            fileName: "evidence-file",
          },
        ]);

        expect(findings).toEqual([]);
      },
    );

    it("should accept evidence metadata without a description", () => {
      const findings = assess([
        {
          type: "PHOTO",
          fileName: "water-leak.jpg",
        },
      ]);

      expect(findings).toEqual([]);
    });

    it("should accept evidence metadata with a description", () => {
      const findings = assess([
        {
          type: "PHOTO",
          fileName: "water-leak.jpg",
          description: "Water leakage below the sink.",
        },
      ]);

      expect(findings).toEqual([]);
    });
  });

  describe("finding contracts", () => {
    it("should produce the expected missing evidence finding", () => {
      const findings = assess([]);

      expect(findings).toHaveLength(1);

      expect(findings[0]).toMatchObject({
        code: "MISSING_EVIDENCE",
        source: "DETERMINISTIC",
        severity: "INFO",
        category: "COMPLETENESS",
        field: "evidence",
      });
    });

    it("should produce a schema-valid finding", () => {
      const findings = assess([]);

      expect(findings).toHaveLength(1);

      expect(ValidationFindingSchema.safeParse(findings[0]).success).toBe(true);
    });

    it("should not produce a blocking assessment status", () => {
      const findings = assess([]);

      expect(findings).toHaveLength(1);

      expect(deriveAssessmentStatus(findings)).toBe("NO_BLOCKING_FINDINGS");
    });
  });

  describe("function behavior", () => {
    it("should not modify the validation context", () => {
      const context = {
        draft: IssueDraftSchema.parse({
          evidence: createEvidence(2),
        }),
        dataset: structuredClone(dataset),
      };

      const original = structuredClone(context);

      validateEvidence(context);

      expect(context).toEqual(original);
    });

    it("should produce consistent results for the same input", () => {
      expect(assess([])).toEqual(assess([]));
    });

    it("should evaluate evidence independently of project existence", () => {
      const draft = IssueDraftSchema.parse({
        projectId: "PRJ-999",
        evidence: [],
      });

      const findings = validateEvidence({
        draft,
        dataset,
      });

      expect(findings).toHaveLength(1);
      expect(findings[0]?.code).toBe("MISSING_EVIDENCE");
    });
  });
});
