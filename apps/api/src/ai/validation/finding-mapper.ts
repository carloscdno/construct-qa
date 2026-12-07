import {
  ValidationFindingSchema,
  type AIObservation,
  type AIObservationCode,
  type ValidationFinding,
} from "@constructqa/shared";

const CATEGORY_BY_CODE: Record<
  AIObservationCode,
  ValidationFinding["category"]
> = {
  AMBIGUOUS_DESCRIPTION: "CLARITY",
  INCONSISTENT_DESCRIPTION: "CONSISTENCY",
  POTENTIAL_DUPLICATE: "DUPLICATION",
};

export function mapAIObservation(
  observation: AIObservation,
): ValidationFinding {
  return ValidationFindingSchema.parse({
    code: observation.code,
    source: "AI",
    severity: "WARNING",
    category: CATEGORY_BY_CODE[observation.code],
    message: observation.message,
    recommendation: observation.recommendation,
    evidence: [...observation.evidence],
    relatedIssueIds: [...observation.relatedIssueIds],
  });
}
