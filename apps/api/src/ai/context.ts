import type { ConstructionIssue, Discipline } from "@constructqa/shared";
import type { ValidationContext } from "../validation/types.js";
import { validateCompleteness } from "../validation/rules/completeness.js";
import { validateReferences } from "../validation/rules/references.js";
import type { AIContextBuildResult, AIHistoricalIssue } from "./types.js";

const DEFAULT_MAX_CANDIDATES = 10;
const MAX_ALLOWED_CANDIDATES = 20;

interface CandidateCriteria {
  projectId: string;
  locationId: string;
  discipline: Discipline;
}

interface RankedCandidate {
  issue: ConstructionIssue;
  score: number;
}

function validateCandidateLimit(maxCandidates: number): void {
  if (
    !Number.isInteger(maxCandidates) ||
    maxCandidates < 0 ||
    maxCandidates > MAX_ALLOWED_CANDIDATES
  ) {
    throw new RangeError(
      `Candidate limit must be an integer between 0 and ${MAX_ALLOWED_CANDIDATES}.`,
    );
  }
}

function getBlockingFindingCodes(context: ValidationContext): string[] {
  return [...validateCompleteness(context), ...validateReferences(context)]
    .filter((finding) => finding.severity === "ERROR")
    .map((finding) => finding.code);
}

function calculateCandidateScore(
  issue: ConstructionIssue,
  criteria: CandidateCriteria,
): number {
  let score = 0;

  if (issue.locationId === criteria.locationId) {
    score += 2;
  }

  if (issue.discipline === criteria.discipline) {
    score += 1;
  }

  return score;
}

function compareCandidates(
  first: RankedCandidate,
  second: RankedCandidate,
): number {
  const scoreDifference = second.score - first.score;

  if (scoreDifference !== 0) {
    return scoreDifference;
  }

  const dateDifference =
    Date.parse(second.issue.createdAt) - Date.parse(first.issue.createdAt);

  if (dateDifference !== 0) {
    return dateDifference;
  }

  return first.issue.id.localeCompare(second.issue.id);
}

function toAIHistoricalIssue(issue: ConstructionIssue): AIHistoricalIssue {
  return {
    id: issue.id,
    title: issue.title,
    description: issue.description,
    discipline: issue.discipline,
    locationId: issue.locationId,
    status: issue.status,
  };
}

function selectHistoricalIssues(
  issues: readonly ConstructionIssue[],
  criteria: CandidateCriteria,
  maxCandidates: number,
): AIHistoricalIssue[] {
  return issues
    .filter((issue) => issue.projectId === criteria.projectId)
    .map((issue) => ({
      issue,
      score: calculateCandidateScore(issue, criteria),
    }))
    .sort(compareCandidates)
    .slice(0, maxCandidates)
    .map(({ issue }) => toAIHistoricalIssue(issue));
}

export function buildAIContext(
  context: ValidationContext,
  maxCandidates = DEFAULT_MAX_CANDIDATES,
): AIContextBuildResult {
  validateCandidateLimit(maxCandidates);

  const blockingCodes = getBlockingFindingCodes(context);

  if (blockingCodes.length > 0) {
    return {
      status: "SKIPPED",
      reason: `AI analysis requires valid issue context: ${blockingCodes.join(", ")}.`,
    };
  }

  const {
    projectId,
    title,
    description,
    discipline,
    locationId,
    locationDetails,
  } = context.draft;

  if (!projectId || !title || !description || !discipline || !locationId) {
    return {
      status: "SKIPPED",
      reason: "Required issue context is missing.",
    };
  }

  const historicalIssues = selectHistoricalIssues(
    context.dataset.issues,
    {
      projectId,
      locationId,
      discipline,
    },
    maxCandidates,
  );

  return {
    status: "READY",
    context: {
      projectId,
      title,
      description,
      discipline,
      locationId,
      ...(locationDetails ? { locationDetails } : {}),
      historicalIssues,
    },
  };
}
