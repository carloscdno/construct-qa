import { describe, expect, it } from "vitest";
import { IssueDraftSchema, ValidationFindingSchema } from "@constructqa/shared";
import type { IssueDraft, FindingCode } from "@constructqa/shared";
import { loadDataset } from "../../src/data/dataset.js";
import { validateCompleteness } from "../../src/validation/rules/completeness.js";

const dataset = loadDataset();

const validDraft = IssueDraftSchema.parse({
  projectId: "PRJ-001",
  title: "Water leakage below bathroom sink",
  description: "Water is dripping from the cold water pipe connection.",
  discipline: "PLUMBING",
  locationId: "LOC-001",
});

function assess(draft: IssueDraft) {
  return validateCompleteness({
    draft,
    dataset,
  });
}

const requiredFields = [
  ["projectId", "MISSING_PROJECT"],
  ["title", "MISSING_TITLE"],
  ["description", "MISSING_DESCRIPTION"],
  ["discipline", "MISSING_DISCIPLINE"],
  ["locationId", "MISSING_LOCATION"],
] as const satisfies readonly [keyof IssueDraft, FindingCode][];

const requiredStringFields = [
  ["projectId", "MISSING_PROJECT"],
  ["title", "MISSING_TITLE"],
  ["description", "MISSING_DESCRIPTION"],
  ["locationId", "MISSING_LOCATION"],
] as const satisfies readonly [keyof IssueDraft, FindingCode][];

describe("validateCompleteness", () => {
  it("should return no findings for a complete draft", () => {
    expect(assess(validDraft)).toEqual([]);
  });

  it.each(requiredFields)("should report a missing %s", (field, code) => {
    const draft = IssueDraftSchema.parse({
      ...validDraft,
      [field]: undefined,
    });

    const findings = assess(draft);

    expect(findings).toHaveLength(1);

    expect(findings[0]).toMatchObject({
      code,
      field,
      source: "DETERMINISTIC",
      severity: "ERROR",
      category: "COMPLETENESS",
    });
  });

  it.each(requiredStringFields)("should report an empty %s", (field, code) => {
    const draft = IssueDraftSchema.parse({
      ...validDraft,
      [field]: "",
    });

    const findings = assess(draft);

    expect(findings).toHaveLength(1);
    expect(findings[0]?.code).toBe(code);
  });

  it.each(requiredStringFields)(
    "should report a whitespace-only %s",
    (field, code) => {
      const draft = IssueDraftSchema.parse({
        ...validDraft,
        [field]: "   ",
      });

      const findings = assess(draft);

      expect(findings).toHaveLength(1);
      expect(findings[0]?.code).toBe(code);
    },
  );

  it("should report all missing mandatory fields", () => {
    const draft = IssueDraftSchema.parse({});

    const findings = assess(draft);

    expect(findings).toHaveLength(5);

    expect(findings.map((finding) => finding.code)).toEqual(
      expect.arrayContaining([
        "MISSING_PROJECT",
        "MISSING_TITLE",
        "MISSING_DESCRIPTION",
        "MISSING_DISCIPLINE",
        "MISSING_LOCATION",
      ]),
    );
  });

  it("should not require optional fields", () => {
    const draft = IssueDraftSchema.parse({
      ...validDraft,
      locationDetails: undefined,
      documentReference: undefined,
      evidence: [],
    });

    expect(assess(draft)).toEqual([]);
  });

  it("should not validate the existence of references", () => {
    const draft = IssueDraftSchema.parse({
      ...validDraft,
      projectId: "PRJ-999",
      locationId: "LOC-999",
    });

    expect(assess(draft)).toEqual([]);
  });

  it("should produce schema-valid findings", () => {
    const findings = assess(IssueDraftSchema.parse({}));

    expect(findings).toHaveLength(5);

    for (const finding of findings) {
      expect(ValidationFindingSchema.safeParse(finding).success).toBe(true);
    }
  });

  it("should not modify the input draft", () => {
    const draft = IssueDraftSchema.parse({
      ...validDraft,
      title: "",
    });

    const original = structuredClone(draft);

    assess(draft);

    expect(draft).toEqual(original);
  });

  it("should produce consistent results for the same input", () => {
    const draft = IssueDraftSchema.parse({});

    expect(assess(draft)).toEqual(assess(draft));
  });
});
