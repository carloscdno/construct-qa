import { describe, expect, it } from "vitest";
import {
  EvaluationCaseSchema,
  EvaluationDatasetSchema,
} from "../../src/evaluation/schemas.js";

function createCase() {
  return {
    id: "EV-001",
    name: "Clear plumbing issue",
    category: "EXTRACTION",
    draft: {
      projectId: "PRJ-001",
      title: "Pipe leakage",
      description: "Water is dripping from the cold water pipe.",
      discipline: "PLUMBING",
      locationId: "LOC-001",
    },
    expected: {
      aiStatus: "COMPLETED",
      extractedDetails: {
        affectedComponent: ["cold water pipe"],
        observedCondition: ["Water is dripping"],
        reportedLocation: null,
      },
      observationCodes: [],
      duplicateIssueIds: [],
    },
    rationale: "The component and condition are explicitly stated.",
  };
}

function createDataset() {
  return {
    version: "1.0.0",
    split: "DEVELOPMENT",
    cases: [createCase()],
  };
}

describe("EvaluationCaseSchema", () => {
  it("should accept a valid evaluation case", () => {
    expect(EvaluationCaseSchema.safeParse(createCase()).success).toBe(true);
  });

  it("should accept multiple valid extraction alternatives", () => {
    const testCase = createCase();

    testCase.expected.extractedDetails.affectedComponent = [
      "cold water pipe",
      "pipe",
    ];

    expect(EvaluationCaseSchema.safeParse(testCase).success).toBe(true);
  });

  it("should accept null for unknown extracted details", () => {
    expect(EvaluationCaseSchema.safeParse(createCase()).success).toBe(true);
  });

  it("should reject empty extraction alternatives", () => {
    const testCase = createCase();

    testCase.expected.extractedDetails.affectedComponent = [];

    expect(EvaluationCaseSchema.safeParse(testCase).success).toBe(false);
  });

  it("should reject blank extraction alternatives", () => {
    const testCase = createCase();

    testCase.expected.extractedDetails.affectedComponent = [" "];

    expect(EvaluationCaseSchema.safeParse(testCase).success).toBe(false);
  });

  it("should reject repeated extraction alternatives", () => {
    const testCase = createCase();

    testCase.expected.extractedDetails.affectedComponent = ["pipe", "pipe"];

    expect(EvaluationCaseSchema.safeParse(testCase).success).toBe(false);
  });

  it("should reject unsupported observation codes", () => {
    const testCase = createCase();

    expect(
      EvaluationCaseSchema.safeParse({
        ...testCase,
        expected: {
          ...testCase.expected,
          observationCodes: ["UNKNOWN_CODE"],
        },
      }).success,
    ).toBe(false);
  });

  it("should reject repeated observation codes", () => {
    const testCase = createCase();

    expect(
      EvaluationCaseSchema.safeParse({
        ...testCase,
        expected: {
          ...testCase.expected,
          observationCodes: ["AMBIGUOUS_DESCRIPTION", "AMBIGUOUS_DESCRIPTION"],
        },
      }).success,
    ).toBe(false);
  });

  it("should require historical IDs for expected duplicates", () => {
    const testCase = createCase();

    expect(
      EvaluationCaseSchema.safeParse({
        ...testCase,
        expected: {
          ...testCase.expected,
          observationCodes: ["POTENTIAL_DUPLICATE"],
        },
      }).success,
    ).toBe(false);
  });

  it("should reject duplicate IDs without the duplicate code", () => {
    const testCase = createCase();

    expect(
      EvaluationCaseSchema.safeParse({
        ...testCase,
        expected: {
          ...testCase.expected,
          duplicateIssueIds: ["ISS-001"],
        },
      }).success,
    ).toBe(false);
  });

  it("should accept a valid duplicate expectation", () => {
    const testCase = createCase();

    expect(
      EvaluationCaseSchema.safeParse({
        ...testCase,
        expected: {
          ...testCase.expected,
          observationCodes: ["POTENTIAL_DUPLICATE"],
          duplicateIssueIds: ["ISS-001"],
        },
      }).success,
    ).toBe(true);
  });

  it("should reject repeated historical IDs", () => {
    const testCase = createCase();

    expect(
      EvaluationCaseSchema.safeParse({
        ...testCase,
        expected: {
          ...testCase.expected,
          observationCodes: ["POTENTIAL_DUPLICATE"],
          duplicateIssueIds: ["ISS-001", "ISS-001"],
        },
      }).success,
    ).toBe(false);
  });

  it("should accept skipped AI expectations", () => {
    const testCase = createCase();

    expect(
      EvaluationCaseSchema.safeParse({
        ...testCase,
        category: "ELIGIBILITY",
        draft: {},
        expected: {
          aiStatus: "SKIPPED",
        },
      }).success,
    ).toBe(true);
  });

  it("should reject extracted details for skipped AI", () => {
    const testCase = createCase();

    expect(
      EvaluationCaseSchema.safeParse({
        ...testCase,
        expected: {
          ...testCase.expected,
          aiStatus: "SKIPPED",
        },
      }).success,
    ).toBe(false);
  });

  it("should reject invalid draft structures", () => {
    expect(
      EvaluationCaseSchema.safeParse({
        ...createCase(),
        draft: { title: 123 },
      }).success,
    ).toBe(false);
  });

  it("should reject unknown categories", () => {
    expect(
      EvaluationCaseSchema.safeParse({
        ...createCase(),
        category: "UNKNOWN",
      }).success,
    ).toBe(false);
  });

  it("should require a rationale", () => {
    expect(
      EvaluationCaseSchema.safeParse({
        ...createCase(),
        rationale: "",
      }).success,
    ).toBe(false);
  });

  it("should reject unknown properties", () => {
    expect(
      EvaluationCaseSchema.safeParse({
        ...createCase(),
        approved: true,
      }).success,
    ).toBe(false);
  });
});

describe("EvaluationDatasetSchema", () => {
  it("should accept a development dataset", () => {
    expect(EvaluationDatasetSchema.safeParse(createDataset()).success).toBe(
      true,
    );
  });

  it("should accept a holdout dataset", () => {
    expect(
      EvaluationDatasetSchema.safeParse({
        ...createDataset(),
        split: "HOLDOUT",
      }).success,
    ).toBe(true);
  });

  it("should reject an empty dataset", () => {
    expect(
      EvaluationDatasetSchema.safeParse({
        ...createDataset(),
        cases: [],
      }).success,
    ).toBe(false);
  });

  it("should reject repeated case identifiers", () => {
    expect(
      EvaluationDatasetSchema.safeParse({
        ...createDataset(),
        cases: [createCase(), createCase()],
      }).success,
    ).toBe(false);
  });

  it("should reject unsupported dataset splits", () => {
    expect(
      EvaluationDatasetSchema.safeParse({
        ...createDataset(),
        split: "PRODUCTION",
      }).success,
    ).toBe(false);
  });

  it("should reject invalid dataset versions", () => {
    expect(
      EvaluationDatasetSchema.safeParse({
        ...createDataset(),
        version: "latest",
      }).success,
    ).toBe(false);
  });
});
