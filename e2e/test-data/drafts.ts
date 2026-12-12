import type { IssueDraft, ValidationResult } from "@constructqa/shared";

export const VALID_PLUMBING_DRAFT: IssueDraft = {
  projectId: "PRJ-001",
  locationId: "LOC-001",
  locationDetails: "Below bathroom sink, cold water riser",
  discipline: "PLUMBING",
  title: "Water leakage below bathroom sink",
  description:
    "Water is dripping steadily from the cold water pipe connection below the bathroom sink in Unit 301.",
  documentReference: {
    documentNumber: "PL-103",
    revision: "C",
  },
  evidence: [
    {
      type: "PHOTO",
      fileName: "unit-301-sink-leak.jpg",
      description: "Close-up of pipe fitting drip",
    },
  ],
};

export const INCOMPLETE_DRAFT: IssueDraft = {
  projectId: "PRJ-001",
  title: "Unfinished draft missing details",
  evidence: [],
};

export const MOCK_AI_COMPLETED_RESULT: ValidationResult = {
  assessmentId: "e2e-asm-ai-completed",
  assessedAt: "2026-12-11T12:00:00.000Z",
  status: "NEEDS_REVIEW",
  findings: [
    {
      code: "MISSING_EVIDENCE",
      source: "DETERMINISTIC",
      severity: "INFO",
      category: "COMPLETENESS",
      field: "evidence",
      message: "No supporting evidence metadata was attached.",
      recommendation: "Attach photo or document metadata if available.",
      evidence: [],
      relatedIssueIds: [],
    },
    {
      code: "POTENTIAL_DUPLICATE",
      source: "AI",
      severity: "WARNING",
      category: "DUPLICATION",
      message:
        "Reported bathroom sink leak in Unit 302 closely resembles an active historical issue.",
      recommendation:
        "Review ISS-002 to confirm whether this is a duplicate report.",
      evidence: [
        "Water is dripping from the cold water pipe connection below the bathroom sink in Unit 302.",
      ],
      relatedIssueIds: ["ISS-002"],
    },
  ],
  aiAnalysis: {
    status: "COMPLETED",
    model: "gemini-3.5-flash-lite",
    extractedDetails: {
      affectedComponent: "cold water pipe connection",
      observedCondition: "Water is dripping",
      reportedLocation: "Unit 302",
    },
  },
};

export const MOCK_AI_FAILED_RESULT: ValidationResult = {
  assessmentId: "e2e-asm-ai-failed",
  assessedAt: "2026-12-11T12:05:00.000Z",
  status: "NO_BLOCKING_FINDINGS",
  findings: [
    {
      code: "MISSING_EVIDENCE",
      source: "DETERMINISTIC",
      severity: "INFO",
      category: "COMPLETENESS",
      field: "evidence",
      message: "No supporting evidence metadata was attached.",
      recommendation: "Attach photo or document metadata if available.",
      evidence: [],
      relatedIssueIds: [],
    },
  ],
  aiAnalysis: {
    status: "FAILED",
    reason: "AI output failed grounding validation.",
  },
};

export const MOCK_AI_SKIPPED_RESULT: ValidationResult = {
  assessmentId: "e2e-asm-ai-skipped",
  assessedAt: "2026-12-11T12:10:00.000Z",
  status: "INCOMPLETE",
  findings: [
    {
      code: "MISSING_DESCRIPTION",
      source: "DETERMINISTIC",
      severity: "ERROR",
      category: "COMPLETENESS",
      field: "description",
      message: "Issue description is required.",
      recommendation: "Provide a clear description of the observed issue.",
      evidence: [],
      relatedIssueIds: [],
    },
  ],
  aiAnalysis: {
    status: "SKIPPED",
    reason: "AI analysis requires valid issue context: MISSING_DESCRIPTION.",
  },
};
