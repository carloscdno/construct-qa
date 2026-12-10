import { DisciplineSchema, EvidenceTypeSchema } from "@constructqa/shared";
import type { Discipline, EvidenceType } from "@constructqa/shared";
import {
  MAX_EVIDENCE_ITEMS,
  createInitialEditorState,
  createInitialEvidenceComposer,
} from "./types";
import type {
  EvidenceComposerState,
  EvidenceDraftRow,
  IssueEditorState,
} from "./types";
import {
  hasUnconfirmedEvidenceInput,
  isEditorDraftEmpty,
} from "./draft-builder";

const DRAFT_STORAGE_KEY = "constructqa:issue-editor-draft:v1";

export interface StoredDraft {
  editorState: IssueEditorState;
  evidenceComposer: EvidenceComposerState;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function parseDiscipline(value: unknown): Discipline | "" | null {
  if (value === "") {
    return "";
  }

  const parsed = DisciplineSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}

function parseEvidenceType(value: unknown): EvidenceType | null {
  const parsed = EvidenceTypeSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}

function parseEvidenceRows(value: unknown): EvidenceDraftRow[] | null {
  if (!Array.isArray(value) || value.length > MAX_EVIDENCE_ITEMS) {
    return null;
  }

  const rows: EvidenceDraftRow[] = [];

  for (const item of value) {
    if (!isRecord(item)) {
      return null;
    }

    const type = parseEvidenceType(item.type);

    if (
      typeof item.id !== "string" ||
      item.id.length === 0 ||
      type === null ||
      typeof item.fileName !== "string" ||
      typeof item.description !== "string"
    ) {
      return null;
    }

    rows.push({
      id: item.id,
      type,
      fileName: item.fileName,
      description: item.description,
    });
  }

  return rows;
}

function parseStoredDraft(raw: unknown): StoredDraft | null {
  if (
    !isRecord(raw) ||
    !isRecord(raw.editorState) ||
    !isRecord(raw.evidenceComposer)
  ) {
    return null;
  }

  const state = raw.editorState;
  const composer = raw.evidenceComposer;

  const discipline = parseDiscipline(state.discipline);
  const evidence = parseEvidenceRows(state.evidence);
  const composerType = parseEvidenceType(composer.type);

  if (
    typeof state.projectId !== "string" ||
    typeof state.locationId !== "string" ||
    typeof state.locationDetails !== "string" ||
    discipline === null ||
    typeof state.title !== "string" ||
    typeof state.description !== "string" ||
    typeof state.documentNumber !== "string" ||
    typeof state.documentRevision !== "string" ||
    evidence === null ||
    typeof state.enableAI !== "boolean" ||
    composerType === null ||
    typeof composer.fileName !== "string" ||
    typeof composer.description !== "string"
  ) {
    return null;
  }

  return {
    editorState: {
      projectId: state.projectId,
      locationId: state.locationId,
      locationDetails: state.locationDetails,
      discipline,
      title: state.title,
      description: state.description,
      documentNumber: state.documentNumber,
      documentRevision: state.documentRevision,
      evidence,
      enableAI: state.enableAI,
    },
    evidenceComposer: {
      type: composerType,
      fileName: composer.fileName,
      description: composer.description,
    },
  };
}

export function loadStoredDraft(): StoredDraft {
  if (typeof window === "undefined") {
    return {
      editorState: createInitialEditorState(),
      evidenceComposer: createInitialEvidenceComposer(),
    };
  }

  try {
    const raw = window.sessionStorage.getItem(DRAFT_STORAGE_KEY);

    if (!raw) {
      return {
        editorState: createInitialEditorState(),
        evidenceComposer: createInitialEvidenceComposer(),
      };
    }

    const parsed = parseStoredDraft(JSON.parse(raw));

    if (!parsed) {
      window.sessionStorage.removeItem(DRAFT_STORAGE_KEY);
      return {
        editorState: createInitialEditorState(),
        evidenceComposer: createInitialEvidenceComposer(),
      };
    }

    return parsed;
  } catch {
    return {
      editorState: createInitialEditorState(),
      evidenceComposer: createInitialEvidenceComposer(),
    };
  }
}

export function saveStoredDraft(
  editorState: IssueEditorState,
  evidenceComposer: EvidenceComposerState,
): void {
  if (typeof window === "undefined") {
    return;
  }

  try {
    if (
      isEditorDraftEmpty(editorState) &&
      !editorState.enableAI &&
      !hasUnconfirmedEvidenceInput(evidenceComposer)
    ) {
      window.sessionStorage.removeItem(DRAFT_STORAGE_KEY);
      return;
    }

    window.sessionStorage.setItem(
      DRAFT_STORAGE_KEY,
      JSON.stringify({ editorState, evidenceComposer }),
    );
  } catch {
    // Ignore storage quota or restricted browsing errors gracefully.
  }
}

export function clearStoredDraft(): void {
  if (typeof window === "undefined") {
    return;
  }

  try {
    window.sessionStorage.removeItem(DRAFT_STORAGE_KEY);
  } catch {
    // Ignore storage access errors.
  }
}
