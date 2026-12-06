import { describe, expect, it } from "vitest";
import {
  AIObservationCodeSchema,
  AIObservationSchema,
  AIExtractedDetailsSchema,
  AIResponseSchema,
} from "../src/schemas/ai.js";

const validObservation = {
  code: "AMBIGUOUS_DESCRIPTION",
  message: "The affected component is not identified.",
  recommendation: "Identify the affected component.",
  evidence: ["There is a problem with the installation."],
  relatedIssueIds: [],
};

const validExtractedDetails = {
  affectedComponent: "cold water pipe connection",
  observedCondition: "Water is dripping",
  reportedLocation: "below the bathroom sink",
};

const validResponse = {
  extractedDetails: validExtractedDetails,
  observations: [validObservation],
};

describe("AIObservationCodeSchema", () => {
  it.each([
    "AMBIGUOUS_DESCRIPTION",
    "INCONSISTENT_DESCRIPTION",
    "POTENTIAL_DUPLICATE",
  ])("should accept %s", (code) => {
    expect(AIObservationCodeSchema.safeParse(code).success).toBe(true);
  });

  it.each([
    "MISSING_TITLE",
    "UNKNOWN_PROJECT",
    "DOCUMENT_REVISION_MISMATCH",
    "UNSUPPORTED_CODE",
  ])("should reject %s", (code) => {
    expect(AIObservationCodeSchema.safeParse(code).success).toBe(false);
  });
});

describe("AIObservationSchema", () => {
  it("should accept a valid observation", () => {
    expect(AIObservationSchema.parse(validObservation)).toEqual(
      validObservation,
    );
  });

  it.each(["message", "recommendation"] as const)(
    "should reject an empty %s",
    (field) => {
      expect(
        AIObservationSchema.safeParse({
          ...validObservation,
          [field]: "",
        }).success,
      ).toBe(false);
    },
  );

  it("should reject whitespace-only messages", () => {
    expect(
      AIObservationSchema.safeParse({
        ...validObservation,
        message: "   ",
      }).success,
    ).toBe(false);
  });

  it("should reject messages exceeding the maximum length", () => {
    expect(
      AIObservationSchema.safeParse({
        ...validObservation,
        message: "a".repeat(1001),
      }).success,
    ).toBe(false);
  });

  it("should require supporting evidence", () => {
    expect(
      AIObservationSchema.safeParse({
        ...validObservation,
        evidence: [],
      }).success,
    ).toBe(false);
  });

  it("should reject empty evidence entries", () => {
    expect(
      AIObservationSchema.safeParse({
        ...validObservation,
        evidence: ["   "],
      }).success,
    ).toBe(false);
  });

  it("should reject more than ten evidence entries", () => {
    expect(
      AIObservationSchema.safeParse({
        ...validObservation,
        evidence: Array(11).fill("Supporting text"),
      }).success,
    ).toBe(false);
  });

  it.each([
    ["source", "AI"],
    ["severity", "ERROR"],
    ["category", "CONSISTENCY"],
    ["field", "description"],
  ])("should reject application-controlled field %s", (field, value) => {
    expect(
      AIObservationSchema.safeParse({
        ...validObservation,
        [field]: value,
      }).success,
    ).toBe(false);
  });

  it("should accept a duplicate observation with related issue IDs", () => {
    expect(
      AIObservationSchema.safeParse({
        ...validObservation,
        code: "POTENTIAL_DUPLICATE",
        relatedIssueIds: ["ISS-001"],
      }).success,
    ).toBe(true);
  });

  it("should reject a duplicate observation without related issues", () => {
    expect(
      AIObservationSchema.safeParse({
        ...validObservation,
        code: "POTENTIAL_DUPLICATE",
        relatedIssueIds: [],
      }).success,
    ).toBe(false);
  });

  it("should reject related issue IDs for non-duplicate observations", () => {
    expect(
      AIObservationSchema.safeParse({
        ...validObservation,
        relatedIssueIds: ["ISS-001"],
      }).success,
    ).toBe(false);
  });

  it("should reject repeated related issue IDs", () => {
    expect(
      AIObservationSchema.safeParse({
        ...validObservation,
        code: "POTENTIAL_DUPLICATE",
        relatedIssueIds: ["ISS-001", "ISS-001"],
      }).success,
    ).toBe(false);
  });

  it("should reject blank related issue IDs", () => {
    expect(
      AIObservationSchema.safeParse({
        ...validObservation,
        code: "POTENTIAL_DUPLICATE",
        relatedIssueIds: [" "],
      }).success,
    ).toBe(false);
  });

  it("should reject more than twenty related issue IDs", () => {
    expect(
      AIObservationSchema.safeParse({
        ...validObservation,
        code: "POTENTIAL_DUPLICATE",
        relatedIssueIds: Array.from(
          { length: 21 },
          (_, index) => `ISS-${index}`,
        ),
      }).success,
    ).toBe(false);
  });

  it("should require the relatedIssueIds property", () => {
    expect(
      AIObservationSchema.safeParse({
        ...validObservation,
        relatedIssueIds: undefined,
      }).success,
    ).toBe(false);
  });
});

