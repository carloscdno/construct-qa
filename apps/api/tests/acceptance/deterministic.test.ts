import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { FastifyInstance } from "fastify";
import { ValidationResultSchema } from "@constructqa/shared";
import type {
  AssessmentStatus,
  FindingCode,
  IssueDraft,
} from "@constructqa/shared";
import { buildApp } from "../../src/app.js";

const validDraft: IssueDraft = {
  projectId: "PRJ-001",
  title: "Water leakage below bathroom sink",
  description: "Water is dripping from the cold water pipe connection.",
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
};

interface AcceptanceScenario {
  id: string;
  name: string;
  payload: Partial<IssueDraft>;
  expectedStatus: AssessmentStatus;
  expectedCodes: FindingCode[];
}

function createDraft(overrides: Partial<IssueDraft> = {}): IssueDraft {
  return {
    ...structuredClone(validDraft),
    ...overrides,
  };
}

const scenarios: AcceptanceScenario[] = [
  {
    id: "TC-001",
    name: "Complete issue",
    payload: createDraft(),
    expectedStatus: "NO_BLOCKING_FINDINGS",
    expectedCodes: [],
  },
  {
    id: "TC-002",
    name: "Missing project",
    payload: createDraft({
      projectId: undefined,
    }),
    expectedStatus: "INCOMPLETE",
    expectedCodes: ["MISSING_PROJECT"],
  },
  {
    id: "TC-003",
    name: "Empty title",
    payload: createDraft({
      title: "",
    }),
    expectedStatus: "INCOMPLETE",
    expectedCodes: ["MISSING_TITLE"],
  },
  {
    id: "TC-004",
    name: "Whitespace description",
    payload: createDraft({
      description: "   ",
    }),
    expectedStatus: "INCOMPLETE",
    expectedCodes: ["MISSING_DESCRIPTION"],
  },
  {
    id: "TC-005",
    name: "Missing discipline",
    payload: createDraft({
      discipline: undefined,
    }),
    expectedStatus: "INCOMPLETE",
    expectedCodes: ["MISSING_DISCIPLINE"],
  },
  {
    id: "TC-006",
    name: "Missing location",
    payload: createDraft({
      locationId: undefined,
    }),
    expectedStatus: "INCOMPLETE",
    expectedCodes: ["MISSING_LOCATION"],
  },
  {
    id: "TC-007",
    name: "Unknown project",
    payload: createDraft({
      projectId: "PRJ-999",
    }),
    expectedStatus: "INCOMPLETE",
    expectedCodes: ["UNKNOWN_PROJECT"],
  },
  {
    id: "TC-008",
    name: "Unknown location",
    payload: createDraft({
      locationId: "LOC-999",
    }),
    expectedStatus: "INCOMPLETE",
    expectedCodes: ["UNKNOWN_LOCATION"],
  },
  {
    id: "TC-009",
    name: "Cross-project location",
    payload: createDraft({
      locationId: "LOC-007",
    }),
    expectedStatus: "INCOMPLETE",
    expectedCodes: ["LOCATION_PROJECT_MISMATCH"],
  },
  {
    id: "TC-010",
    name: "No document reference",
    payload: createDraft({
      documentReference: undefined,
    }),
    expectedStatus: "NO_BLOCKING_FINDINGS",
    expectedCodes: [],
  },
  {
    id: "TC-011",
    name: "Empty document reference",
    payload: createDraft({
      documentReference: {},
    }),
    expectedStatus: "NEEDS_REVIEW",
    expectedCodes: ["MISSING_DOCUMENT_NUMBER", "MISSING_DOCUMENT_REVISION"],
  },
  {
    id: "TC-012",
    name: "Missing document revision",
    payload: createDraft({
      documentReference: {
        documentNumber: "PL-103",
      },
    }),
    expectedStatus: "NEEDS_REVIEW",
    expectedCodes: ["MISSING_DOCUMENT_REVISION"],
  },
  {
    id: "TC-013",
    name: "Unknown document",
    payload: createDraft({
      documentReference: {
        documentNumber: "UNKNOWN",
        revision: "C",
      },
    }),
    expectedStatus: "NEEDS_REVIEW",
    expectedCodes: ["UNKNOWN_DOCUMENT"],
  },
  {
    id: "TC-014",
    name: "Revision mismatch",
    payload: createDraft({
      documentReference: {
        documentNumber: "PL-103",
        revision: "A",
      },
    }),
    expectedStatus: "NEEDS_REVIEW",
    expectedCodes: ["DOCUMENT_REVISION_MISMATCH"],
  },
  {
    id: "TC-015",
    name: "Discipline mismatch",
    payload: createDraft({
      documentReference: {
        documentNumber: "AR-101",
        revision: "B",
      },
    }),
    expectedStatus: "NO_BLOCKING_FINDINGS",
    expectedCodes: ["DOCUMENT_DISCIPLINE_MISMATCH"],
  },
  {
    id: "TC-016",
    name: "Missing evidence",
    payload: createDraft({
      evidence: [],
    }),
    expectedStatus: "NO_BLOCKING_FINDINGS",
    expectedCodes: ["MISSING_EVIDENCE"],
  },
  {
    id: "TC-017",
    name: "Mixed severities",
    payload: createDraft({
      title: "",
      documentReference: {
        documentNumber: "PL-103",
        revision: "A",
      },
      evidence: [],
    }),
    expectedStatus: "INCOMPLETE",
    expectedCodes: [
      "MISSING_TITLE",
      "DOCUMENT_REVISION_MISMATCH",
      "MISSING_EVIDENCE",
    ],
  },
  {
    id: "TC-018",
    name: "Empty draft",
    payload: {},
    expectedStatus: "INCOMPLETE",
    expectedCodes: [
      "MISSING_PROJECT",
      "MISSING_TITLE",
      "MISSING_DESCRIPTION",
      "MISSING_DISCIPLINE",
      "MISSING_LOCATION",
      "MISSING_EVIDENCE",
    ],
  },
  {
    id: "TC-019",
    name: "Document from another project",
    payload: createDraft({
      documentReference: {
        documentNumber: "AR-201",
        revision: "C",
      },
    }),
    expectedStatus: "NEEDS_REVIEW",
    expectedCodes: ["UNKNOWN_DOCUMENT"],
  },
  {
    id: "TC-020",
    name: "Valid second-project reference",
    payload: createDraft({
      projectId: "PRJ-002",
      locationId: "LOC-007",
      documentReference: {
        documentNumber: "PL-103",
        revision: "A",
      },
    }),
    expectedStatus: "NO_BLOCKING_FINDINGS",
    expectedCodes: [],
  },
  {
    id: "TC-021",
    name: "Second-project revision mismatch",
    payload: createDraft({
      projectId: "PRJ-002",
      locationId: "LOC-007",
    }),
    expectedStatus: "NEEDS_REVIEW",
    expectedCodes: ["DOCUMENT_REVISION_MISMATCH"],
  },
  {
    id: "TC-022",
    name: "Unknown project and location",
    payload: createDraft({
      projectId: "PRJ-999",
      locationId: "LOC-999",
    }),
    expectedStatus: "INCOMPLETE",
    expectedCodes: ["UNKNOWN_PROJECT", "UNKNOWN_LOCATION"],
  },
  {
    id: "TC-023",
    name: "Unknown document without revision",
    payload: createDraft({
      documentReference: {
        documentNumber: "UNKNOWN",
      },
    }),
    expectedStatus: "NEEDS_REVIEW",
    expectedCodes: ["UNKNOWN_DOCUMENT", "MISSING_DOCUMENT_REVISION"],
  },
  {
    id: "TC-024",
    name: "Case-sensitive document number",
    payload: createDraft({
      documentReference: {
        documentNumber: "pl-103",
        revision: "C",
      },
    }),
    expectedStatus: "NEEDS_REVIEW",
    expectedCodes: ["UNKNOWN_DOCUMENT"],
  },
];

describe("Deterministic assessment acceptance tests", () => {
  let app: FastifyInstance;

  beforeAll(async () => {
    app = buildApp();
    await app.ready();
  });

  afterAll(async () => {
    await app.close();
  });

  it.each(scenarios)(
    "$id — $name",
    async ({ payload, expectedStatus, expectedCodes }) => {
      const response = await app.inject({
        method: "POST",
        url: "/api/assessments",
        headers: {
          "content-type": "application/json",
        },
        payload: JSON.stringify(payload),
      });

      expect(response.statusCode).toBe(200);

      expect(response.headers["content-type"]).toContain("application/json");

      const result = ValidationResultSchema.parse(response.json());

      expect(result.status).toBe(expectedStatus);

      const actualCodes = result.findings.map((finding) => finding.code);

      expect([...actualCodes].sort()).toEqual([...expectedCodes].sort());

      expect(result.aiAnalysis).toEqual({
        status: "NOT_REQUESTED",
      });

      for (const finding of result.findings) {
        expect(finding.source).toBe("DETERMINISTIC");
        expect(finding.message.trim()).not.toBe("");
        expect(finding.recommendation.trim()).not.toBe("");
      }
    },
  );
});
