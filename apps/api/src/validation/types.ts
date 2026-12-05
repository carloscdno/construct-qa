import type {
  IssueDraft,
  ProjectDataset,
  ValidationFinding,
} from "@constructqa/shared";

export interface ValidationContext {
  draft: IssueDraft;
  dataset: ProjectDataset;
}

export type ValidationRule = (
  context: ValidationContext,
) => ValidationFinding[];