describe("AIExtractedDetailsSchema", () => {
  it("should accept valid extracted details", () => {
    expect(AIExtractedDetailsSchema.parse(validExtractedDetails)).toEqual(
      validExtractedDetails,
    );
  });

  it("should accept null for unknown details", () => {
    expect(
      AIExtractedDetailsSchema.safeParse({
        affectedComponent: null,
        observedCondition: null,
        reportedLocation: null,
      }).success,
    ).toBe(true);
  });

  it("should accept partially identified details", () => {
    expect(
      AIExtractedDetailsSchema.safeParse({
        ...validExtractedDetails,
        reportedLocation: null,
      }).success,
    ).toBe(true);
  });

  it("should reject empty extracted strings", () => {
    expect(
      AIExtractedDetailsSchema.safeParse({
        ...validExtractedDetails,
        affectedComponent: "",
      }).success,
    ).toBe(false);
  });

  it("should reject missing extraction fields", () => {
    expect(
      AIExtractedDetailsSchema.safeParse({
        ...validExtractedDetails,
        observedCondition: undefined,
      }).success,
    ).toBe(false);
  });

  it("should reject unsupported extraction fields", () => {
    expect(
      AIExtractedDetailsSchema.safeParse({
        ...validExtractedDetails,
        rootCause: "Incorrect installation",
      }).success,
    ).toBe(false);
  });

  it("should reject extracted values exceeding the maximum length", () => {
    expect(
      AIExtractedDetailsSchema.safeParse({
        ...validExtractedDetails,
        affectedComponent: "a".repeat(501),
      }).success,
    ).toBe(false);
  });
});

describe("AIResponseSchema", () => {
  it("should accept a valid AI response", () => {
    expect(AIResponseSchema.parse(validResponse)).toEqual(validResponse);
  });

  it("should accept a response without observations", () => {
    expect(
      AIResponseSchema.safeParse({
        ...validResponse,
        observations: [],
      }).success,
    ).toBe(true);
  });

  it("should reject more than ten observations", () => {
    expect(
      AIResponseSchema.safeParse({
        ...validResponse,
        observations: Array(11).fill(validObservation),
      }).success,
    ).toBe(false);
  });

  it("should reject a response containing an invalid observation", () => {
    expect(
      AIResponseSchema.safeParse({
        ...validResponse,
        observations: [
          validObservation,
          {
            ...validObservation,
            code: "MISSING_PROJECT",
          },
        ],
      }).success,
    ).toBe(false);
  });

  it("should reject missing extracted details", () => {
    expect(
      AIResponseSchema.safeParse({
        observations: [],
      }).success,
    ).toBe(false);
  });

  it("should reject missing observations", () => {
    expect(
      AIResponseSchema.safeParse({
        extractedDetails: validExtractedDetails,
      }).success,
    ).toBe(false);
  });

  it("should reject additional response properties", () => {
    expect(
      AIResponseSchema.safeParse({
        ...validResponse,
        approved: true,
      }).success,
    ).toBe(false);
  });
});
