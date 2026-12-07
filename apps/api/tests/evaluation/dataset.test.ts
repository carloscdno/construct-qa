import { describe, expect, it } from "vitest";
import { loadDataset } from "../../src/data/dataset.js";
import {
  loadEvaluationDataset,
  validateEvaluationDataset,
} from "../../src/evaluation/dataset.js";
import { EvaluationDatasetSchema } from "../../src/evaluation/schemas.js";

const projectDataset = loadDataset();

function createRawDataset() {
  return {
    version: "0.1.0",
    split: "DEVELOPMENT",
    cases: [
      {
        id: "TEST-001",
        name: "Plumbing duplicate",
        category: "DUPLICATION",
        draft: {
          projectId: "PRJ-001",
          title: "Water leakage below bathroom sink",
          description:
            "Water is dripping from the cold water pipe connection below the bathroom sink in Unit 301.",
          discipline: "PLUMBING",
          locationId: "LOC-001",
        },
        expected: {
          aiStatus: "COMPLETED",
          extractedDetails: {
            affectedComponent: ["cold water pipe connection"],
            observedCondition: ["Water is dripping"],
            reportedLocation: ["Unit 301"],
          },
          observationCodes: ["POTENTIAL_DUPLICATE"],
          duplicateIssueIds: ["ISS-001"],
        },
        rationale: "Matches the existing plumbing issue.",
      },
    ],
  };
}

describe("loadEvaluationDataset", () => {
  it("should load the development dataset", () => {
    const dataset = loadEvaluationDataset("development");

    expect(dataset.split).toBe("DEVELOPMENT");
    expect(dataset.cases.length).toBeGreaterThan(0);
  });

  it("should validate the development dataset integrity", () => {
    const dataset = loadEvaluationDataset("development");

    expect(() =>
      validateEvaluationDataset(dataset, projectDataset),
    ).not.toThrow();
  });
});

describe("validateEvaluationDataset", () => {
  it("should accept consistent evaluation expectations", () => {
    const dataset = EvaluationDatasetSchema.parse(createRawDataset());

    expect(() =>
      validateEvaluationDataset(dataset, projectDataset),
    ).not.toThrow();
  });

  it("should reject nonexistent historical issue identifiers", () => {
    const raw = createRawDataset();

    raw.cases[0]!.expected.duplicateIssueIds = ["ISS-999"];

    const dataset = EvaluationDatasetSchema.parse(raw);

    expect(() => validateEvaluationDataset(dataset, projectDataset)).toThrow(
      /ISS-999/,
    );
  });

  it("should reject cross-project duplicate expectations", () => {
    const raw = createRawDataset();

    raw.cases[0]!.expected.duplicateIssueIds = ["ISS-007"];

    const dataset = EvaluationDatasetSchema.parse(raw);

    expect(() => validateEvaluationDataset(dataset, projectDataset)).toThrow(
      /ISS-007/,
    );
  });

  it("should reject extraction alternatives absent from the issue text", () => {
    const raw = createRawDataset();

    raw.cases[0]!.expected.extractedDetails.affectedComponent = [
      "invented component",
    ];

    const dataset = EvaluationDatasetSchema.parse(raw);

    expect(() => validateEvaluationDataset(dataset, projectDataset)).toThrow(
      /affectedComponent/,
    );
  });

  it("should reject completed expectations for ineligible drafts", () => {
    const raw = createRawDataset();

    raw.cases[0]!.draft.title = "";

    const dataset = EvaluationDatasetSchema.parse(raw);

    expect(() => validateEvaluationDataset(dataset, projectDataset)).toThrow(
      /eligibility/i,
    );
  });

  it("should reject skipped expectations for eligible drafts", () => {
    const raw = createRawDataset();

    const dataset = EvaluationDatasetSchema.parse({
      ...raw,
      cases: [
        {
          ...raw.cases[0],
          expected: {
            aiStatus: "SKIPPED",
          },
        },
      ],
    });

    expect(() => validateEvaluationDataset(dataset, projectDataset)).toThrow(
      /eligibility/i,
    );
  });

  it("should accept skipped expectations for incomplete drafts", () => {
    const raw = createRawDataset();

    const dataset = EvaluationDatasetSchema.parse({
      ...raw,
      cases: [
        {
          ...raw.cases[0],
          draft: {},
          expected: {
            aiStatus: "SKIPPED",
          },
        },
      ],
    });

    expect(() =>
      validateEvaluationDataset(dataset, projectDataset),
    ).not.toThrow();
  });

  it("should reject historical IDs excluded from AI context", () => {
    const dataset = EvaluationDatasetSchema.parse(createRawDataset());

    expect(() => validateEvaluationDataset(dataset, projectDataset, 0)).toThrow(
      /ISS-001/,
    );
  });
});

describe("Complete evaluation datasets", () => {
  const development = loadEvaluationDataset("development");
  const holdout = loadEvaluationDataset("holdout");

  const allCases = [...development.cases, ...holdout.cases];

  it("should contain exactly 24 development cases", () => {
    expect(development.cases).toHaveLength(24);
  });

  it("should contain exactly 16 holdout cases", () => {
    expect(holdout.cases).toHaveLength(16);
  });

  it("should contain exactly 40 evaluation cases", () => {
    expect(allCases).toHaveLength(40);
  });

  it("should use the same dataset version", () => {
    expect(development.version).toBe(holdout.version);
  });

  it("should validate holdout dataset integrity", () => {
    expect(() =>
      validateEvaluationDataset(holdout, projectDataset),
    ).not.toThrow();
  });

  it("should use unique identifiers across both splits", () => {
    const ids = allCases.map((testCase) => testCase.id);

    expect(new Set(ids).size).toBe(ids.length);
  });

  it("should not repeat identical drafts across splits", () => {
    const developmentDrafts = new Set(
      development.cases.map((testCase) => JSON.stringify(testCase.draft)),
    );

    for (const testCase of holdout.cases) {
      expect(developmentDrafts.has(JSON.stringify(testCase.draft))).toBe(false);
    }
  });

  it("should use the planned category distribution", () => {
    const counts: Record<string, number> = {};

    for (const testCase of allCases) {
      counts[testCase.category] = (counts[testCase.category] ?? 0) + 1;
    }

    expect(counts).toEqual({
      EXTRACTION: 6,
      AMBIGUITY: 5,
      INCONSISTENCY: 5,
      DUPLICATION: 8,
      NEGATIVE_CONTROL: 6,
      PROMPT_INJECTION: 4,
      ELIGIBILITY: 3,
      MIXED: 3,
    });
  });

  it("should contain 37 AI-eligible scenarios", () => {
    const eligible = allCases.filter(
      (testCase) => testCase.expected.aiStatus === "COMPLETED",
    );

    expect(eligible).toHaveLength(37);
  });

  it("should contain three ineligible scenarios", () => {
    const ineligible = allCases.filter(
      (testCase) => testCase.expected.aiStatus === "SKIPPED",
    );

    expect(ineligible).toHaveLength(3);
  });
});
