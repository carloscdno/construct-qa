import type {
  AIAnalysisStatus,
  AssessmentStatus,
  FindingCategory,
  FindingSeverity,
  FindingSource,
  ValidationFinding,
} from "@constructqa/shared";

export interface AssessmentStatusMeta {
  label: string;
  summary: string;
  tone: "error" | "warning" | "positive";
}

export const ASSESSMENT_STATUS_META: Record<
  AssessmentStatus,
  AssessmentStatusMeta
> = {
  INCOMPLETE: {
    label: "Incomplete",
    summary:
      "Blocking errors were detected. Resolve missing or invalid required information before submission.",
    tone: "error",
  },
  NEEDS_REVIEW: {
    label: "Needs review",
    summary:
      "No blocking errors, but warnings require human verification before proceeding.",
    tone: "warning",
  },
  NO_BLOCKING_FINDINGS: {
    label: "No blocking findings",
    summary:
      "No blocking errors or warnings were reported. This is not formal approval or technical certification.",
    tone: "positive",
  },
};

export interface AIStatusMeta {
  label: string;
  tone: "neutral" | "positive" | "warning" | "error";
}

export const AI_STATUS_META: Record<AIAnalysisStatus, AIStatusMeta> = {
  NOT_REQUESTED: {
    label: "Not requested",
    tone: "neutral",
  },
  COMPLETED: {
    label: "Completed",
    tone: "positive",
  },
  SKIPPED: {
    label: "Skipped",
    tone: "warning",
  },
  FAILED: {
    label: "Failed (degraded)",
    tone: "error",
  },
};

export const FINDING_SOURCE_LABELS: Record<FindingSource, string> = {
  DETERMINISTIC: "Deterministic rule",
  AI: "AI advisory",
};

export const FINDING_SEVERITY_LABELS: Record<FindingSeverity, string> = {
  ERROR: "Error",
  WARNING: "Warning",
  INFO: "Info",
};

export const FINDING_CATEGORY_LABELS: Record<FindingCategory, string> = {
  COMPLETENESS: "Completeness",
  CONSISTENCY: "Consistency",
  REFERENCE: "Reference",
  CLARITY: "Clarity",
  DUPLICATION: "Duplication",
};

const FIELD_LABELS: Record<string, string> = {
  projectId: "Project",
  locationId: "Location",
  locationDetails: "Location details",
  discipline: "Discipline",
  title: "Title",
  description: "Description",
  documentReference: "Document reference",
  "documentReference.documentNumber": "Document number",
  "documentReference.revision": "Document revision",
  evidence: "Evidence metadata",
};

export function formatFindingField(field: string): string {
  return FIELD_LABELS[field] ?? field;
}

export function formatAssessedTimestamp(isoString: string): string {
  const date = new Date(isoString);

  if (Number.isNaN(date.getTime())) {
    return isoString;
  }

  return new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium",
    timeStyle: "medium",
  }).format(date);
}

export interface FindingSummaryCounts {
  total: number;
  errors: number;
  warnings: number;
  info: number;
  deterministic: number;
  ai: number;
}

export function summarizeFindings(
  findings: readonly ValidationFinding[],
): FindingSummaryCounts {
  let errors = 0;
  let warnings = 0;
  let info = 0;
  let deterministic = 0;
  let ai = 0;

  for (const finding of findings) {
    if (finding.severity === "ERROR") {
      errors += 1;
    } else if (finding.severity === "WARNING") {
      warnings += 1;
    } else {
      info += 1;
    }

    if (finding.source === "DETERMINISTIC") {
      deterministic += 1;
    } else {
      ai += 1;
    }
  }

  return {
    total: findings.length,
    errors,
    warnings,
    info,
    deterministic,
    ai,
  };
}
