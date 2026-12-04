import { describe, expect, it } from "vitest";
import { ConstructionIssueSchema, IssueDraftSchema } from "../src/index.js";

const validDraft = {
  projectId: "PRJ-001",
  title: "Water leakage detected",
  description: "Water leakage below the pipe connection.",
  discipline: "PLUMBING",
  locationId: "LOC-001",
};

const validIssue = {
  ...validDraft,
  id: "ISS-001",
  status: "OPEN",
  createdAt: "2026-12-04T12:00:00Z",
};

describe("IssueDraftSchema", () => {
  it("should accept a complete issue draft", () => {
    expect(IssueDraftSchema.safeParse(validDraft).success).toBe(true);
  });

  it("should accept an empty draft for assessment", () => {
    expect(IssueDraftSchema.parse({})).toEqual({
      evidence: [],
    });
  });

  it("should accept blank required business fields", () => {
    const result = IssueDraftSchema.safeParse({
      projectId: "",
      title: "   ",
      description: "",
      locationId: "",
    });

    expect(result.success).toBe(true);
  });

  it("should reject an incorrect title data type", () => {
    expect(
      IssueDraftSchema.safeParse({
        ...validDraft,
        title: 123,
      }).success,
    ).toBe(false);
  });

  it("should reject an unsupported discipline", () => {
    expect(
      IssueDraftSchema.safeParse({
        ...validDraft,
        discipline: "INVALID",
      }).success,
    ).toBe(false);
  });

  it.each([199, 200, 201])(
    "should validate a title with %i characters",
    (length) => {
      const result = IssueDraftSchema.safeParse({
        ...validDraft,
        title: "a".repeat(length),
      });

      expect(result.success).toBe(length <= 200);
    },
  );

  it.each([4999, 5000, 5001])(
    "should validate a description with %i characters",
    (length) => {
      const result = IssueDraftSchema.safeParse({
        ...validDraft,
        description: "a".repeat(length),
      });

      expect(result.success).toBe(length <= 5000);
    },
  );

  it("should accept an incomplete document reference", () => {
    expect(
      IssueDraftSchema.safeParse({
        ...validDraft,
        documentReference: {},
      }).success,
    ).toBe(true);
  });

  it.each([19, 20, 21])(
    "should validate a draft with %i evidence entries",
    (count) => {
      const evidence = Array.from({ length: count }, (_, index) => ({
        type: "PHOTO",
        fileName: `photo-${index}.jpg`,
      }));

      const result = IssueDraftSchema.safeParse({
        ...validDraft,
        evidence,
      });

      expect(result.success).toBe(count <= 20);
    },
  );

  it("should reject unknown properties", () => {
    expect(
      IssueDraftSchema.safeParse({
        ...validDraft,
        approved: true,
      }).success,
    ).toBe(false);
  });
});

describe("ConstructionIssueSchema", () => {
  it("should accept a valid construction issue", () => {
    expect(ConstructionIssueSchema.safeParse(validIssue).success).toBe(true);
  });

  it.each(["id", "projectId", "title", "description", "locationId"] as const)(
    "should reject an empty %s",
    (field) => {
      expect(
        ConstructionIssueSchema.safeParse({
          ...validIssue,
          [field]: "",
        }).success,
      ).toBe(false);
    },
  );

  it("should reject an unsupported status", () => {
    expect(
      ConstructionIssueSchema.safeParse({
        ...validIssue,
        status: "INVALID",
      }).success,
    ).toBe(false);
  });

  it("should reject an invalid creation date", () => {
    expect(
      ConstructionIssueSchema.safeParse({
        ...validIssue,
        createdAt: "yesterday",
      }).success,
    ).toBe(false);
  });

  it("should reject a missing discipline", () => {
    expect(
      ConstructionIssueSchema.safeParse({
        ...validIssue,
        discipline: undefined,
      }).success,
    ).toBe(false);
  });

  it("should accept a valid timestamp with a timezone offset", () => {
    expect(
      ConstructionIssueSchema.safeParse({
        ...validIssue,
        createdAt: "2026-12-04T08:00:00-04:00",
      }).success,
    ).toBe(true);
  });
});
