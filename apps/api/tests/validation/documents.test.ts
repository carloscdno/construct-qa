import { describe, expect, it } from "vitest";
import { IssueDraftSchema, ValidationFindingSchema } from "@constructqa/shared";
import type { FindingCode, IssueDraft } from "@constructqa/shared";
import { loadDataset } from "../../src/data/dataset.js";
import { validateDocuments } from "../../src/validation/rules/documents.js";

const dataset = loadDataset();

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
});

function assess(overrides: Partial<IssueDraft> = {}) {
  const draft = IssueDraftSchema.parse({
    ...validDraft,
    ...overrides,
  });

  return validateDocuments({
    draft,
    dataset,
  });
}

interface DocumentScenario {
  name: string;
  overrides: Partial<IssueDraft>;
  expectedCodes: FindingCode[];
}

const scenarios: DocumentScenario[] = [
  {
    name: "document reference is omitted",
    overrides: {
      documentReference: undefined,
    },
    expectedCodes: [],
  },
  {
    name: "document reference is empty",
    overrides: {
      documentReference: {},
    },
    expectedCodes: ["MISSING_DOCUMENT_NUMBER", "MISSING_DOCUMENT_REVISION"],
  },
  {
    name: "document number is missing",
    overrides: {
      documentReference: {
        revision: "C",
      },
    },
    expectedCodes: ["MISSING_DOCUMENT_NUMBER"],
  },
  {
    name: "document revision is missing",
    overrides: {
      documentReference: {
        documentNumber: "PL-103",
      },
    },
    expectedCodes: ["MISSING_DOCUMENT_REVISION"],
  },
  {
    name: "document does not exist",
    overrides: {
      documentReference: {
        documentNumber: "UNKNOWN",
        revision: "A",
      },
    },
    expectedCodes: ["UNKNOWN_DOCUMENT"],
  },
  {
    name: "unknown document has no revision",
    overrides: {
      documentReference: {
        documentNumber: "UNKNOWN",
      },
    },
    expectedCodes: ["UNKNOWN_DOCUMENT", "MISSING_DOCUMENT_REVISION"],
  },
  {
    name: "document exists only in another project",
    overrides: {
      documentReference: {
        documentNumber: "AR-201",
        revision: "C",
      },
    },
    expectedCodes: ["UNKNOWN_DOCUMENT"],
  },
  {
    name: "project does not exist",
    overrides: {
      projectId: "PRJ-999",
    },
    expectedCodes: [],
  },
  {
    name: "project is missing",
    overrides: {
      projectId: undefined,
    },
    expectedCodes: [],
  },
  {
    name: "unknown project has an empty document reference",
    overrides: {
      projectId: "PRJ-999",
      documentReference: {},
    },
    expectedCodes: ["MISSING_DOCUMENT_NUMBER", "MISSING_DOCUMENT_REVISION"],
  },
  {
    name: "revision differs from the registered revision",
    overrides: {
      documentReference: {
        documentNumber: "PL-103",
        revision: "A",
      },
    },
    expectedCodes: ["DOCUMENT_REVISION_MISMATCH"],
  },
  {
    name: "document discipline differs from issue discipline",
    overrides: {
      discipline: "ELECTRICAL",
    },
    expectedCodes: ["DOCUMENT_DISCIPLINE_MISMATCH"],
  },
  {
    name: "both revision and discipline differ",
    overrides: {
      discipline: "ELECTRICAL",
      documentReference: {
        documentNumber: "PL-103",
        revision: "A",
      },
    },
    expectedCodes: [
      "DOCUMENT_REVISION_MISMATCH",
      "DOCUMENT_DISCIPLINE_MISMATCH",
    ],
  },
  {
    name: "all document information matches",
    overrides: {},
    expectedCodes: [],
  },
  {
    name: "issue discipline is missing",
    overrides: {
      discipline: undefined,
    },
    expectedCodes: [],
  },
  {
    name: "missing revision does not prevent discipline comparison",
    overrides: {
      discipline: "ELECTRICAL",
      documentReference: {
        documentNumber: "PL-103",
      },
    },
    expectedCodes: [
      "MISSING_DOCUMENT_REVISION",
      "DOCUMENT_DISCIPLINE_MISMATCH",
    ],
  },
  {
    name: "document number and revision are blank",
    overrides: {
      documentReference: {
        documentNumber: "",
        revision: "",
      },
    },
    expectedCodes: ["MISSING_DOCUMENT_NUMBER", "MISSING_DOCUMENT_REVISION"],
  },
  {
    name: "document number and revision contain only whitespace",
    overrides: {
      documentReference: {
        documentNumber: "   ",
        revision: "   ",
      },
    },
    expectedCodes: ["MISSING_DOCUMENT_NUMBER", "MISSING_DOCUMENT_REVISION"],
  },
  {
    name: "document reference is normalized by Zod",
    overrides: {
      documentReference: {
        documentNumber: " PL-103 ",
        revision: " C ",
      },
    },
    expectedCodes: [],
  },
  {
    name: "document number differs in letter case",
    overrides: {
      documentReference: {
        documentNumber: "pl-103",
        revision: "C",
      },
    },
    expectedCodes: ["UNKNOWN_DOCUMENT"],
  },
  {
    name: "revision differs in letter case",
    overrides: {
      documentReference: {
        documentNumber: "PL-103",
        revision: "c",
      },
    },
    expectedCodes: ["DOCUMENT_REVISION_MISMATCH"],
  },
  {
    name: "second project has its own matching revision",
    overrides: {
      projectId: "PRJ-002",
      locationId: "LOC-007",
      documentReference: {
        documentNumber: "PL-103",
        revision: "A",
      },
    },
    expectedCodes: [],
  },
  {
    name: "second project receives the first project's revision",
    overrides: {
      projectId: "PRJ-002",
      locationId: "LOC-007",
    },
    expectedCodes: ["DOCUMENT_REVISION_MISMATCH"],
  },
];

