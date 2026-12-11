import { describe, expect, it } from "vitest";
import {
  clearStoredDraft,
  loadStoredDraft,
  saveStoredDraft,
} from "../src/features/issue-editor/draft-storage";
import {
  MAX_EVIDENCE_ITEMS,
  createInitialEditorState,
  createInitialEvidenceComposer,
} from "../src/features/issue-editor/types";
import type {
  EvidenceComposerState,
  IssueEditorState,
} from "../src/features/issue-editor/types";

const STORAGE_KEY = "constructqa:issue-editor-draft:v1";

describe("draft-storage", () => {
  it("returns initial state when sessionStorage is empty", () => {
    const loaded = loadStoredDraft();
    expect(loaded.editorState).toEqual(createInitialEditorState());
    expect(loaded.evidenceComposer).toEqual(createInitialEvidenceComposer());
  });

  it("saves and restores a populated draft including evidence rows and composer input", () => {
    const editorState: IssueEditorState = {
      ...createInitialEditorState(),
      projectId: "PRJ-001",
      locationId: "LOC-001",
      discipline: "PLUMBING",
      title: "Water leakage below bathroom sink",
      description: "Cold water pipe connection dripping in Unit 301.",
      documentNumber: "PL-103",
      documentRevision: "C",
      evidence: [
        {
          id: "ev-1",
          type: "PHOTO",
          fileName: "unit-301-leak.jpg",
          description: "Under sink view",
        },
      ],
      enableAI: true,
    };

    const evidenceComposer: EvidenceComposerState = {
      type: "DOCUMENT",
      fileName: "field-sketch.pdf",
      description: "Pending note",
    };

    saveStoredDraft(editorState, evidenceComposer);
    const restored = loadStoredDraft();

    expect(restored.editorState).toEqual(editorState);
    expect(restored.evidenceComposer).toEqual(evidenceComposer);
  });

  it("removes the storage entry when saving a completely empty draft", () => {
    saveStoredDraft(
      { ...createInitialEditorState(), title: "Temporary" },
      createInitialEvidenceComposer(),
    );
    expect(window.sessionStorage.getItem(STORAGE_KEY)).not.toBeNull();

    saveStoredDraft(
      createInitialEditorState(),
      createInitialEvidenceComposer(),
    );
    expect(window.sessionStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it("clears stored draft explicitly", () => {
    saveStoredDraft(
      { ...createInitialEditorState(), title: "Persisted" },
      createInitialEvidenceComposer(),
    );
    clearStoredDraft();
    expect(window.sessionStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it("recovers safely and purges invalid or corrupted storage payloads", () => {
    window.sessionStorage.setItem(STORAGE_KEY, "{not valid json");
    expect(loadStoredDraft().editorState).toEqual(createInitialEditorState());

    window.sessionStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        editorState: {
          ...createInitialEditorState(),
          discipline: "INVALID_TRADE",
        },
        evidenceComposer: createInitialEvidenceComposer(),
      }),
    );
    expect(loadStoredDraft().editorState).toEqual(createInitialEditorState());
    expect(window.sessionStorage.getItem(STORAGE_KEY)).toBeNull();

    window.sessionStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        editorState: {
          ...createInitialEditorState(),
          evidence: Array.from({ length: MAX_EVIDENCE_ITEMS + 1 }, (_, i) => ({
            id: `ev-${i}`,
            type: "PHOTO",
            fileName: `f-${i}.jpg`,
            description: "",
          })),
        },
        evidenceComposer: createInitialEvidenceComposer(),
      }),
    );
    expect(loadStoredDraft().editorState).toEqual(createInitialEditorState());
    expect(window.sessionStorage.getItem(STORAGE_KEY)).toBeNull();
  });
});
