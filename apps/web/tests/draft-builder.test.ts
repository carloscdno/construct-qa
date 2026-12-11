import { describe, expect, it } from "vitest";
import {
  buildIssueDraft,
  hasEditorValidationErrors,
  hasEvidenceComposerErrors,
  hasUnconfirmedEvidenceInput,
  isEditorDraftEmpty,
  serializeEditorComparisonKey,
  validateEditorForm,
  validateEvidenceComposer,
} from "../src/features/issue-editor/draft-builder";
import {
  MAX_DESCRIPTION_LENGTH,
  MAX_DOCUMENT_NUMBER_LENGTH,
  MAX_DOCUMENT_REVISION_LENGTH,
  MAX_EVIDENCE_DESCRIPTION_LENGTH,
  MAX_EVIDENCE_FILENAME_LENGTH,
  MAX_EVIDENCE_ITEMS,
  MAX_LOCATION_DETAILS_LENGTH,
  MAX_TITLE_LENGTH,
  createInitialEditorState,
  createInitialEvidenceComposer,
} from "../src/features/issue-editor/types";
import type {
  EvidenceDraftRow,
  IssueEditorState,
} from "../src/features/issue-editor/types";

describe("draft-builder", () => {
  describe("isEditorDraftEmpty", () => {
    it("treats an untouched initial draft as empty, even if enableAI is toggled on", () => {
      const initial = createInitialEditorState();
      expect(isEditorDraftEmpty(initial)).toBe(true);
      expect(isEditorDraftEmpty({ ...initial, enableAI: true })).toBe(true);
    });

    it("treats whitespace-only fields as empty", () => {
      const state: IssueEditorState = {
        ...createInitialEditorState(),
        title: "   ",
        description: "\n\t  ",
        documentNumber: "  ",
      };

      expect(isEditorDraftEmpty(state)).toBe(true);
    });

    it("returns false when any field or confirmed evidence item is present", () => {
      const initial = createInitialEditorState();
      expect(isEditorDraftEmpty({ ...initial, title: "Pipe leak" })).toBe(
        false,
      );
      expect(
        isEditorDraftEmpty({
          ...initial,
          evidence: [
            {
              id: "ev-1",
              type: "PHOTO",
              fileName: "leak.jpg",
              description: "",
            },
          ],
        }),
      ).toBe(false);
    });
  });

  describe("validateEvidenceComposer", () => {
    it("requires a non-empty file name and checks length limits", () => {
      const blankErrors = validateEvidenceComposer(
        createInitialEvidenceComposer(),
        0,
      );
      expect(blankErrors.fileName).toMatch(/enter a file name/i);
      expect(hasEvidenceComposerErrors(blankErrors)).toBe(true);

      const overLimitErrors = validateEvidenceComposer(
        {
          type: "PHOTO",
          fileName: "a".repeat(MAX_EVIDENCE_FILENAME_LENGTH + 1),
          description: "b".repeat(MAX_EVIDENCE_DESCRIPTION_LENGTH + 1),
        },
        0,
      );
      expect(overLimitErrors.fileName).toContain(
        String(MAX_EVIDENCE_FILENAME_LENGTH),
      );
      expect(overLimitErrors.description).toContain(
        String(MAX_EVIDENCE_DESCRIPTION_LENGTH),
      );
    });

    it("blocks additions once MAX_EVIDENCE_ITEMS is reached", () => {
      const errors = validateEvidenceComposer(
        { type: "PHOTO", fileName: "extra.jpg", description: "" },
        MAX_EVIDENCE_ITEMS,
      );
      expect(errors.limit).toContain(String(MAX_EVIDENCE_ITEMS));
      expect(hasEvidenceComposerErrors(errors)).toBe(true);
    });

    it("accepts valid evidence composer input", () => {
      const errors = validateEvidenceComposer(
        {
          type: "DOCUMENT",
          fileName: "inspection-note.pdf",
          description: "Field sketch",
        },
        2,
      );
      expect(hasEvidenceComposerErrors(errors)).toBe(false);
    });
  });

  describe("validateEditorForm", () => {
    it("blocks submission when the draft is completely empty", () => {
      const errors = validateEditorForm(
        createInitialEditorState(),
        createInitialEvidenceComposer(),
      );
      expect(errors.emptyDraft).toMatch(/no issue information/i);
      expect(hasEditorValidationErrors(errors)).toBe(true);
    });

    it("flags unconfirmed evidence composer input before inspecting", () => {
      const composer = {
        type: "PHOTO" as const,
        fileName: "unconfirmed.jpg",
        description: "",
      };
      expect(hasUnconfirmedEvidenceInput(composer)).toBe(true);

      const errors = validateEditorForm(createInitialEditorState(), composer);
      expect(errors.unconfirmedEvidence).toMatch(/add evidence item/i);
      expect(errors.emptyDraft).toBeUndefined();
      expect(hasEditorValidationErrors(errors)).toBe(true);
    });

    it("permits partially incomplete drafts so deterministic rules can report omissions", () => {
      const partial: IssueEditorState = {
        ...createInitialEditorState(),
        title: "Water leak in Unit 301",
      };
      const errors = validateEditorForm(
        partial,
        createInitialEvidenceComposer(),
      );
      expect(hasEditorValidationErrors(errors)).toBe(false);
    });

    it("validates maximum field lengths and evidence item count", () => {
      const evidence: EvidenceDraftRow[] = Array.from(
        { length: MAX_EVIDENCE_ITEMS + 1 },
        (_, index) => ({
          id: `ev-${index}`,
          type: "PHOTO",
          fileName: `photo-${index}.jpg`,
          description: "",
        }),
      );

      const errors = validateEditorForm({
        ...createInitialEditorState(),
        title: "t".repeat(MAX_TITLE_LENGTH + 1),
        description: "d".repeat(MAX_DESCRIPTION_LENGTH + 1),
        locationDetails: "l".repeat(MAX_LOCATION_DETAILS_LENGTH + 1),
        documentNumber: "n".repeat(MAX_DOCUMENT_NUMBER_LENGTH + 1),
        documentRevision: "r".repeat(MAX_DOCUMENT_REVISION_LENGTH + 1),
        evidence,
      });

      expect(errors.title).toBeDefined();
      expect(errors.description).toBeDefined();
      expect(errors.locationDetails).toBeDefined();
      expect(errors.documentNumber).toBeDefined();
      expect(errors.documentRevision).toBeDefined();
      expect(errors.evidenceLimit).toBeDefined();
      expect(hasEditorValidationErrors(errors)).toBe(true);
    });
  });

  describe("buildIssueDraft", () => {
    it("trims fields, omits blank documentReference, and produces a schema-valid IssueDraft", () => {
      const draft = buildIssueDraft({
        ...createInitialEditorState(),
        projectId: " PRJ-001 ",
        locationId: " LOC-001 ",
        locationDetails: "  Below sink  ",
        discipline: "PLUMBING",
        title: "  Pipe leak  ",
        description: "  Water dripping from cold water line.  ",
        documentNumber: "   ",
        documentRevision: "",
        evidence: [
          {
            id: "ev-1",
            type: "PHOTO",
            fileName: "  leak.jpg  ",
            description: "   ",
          },
          {
            id: "ev-2",
            type: "DOCUMENT",
            fileName: "note.pdf",
            description: "  Site memo  ",
          },
        ],
      });

      expect(draft).toEqual({
        projectId: "PRJ-001",
        locationId: "LOC-001",
        locationDetails: "Below sink",
        discipline: "PLUMBING",
        title: "Pipe leak",
        description: "Water dripping from cold water line.",
        evidence: [
          { type: "PHOTO", fileName: "leak.jpg" },
          { type: "DOCUMENT", fileName: "note.pdf", description: "Site memo" },
        ],
      });
      expect(draft.documentReference).toBeUndefined();
    });

    it("includes documentReference when either documentNumber or revision is supplied", () => {
      const numberOnly = buildIssueDraft({
        ...createInitialEditorState(),
        documentNumber: " PL-103 ",
      });
      expect(numberOnly.documentReference).toEqual({
        documentNumber: "PL-103",
      });

      const revisionOnly = buildIssueDraft({
        ...createInitialEditorState(),
        documentRevision: " C ",
      });
      expect(revisionOnly.documentReference).toEqual({ revision: "C" });
    });
  });

  describe("serializeEditorComparisonKey", () => {
    it("ignores surrounding whitespace but changes when any semantic field or enableAI changes", () => {
      const base: IssueEditorState = {
        ...createInitialEditorState(),
        projectId: "PRJ-001",
        title: "Pipe leak",
        enableAI: false,
      };
      const padded: IssueEditorState = {
        ...base,
        title: "  Pipe leak  ",
      };

      expect(serializeEditorComparisonKey(base)).toBe(
        serializeEditorComparisonKey(padded),
      );
      expect(serializeEditorComparisonKey(base)).not.toBe(
        serializeEditorComparisonKey({ ...base, enableAI: true }),
      );
      expect(serializeEditorComparisonKey(base)).not.toBe(
        serializeEditorComparisonKey({ ...base, title: "Updated leak" }),
      );
    });
  });
});
