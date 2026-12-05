import type { ValidationFinding } from "@constructqa/shared";

type DeterministicFindingInput = Omit<
  ValidationFinding,
  "source" | "relatedIssueIds" | "evidence"
> & {
  evidence?: string[];
};

export function createDeterministicFinding(
  input: DeterministicFindingInput,
): ValidationFinding {
  return {
    ...input,
    source: "DETERMINISTIC",
    evidence: input.evidence ?? [],
    relatedIssueIds: [],
  };
}
