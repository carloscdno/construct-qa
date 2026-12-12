import type { AIObservation, AIResponse } from "@constructqa/shared";
import type { AIAnalysisContext, AIHistoricalIssue } from "../types.js";
import type { AIOutputViolation } from "./types.js";

function containsExcerpt(excerpt: string, sources: readonly string[]): boolean {
  return sources.some((source) => source.includes(excerpt));
}

function getCurrentIssueSources(context: AIAnalysisContext): string[] {
  return [
    context.title,
    context.description,
    ...(context.locationDetails ? [context.locationDetails] : []),
  ];
}

function getStructuredConsistencySources(context: AIAnalysisContext): string[] {
  const sources: string[] = [context.discipline];

  if (context.location) {
    sources.push(
      context.location.id,
      context.location.building,
      context.location.level,
    );

    if (context.location.zone) {
      sources.push(context.location.zone);
    }
  }

  if (context.referencedDocument) {
    sources.push(
      context.referencedDocument.documentNumber,
      context.referencedDocument.title,
      context.referencedDocument.discipline,
    );
  }

  return sources;
}

function getHistoricalIssueSources(issue: AIHistoricalIssue): string[] {
  return [issue.title, issue.description];
}

function validateExtractedDetails(
  response: AIResponse,
  context: AIAnalysisContext,
): AIOutputViolation[] {
  const violations: AIOutputViolation[] = [];

  const sources = [context.title, context.description];

  for (const [field, value] of Object.entries(response.extractedDetails)) {
    if (value !== null && !containsExcerpt(value, sources)) {
      violations.push({
        code: "UNGROUNDED_EXTRACTION",
        path: `extractedDetails.${field}`,
        message:
          "The extracted detail is not present in the current issue title or description.",
      });
    }
  }

  return violations;
}

function validateCurrentIssueEvidence(
  observation: AIObservation,
  context: AIAnalysisContext,
  observationIndex: number,
): AIOutputViolation[] {
  const violations: AIOutputViolation[] = [];
  const textSources = getCurrentIssueSources(context);
  const allowedSources =
    observation.code === "INCONSISTENT_DESCRIPTION"
      ? [...textSources, ...getStructuredConsistencySources(context)]
      : textSources;

  if (observation.code === "INCONSISTENT_DESCRIPTION") {
    const hasTextEvidence = observation.evidence.some((excerpt) =>
      containsExcerpt(excerpt, textSources),
    );

    if (!hasTextEvidence) {
      violations.push({
        code: "MISSING_CURRENT_ISSUE_EVIDENCE",
        path: `observations.${observationIndex}.evidence`,
        message:
          "The inconsistency observation must include evidence from the issue text.",
      });
    }
  }

  observation.evidence.forEach((excerpt, index) => {
    if (!containsExcerpt(excerpt, allowedSources)) {
      violations.push({
        code: "UNGROUNDED_EVIDENCE",
        path: `observations.${observationIndex}.evidence.${index}`,
        message: "The evidence is not present in the current issue.",
      });
    }
  });

  return violations;
}

function validateDuplicateEvidence(
  observation: AIObservation,
  context: AIAnalysisContext,
  observationIndex: number,
): AIOutputViolation[] {
  const violations: AIOutputViolation[] = [];

  const currentSources = getCurrentIssueSources(context);

  const historicalSources: string[] = [];

  observation.relatedIssueIds.forEach((issueId, index) => {
    const issue = context.historicalIssues.find(
      (candidate) => candidate.id === issueId,
    );

    const path = `observations.${observationIndex}.relatedIssueIds.${index}`;

    if (!issue) {
      violations.push({
        code: "UNKNOWN_RELATED_ISSUE",
        path,
        message:
          "The referenced issue is not an authorized historical candidate.",
      });

      return;
    }

    const sources = getHistoricalIssueSources(issue);

    historicalSources.push(...sources);

    const hasHistoricalEvidence = observation.evidence.some((excerpt) =>
      containsExcerpt(excerpt, sources),
    );

    if (!hasHistoricalEvidence) {
      violations.push({
        code: "MISSING_HISTORICAL_ISSUE_EVIDENCE",
        path,
        message: "The referenced historical issue has no supporting evidence.",
      });
    }
  });

  const hasCurrentEvidence = observation.evidence.some((excerpt) =>
    containsExcerpt(excerpt, currentSources),
  );

  if (!hasCurrentEvidence) {
    violations.push({
      code: "MISSING_CURRENT_ISSUE_EVIDENCE",
      path: `observations.${observationIndex}.evidence`,
      message:
        "The duplicate observation has no evidence from the current issue.",
    });
  }

  const authorizedSources = [...currentSources, ...historicalSources];

  observation.evidence.forEach((excerpt, index) => {
    if (!containsExcerpt(excerpt, authorizedSources)) {
      violations.push({
        code: "UNGROUNDED_EVIDENCE",
        path: `observations.${observationIndex}.evidence.${index}`,
        message:
          "The evidence is not present in the current issue or its referenced historical candidates.",
      });
    }
  });

  return violations;
}

export function validateGrounding(
  response: AIResponse,
  context: AIAnalysisContext,
): AIOutputViolation[] {
  const violations = validateExtractedDetails(response, context);

  response.observations.forEach((observation, index) => {
    const observationViolations =
      observation.code === "POTENTIAL_DUPLICATE"
        ? validateDuplicateEvidence(observation, context, index)
        : validateCurrentIssueEvidence(observation, context, index);

    violations.push(...observationViolations);
  });

  return violations;
}
