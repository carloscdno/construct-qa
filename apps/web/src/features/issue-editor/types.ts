import type {
  Discipline,
  EvidenceType,
  IssueDraft,
  ProjectLocation,
} from "@constructqa/shared";

export interface EvidenceDraftRow {
  id: string;
  type: EvidenceType;
  fileName: string;
  description: string;
}

export interface EvidenceComposerState {
  type: EvidenceType;
  fileName: string;
  description: string;
}

export interface EvidenceComposerErrors {
  fileName?: string;
  description?: string;
  limit?: string;
}

export interface IssueEditorState {
  projectId: string;
  locationId: string;
  locationDetails: string;
  discipline: Discipline | "";
  title: string;
  description: string;
  documentNumber: string;
  documentRevision: string;
  evidence: EvidenceDraftRow[];
  enableAI: boolean;
}

export interface EditorValidationErrors {
  emptyDraft?: string;
  title?: string;
  description?: string;
  locationDetails?: string;
  documentNumber?: string;
  documentRevision?: string;
  evidenceLimit?: string;
  unconfirmedEvidence?: string;
}

export interface PreparedDraftSnapshot {
  draft: IssueDraft;
  enableAI: boolean;
  preparedAt: string;
}

export const MAX_EVIDENCE_ITEMS = 20;
export const MAX_TITLE_LENGTH = 200;
export const MAX_DESCRIPTION_LENGTH = 5000;
export const MAX_LOCATION_DETAILS_LENGTH = 1000;
export const MAX_DOCUMENT_NUMBER_LENGTH = 100;
export const MAX_DOCUMENT_REVISION_LENGTH = 50;
export const MAX_EVIDENCE_FILENAME_LENGTH = 255;
export const MAX_EVIDENCE_DESCRIPTION_LENGTH = 1000;

export const DISCIPLINE_OPTIONS: readonly {
  value: Discipline;
  label: string;
}[] = [
  { value: "ARCHITECTURAL", label: "Architectural" },
  { value: "STRUCTURAL", label: "Structural" },
  { value: "MECHANICAL", label: "Mechanical" },
  { value: "ELECTRICAL", label: "Electrical" },
  { value: "PLUMBING", label: "Plumbing" },
  { value: "FIRE_PROTECTION", label: "Fire Protection" },
  { value: "CIVIL", label: "Civil" },
  { value: "OTHER", label: "Other" },
];

export const EVIDENCE_TYPE_OPTIONS: readonly {
  value: EvidenceType;
  label: string;
}[] = [
  { value: "PHOTO", label: "Photo" },
  { value: "VIDEO", label: "Video" },
  { value: "DOCUMENT", label: "Document" },
  { value: "OTHER", label: "Other" },
];

export function createInitialEvidenceComposer(): EvidenceComposerState {
  return {
    type: "PHOTO",
    fileName: "",
    description: "",
  };
}

export function createInitialEditorState(): IssueEditorState {
  return {
    projectId: "",
    locationId: "",
    locationDetails: "",
    discipline: "",
    title: "",
    description: "",
    documentNumber: "",
    documentRevision: "",
    evidence: [],
    enableAI: false,
  };
}

export function formatLocationLabel(location: ProjectLocation): string {
  const parts = [location.building, location.level];

  if (location.zone) {
    parts.push(location.zone);
  }

  return `${location.id} — ${parts.join(" · ")}`;
}

export function getDisciplineLabel(discipline: Discipline): string {
  const match = DISCIPLINE_OPTIONS.find(
    (option) => option.value === discipline,
  );

  return match ? match.label : discipline;
}
