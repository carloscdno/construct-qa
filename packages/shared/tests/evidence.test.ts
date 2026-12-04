import { describe, expect, it } from "vitest";
import { EvidenceMetadataSchema } from "../src/index.js";

describe("EvidenceMetadataSchema", () => {
  const validEvidence = {
    type: "PHOTO",
    fileName: "water-leak.jpg",
    description: "Water accumulation below the pipe.",
  };

  it("should accept valid evidence metadata", () => {
    expect(EvidenceMetadataSchema.safeParse(validEvidence).success).toBe(true);
  });

  it("should accept evidence without a description", () => {
    expect(
      EvidenceMetadataSchema.safeParse({
        type: "PHOTO",
        fileName: "water-leak.jpg",
      }).success,
    ).toBe(true);
  });

  it("should reject an unsupported evidence type", () => {
    expect(
      EvidenceMetadataSchema.safeParse({
        ...validEvidence,
        type: "INVALID",
      }).success,
    ).toBe(false);
  });

  it.each(["", "   ", "a".repeat(256)])(
    "should reject an invalid file name",
    (fileName) => {
      expect(
        EvidenceMetadataSchema.safeParse({
          ...validEvidence,
          fileName,
        }).success,
      ).toBe(false);
    },
  );

  it("should reject unknown properties", () => {
    expect(
      EvidenceMetadataSchema.safeParse({
        ...validEvidence,
        verified: true,
      }).success,
    ).toBe(false);
  });
});
