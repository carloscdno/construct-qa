import { describe, expect, it } from "vitest";
import {
  DocumentReferenceSchema,
  ProjectDocumentSchema,
} from "../src/index.js";

describe("ProjectDocumentSchema", () => {
  const validDocument = {
    id: "DOC-001",
    projectId: "PRJ-001",
    documentNumber: "PL-103",
    title: "Plumbing layout",
    discipline: "PLUMBING",
    currentRevision: "C",
  };

  it("should accept a valid project document", () => {
    expect(ProjectDocumentSchema.safeParse(validDocument).success).toBe(true);
  });

  it("should reject an unsupported discipline", () => {
    const result = ProjectDocumentSchema.safeParse({
      ...validDocument,
      discipline: "INVALID",
    });

    expect(result.success).toBe(false);
  });

  it("should reject an empty current revision", () => {
    const result = ProjectDocumentSchema.safeParse({
      ...validDocument,
      currentRevision: "",
    });

    expect(result.success).toBe(false);
  });
});

describe("DocumentReferenceSchema", () => {
  it("should accept a complete document reference", () => {
    const result = DocumentReferenceSchema.safeParse({
      documentNumber: "PL-103",
      revision: "A",
    });

    expect(result.success).toBe(true);
  });

  it("should accept a reference without a revision", () => {
    const result = DocumentReferenceSchema.safeParse({
      documentNumber: "PL-103",
    });

    expect(result.success).toBe(true);
  });

  it("should accept an incomplete reference for assessment", () => {
    const result = DocumentReferenceSchema.safeParse({});

    expect(result.success).toBe(true);
  });

  it("should reject an incorrect revision data type", () => {
    const result = DocumentReferenceSchema.safeParse({
      documentNumber: "PL-103",
      revision: 123,
    });

    expect(result.success).toBe(false);
  });
});
