import { IssueDraftSchema } from "@constructqa/shared";
import type { EvidenceMetadata, IssueDraft } from "@constructqa/shared";
import {
  MAX_DESCRIPTION_LENGTH,
  MAX_DOCUMENT_NUMBER_LENGTH,
  MAX_DOCUMENT_REVISION_LENGTH,
  MAX_EVIDENCE_DESCRIPTION_LENGTH,
  MAX_EVIDENCE_FILENAME_LENGTH,
  MAX_EVIDENCE_ITEMS,
  MAX_LOCATION_DETAILS_LENGTH,
  MAX_TITLE_LENGTH,
} from "./types";
import type { EditorValidationErrors, IssueEditorState } from "./types";

export function isEditorDraftEmpty(state: IssueEditorState): boolean {
  return (
    !state.projectId.trim() &&
    !state.locationId.trim() &&
    !state.locationDetails.trim() &&
    !state.discipline &&
    !state.title.trim() &&
    !state.description.trim() &&
    !state.documentNumber.trim() &&
    !state.documentRevision.trim() &&
    state.evidence.length === 0
  );
}

export function validateEditorForm(
  state: IssueEditorState,
): EditorValidationErrors {
  const errors: EditorValidationErrors = {
    evidenceFileNames: {},
    evidenceDescriptions: {},
  };

  if (isEditorDraftEmpty(state)) {
    errors.emptyDraft =
      "No issue information has been entered. Provide at least one field before inspecting an issue.";
    return errors;
  }

  if (state.title.trim().length > MAX_TITLE_LENGTH) {
    errors.title = `Title must be ${MAX_TITLE_LENGTH} characters or fewer.`;
  }

  if (state.description.trim().length > MAX_DESCRIPTION_LENGTH) {
    errors.description = `Description must be ${MAX_DESCRIPTION_LENGTH} characters or fewer.`;
  }

  if (state.locationDetails.trim().length > MAX_LOCATION_DETAILS_LENGTH) {
    errors.locationDetails = `Location details must be ${MAX_LOCATION_DETAILS_LENGTH} characters or fewer.`;
  }

  if (state.documentNumber.trim().length > MAX_DOCUMENT_NUMBER_LENGTH) {
    errors.documentNumber = `Document number must be ${MAX_DOCUMENT_NUMBER_LENGTH} characters or fewer.`;
  }

  if (state.documentRevision.trim().length > MAX_DOCUMENT_REVISION_LENGTH) {
    errors.documentRevision = `Revision must be ${MAX_DOCUMENT_REVISION_LENGTH} characters or fewer.`;
  }

  if (state.evidence.length > MAX_EVIDENCE_ITEMS) {
    errors.evidenceLimit = `At most ${MAX_EVIDENCE_ITEMS} evidence metadata items are allowed.`;
  }

  for (const row of state.evidence) {
    const trimmedFileName = row.fileName.trim();
    const trimmedDescription = row.description.trim();

    if (!trimmedFileName) {
      errors.evidenceFileNames[row.id] =
        "File name is required for each added evidence item.";
    } else if (trimmedFileName.length > MAX_EVIDENCE_FILENAME_LENGTH) {
      errors.evidenceFileNames[row.id] =
        `File name must be ${MAX_EVIDENCE_FILENAME_LENGTH} characters or fewer.`;
    }

    if (trimmedDescription.length > MAX_EVIDENCE_DESCRIPTION_LENGTH) {
      errors.evidenceDescriptions[row.id] =
        `Description must be ${MAX_EVIDENCE_DESCRIPTION_LENGTH} characters or fewer.`;
    }
  }

  return errors;
}

export function hasEditorValidationErrors(
  errors: EditorValidationErrors,
): boolean {
  return (
    Boolean(errors.emptyDraft) ||
    Boolean(errors.title) ||
    Boolean(errors.description) ||
    Boolean(errors.locationDetails) ||
    Boolean(errors.documentNumber) ||
    Boolean(errors.documentRevision) ||
    Boolean(errors.evidenceLimit) ||
    Object.keys(errors.evidenceFileNames).length > 0 ||
    Object.keys(errors.evidenceDescriptions).length > 0
  );
}

export function buildIssueDraft(state: IssueEditorState): IssueDraft {
  const projectId = state.projectId.trim();
  const locationId = state.locationId.trim();
  const locationDetails = state.locationDetails.trim();
  const title = state.title.trim();
  const description = state.description.trim();
  const documentNumber = state.documentNumber.trim();
  const documentRevision = state.documentRevision.trim();

  const evidence: EvidenceMetadata[] = state.evidence.map((row) => {
    const item: EvidenceMetadata = {
      type: row.type,
      fileName: row.fileName.trim(),
    };

    const rowDescription = row.description.trim();

    if (rowDescription) {
      item.description = rowDescription;
    }

    return item;
  });

  const candidate: Record<string, unknown> = {
    evidence,
  };

  if (projectId) {
    candidate.projectId = projectId;
  }

  if (locationId) {
    candidate.locationId = locationId;
  }

  if (locationDetails) {
    candidate.locationDetails = locationDetails;
  }

  if (state.discipline) {
    candidate.discipline = state.discipline;
  }

  if (title) {
    candidate.title = title;
  }

  if (description) {
    candidate.description = description;
  }

  if (documentNumber || documentRevision) {
    const documentReference: Record<string, string> = {};

    if (documentNumber) {
      documentReference.documentNumber = documentNumber;
    }

    if (documentRevision) {
      documentReference.revision = documentRevision;
    }

    candidate.documentReference = documentReference;
  }

  return IssueDraftSchema.parse(candidate);
}