describe("validateDocuments", () => {
  describe("business rule scenarios", () => {
    it.each(scenarios)(
      "should return expected findings when $name",
      ({ overrides, expectedCodes }) => {
        const findings = assess(overrides);

        const actualCodes = findings.map((finding) => finding.code);

        expect(actualCodes.sort()).toEqual([...expectedCodes].sort());
      },
    );
  });

  describe("finding contracts", () => {
    it("should produce the expected missing document number finding", () => {
      const findings = assess({
        documentReference: {
          revision: "C",
        },
      });

      expect(findings).toHaveLength(1);

      expect(findings[0]).toMatchObject({
        code: "MISSING_DOCUMENT_NUMBER",
        source: "DETERMINISTIC",
        severity: "WARNING",
        category: "COMPLETENESS",
        field: "documentReference.documentNumber",
      });
    });

    it("should produce the expected missing revision finding", () => {
      const findings = assess({
        documentReference: {
          documentNumber: "PL-103",
        },
      });

      expect(findings).toHaveLength(1);

      expect(findings[0]).toMatchObject({
        code: "MISSING_DOCUMENT_REVISION",
        source: "DETERMINISTIC",
        severity: "WARNING",
        category: "COMPLETENESS",
        field: "documentReference.revision",
      });
    });

    it("should produce the expected unknown document finding", () => {
      const findings = assess({
        documentReference: {
          documentNumber: "UNKNOWN",
          revision: "A",
        },
      });

      expect(findings).toHaveLength(1);

      expect(findings[0]).toMatchObject({
        code: "UNKNOWN_DOCUMENT",
        source: "DETERMINISTIC",
        severity: "WARNING",
        category: "REFERENCE",
        field: "documentReference.documentNumber",
      });
    });

    it("should produce the expected revision mismatch finding", () => {
      const findings = assess({
        documentReference: {
          documentNumber: "PL-103",
          revision: "A",
        },
      });

      expect(findings).toHaveLength(1);

      expect(findings[0]).toMatchObject({
        code: "DOCUMENT_REVISION_MISMATCH",
        source: "DETERMINISTIC",
        severity: "WARNING",
        category: "CONSISTENCY",
        field: "documentReference.revision",
      });
    });

    it("should produce an informational discipline mismatch finding", () => {
      const findings = assess({
        discipline: "ELECTRICAL",
      });

      expect(findings).toHaveLength(1);

      expect(findings[0]).toMatchObject({
        code: "DOCUMENT_DISCIPLINE_MISMATCH",
        source: "DETERMINISTIC",
        severity: "INFO",
        category: "CONSISTENCY",
        field: "documentReference",
      });
    });

    it("should provide evidence for an unknown document", () => {
      const findings = assess({
        documentReference: {
          documentNumber: "UNKNOWN",
          revision: "A",
        },
      });

      expect(findings).toHaveLength(1);

      const evidence = findings[0]?.evidence.join(" ");

      expect(evidence).toContain("PRJ-001");
      expect(evidence).toContain("UNKNOWN");
    });

    it("should provide evidence for a revision mismatch", () => {
      const findings = assess({
        documentReference: {
          documentNumber: "PL-103",
          revision: "A",
        },
      });

      expect(findings).toHaveLength(1);

      expect(findings[0]?.evidence).toEqual(
        expect.arrayContaining([
          "Document number: PL-103",
          "Provided revision: A",
          "Registered revision: C",
        ]),
      );
    });

    it("should provide evidence for a discipline mismatch", () => {
      const findings = assess({
        discipline: "ELECTRICAL",
      });

      expect(findings).toHaveLength(1);

      expect(findings[0]?.evidence).toEqual(
        expect.arrayContaining([
          "Issue discipline: ELECTRICAL",
          "Document discipline: PLUMBING",
        ]),
      );
    });

    it("should produce schema-valid findings", () => {
      const findings = [
        ...assess({
          documentReference: {},
        }),
        ...assess({
          documentReference: {
            documentNumber: "UNKNOWN",
            revision: "A",
          },
        }),
        ...assess({
          discipline: "ELECTRICAL",
          documentReference: {
            documentNumber: "PL-103",
            revision: "A",
          },
        }),
      ];

      expect(findings).toHaveLength(5);

      for (const finding of findings) {
        expect(ValidationFindingSchema.safeParse(finding).success).toBe(true);
      }
    });
  });

  describe("function behavior", () => {
    it("should not modify the validation context", () => {
      const context = {
        draft: IssueDraftSchema.parse({
          ...validDraft,
          documentReference: {
            documentNumber: "PL-103",
            revision: "A",
          },
        }),
        dataset: structuredClone(dataset),
      };

      const original = structuredClone(context);

      validateDocuments(context);

      expect(context).toEqual(original);
    });

    it("should produce consistent results for the same input", () => {
      const overrides = {
        documentReference: {
          documentNumber: "PL-103",
          revision: "A",
        },
      };

      expect(assess(overrides)).toEqual(assess(overrides));
    });

    it("should use the supplied dataset instead of hardcoded revisions", () => {
      const customDataset = structuredClone(dataset);

      const document = customDataset.documents.find(
        (item) =>
          item.projectId === "PRJ-001" && item.documentNumber === "PL-103",
      );

      if (!document) {
        throw new Error("Required test document not found.");
      }

      document.currentRevision = "A";

      const draft = IssueDraftSchema.parse({
        ...validDraft,
        documentReference: {
          documentNumber: "PL-103",
          revision: "A",
        },
      });

      expect(
        validateDocuments({
          draft,
          dataset: customDataset,
        }),
      ).toEqual([]);

      expect(
        validateDocuments({
          draft,
          dataset,
        }).map((finding) => finding.code),
      ).toEqual(["DOCUMENT_REVISION_MISMATCH"]);
    });
  });
});
