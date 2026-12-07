import { describe, expect, it } from "vitest";
import {
  ValidationFindingSchema,
  type AIObservation,
} from "@constructqa/shared";
import { mapAIObservation } from "../../../src/ai/validation/finding-mapper.js";

function createObservation(
  overrides: Partial<AIObservation> = {},
): AIObservation {
  return {
    code: "AMBIGUOUS_DESCRIPTION",
    message: "The description may be ambiguous.",
    recommendation: "Clarify the reported condition.",
    evidence: ["Water leakage"],
    relatedIssueIds: [],
    ...overrides,
  };
}

describe("mapAIObservation", () => {
  it.each([
    ["AMBIGUOUS_DESCRIPTION", "CLARITY"],
    ["INCONSISTENT_DESCRIPTION", "CONSISTENCY"],
    ["POTENTIAL_DUPLICATE", "DUPLICATION"],
  ] as const)("should map %s to %s", (code, category) => {
    const observation = createObservation({
      code,
      relatedIssueIds: code === "POTENTIAL_DUPLICATE" ? ["ISS-001"] : [],
    });

    expect(mapAIObservation(observation)).toMatchObject({
      code,
      category,
      severity: "WARNING",
      source: "AI",
    });
  });

  it("should preserve the observation message", () => {
    const observation = createObservation();

    expect(mapAIObservation(observation).message).toBe(observation.message);
  });

  it("should preserve the recommendation", () => {
    const observation = createObservation();

    expect(mapAIObservation(observation).recommendation).toBe(
      observation.recommendation,
    );
  });

  it("should preserve evidence", () => {
    const observation = createObservation();

    expect(mapAIObservation(observation).evidence).toEqual(
      observation.evidence,
    );
  });

  it("should preserve related issue IDs", () => {
    const observation = createObservation({
      code: "POTENTIAL_DUPLICATE",
      relatedIssueIds: ["ISS-001", "ISS-002"],
    });

    expect(mapAIObservation(observation).relatedIssueIds).toEqual([
      "ISS-001",
      "ISS-002",
    ]);
  });

  it("should not assign an unsupported field", () => {
    expect(mapAIObservation(createObservation())).not.toHaveProperty("field");
  });

  it("should produce a valid application finding", () => {
    const finding = mapAIObservation(createObservation());

    expect(ValidationFindingSchema.safeParse(finding).success).toBe(true);
  });

  it("should not share mutable arrays with the observation", () => {
    const observation = createObservation({
      code: "POTENTIAL_DUPLICATE",
      relatedIssueIds: ["ISS-001"],
    });

    const finding = mapAIObservation(observation);

    finding.evidence.push("Additional evidence");
    finding.relatedIssueIds.push("ISS-002");

    expect(observation.evidence).toEqual(["Water leakage"]);

    expect(observation.relatedIssueIds).toEqual(["ISS-001"]);
  });

  it("should ignore unauthorized runtime properties", () => {
    const observation = {
      ...createObservation(),
      severity: "ERROR",
      source: "DETERMINISTIC",
      category: "REFERENCE",
      approved: true,
    };

    const finding = mapAIObservation(observation);

    expect(finding).toMatchObject({
      severity: "WARNING",
      source: "AI",
      category: "CLARITY",
    });

    expect(finding).not.toHaveProperty("approved");
  });
});
