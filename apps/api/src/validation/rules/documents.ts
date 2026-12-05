import type {
  DocumentReference,
  IssueDraft,
  ProjectDataset,
  ProjectDocument,
  ValidationFinding,
} from "@constructqa/shared";
import type { ValidationRule } from "../types.js";
import { createDeterministicFinding } from "../findings.js";

function validateDocumentCompleteness(
  reference: DocumentReference,
): ValidationFinding[] {
  const findings: ValidationFinding[] = [];

  if (!reference.documentNumber?.trim()) {
    findings.push(
      createDeterministicFinding({
        code: "MISSING_DOCUMENT_NUMBER",
        severity: "WARNING",
        category: "COMPLETENESS",
        field: "documentReference.documentNumber",
        message: "The document number is missing.",
        recommendation: "Provide the number of the referenced document.",
      }),
    );
  }

  if (!reference.revision?.trim()) {
    findings.push(
      createDeterministicFinding({
        code: "MISSING_DOCUMENT_REVISION",
        severity: "WARNING",
        category: "COMPLETENESS",
        field: "documentReference.revision",
        message: "The document revision is missing.",
        recommendation: "Provide the revision of the referenced document.",
      }),
    );
  }

  return findings;
}

function resolveProjectDocument(
  dataset: ProjectDataset,
  projectId: string,
  documentNumber: string,
): ProjectDocument | undefined {
  return dataset.documents.find(
    (document) =>
      document.projectId === projectId &&
      document.documentNumber === documentNumber,
  );
}

function validateDocumentConsistency(
  draft: IssueDraft,
  document: ProjectDocument,
): ValidationFinding[] {
  const findings: ValidationFinding[] = [];

  const revision = draft.documentReference?.revision?.trim();

  if (revision && revision !== document.currentRevision) {
    findings.push(
      createDeterministicFinding({
        code: "DOCUMENT_REVISION_MISMATCH",
        severity: "WARNING",
        category: "CONSISTENCY",
        field: "documentReference.revision",
        message:
          "The provided revision differs from the registered current revision.",
        recommendation: "Verify which document revision applies to this issue.",
        evidence: [
          `Document number: ${document.documentNumber}`,
          `Provided revision: ${revision}`,
          `Registered revision: ${document.currentRevision}`,
        ],
      }),
    );
  }

  if (draft.discipline && draft.discipline !== document.discipline) {
    findings.push(
      createDeterministicFinding({
        code: "DOCUMENT_DISCIPLINE_MISMATCH",
        severity: "INFO",
        category: "CONSISTENCY",
        field: "documentReference",
        message: "The referenced document belongs to a different discipline.",
        recommendation:
          "Confirm that the cross-disciplinary reference is relevant to the issue.",
        evidence: [
          `Document number: ${document.documentNumber}`,
          `Issue discipline: ${draft.discipline}`,
          `Document discipline: ${document.discipline}`,
        ],
      }),
    );
  }

  return findings;
}

export const validateDocuments: ValidationRule = ({ draft, dataset }) => {
  const reference = draft.documentReference;

  if (!reference) {
    return [];
  }

  const findings = validateDocumentCompleteness(reference);

  const documentNumber = reference.documentNumber?.trim();

  const project = dataset.projects.find((item) => item.id === draft.projectId);

  if (!project || !documentNumber) {
    return findings;
  }

  const document = resolveProjectDocument(dataset, project.id, documentNumber);

  if (!document) {
    findings.push(
      createDeterministicFinding({
        code: "UNKNOWN_DOCUMENT",
        severity: "WARNING",
        category: "REFERENCE",
        field: "documentReference.documentNumber",
        message:
          "The referenced document does not exist in the selected project.",
        recommendation:
          "Verify the document number against the project records.",
        evidence: [
          `Selected project: ${project.id}`,
          `Provided document number: ${documentNumber}`,
        ],
      }),
    );

    return findings;
  }

  return [...findings, ...validateDocumentConsistency(draft, document)];
};
