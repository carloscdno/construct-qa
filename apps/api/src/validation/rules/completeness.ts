import type {
  FindingCode,
  IssueDraft,
  ValidationFinding,
} from "@constructqa/shared";
import type { ValidationRule } from "../types.js";
import { createDeterministicFinding } from "../findings.js";

interface RequiredFieldRule {
  field: keyof IssueDraft;
  code: FindingCode;
  message: string;
  recommendation: string;
}

const requiredFields: readonly RequiredFieldRule[] = [
  {
    field: "projectId",
    code: "MISSING_PROJECT",
    message: "The project identifier is missing.",
    recommendation: "Select a construction project.",
  },
  {
    field: "title",
    code: "MISSING_TITLE",
    message: "The issue title is missing.",
    recommendation: "Provide a descriptive issue title.",
  },
  {
    field: "description",
    code: "MISSING_DESCRIPTION",
    message: "The issue description is missing.",
    recommendation: "Describe the observed issue.",
  },
  {
    field: "discipline",
    code: "MISSING_DISCIPLINE",
    message: "The issue discipline is missing.",
    recommendation: "Select the relevant discipline.",
  },
  {
    field: "locationId",
    code: "MISSING_LOCATION",
    message: "The issue location is missing.",
    recommendation: "Select the affected project location.",
  },
];

function isMissing(value: unknown): boolean {
  return (
    value === undefined || (typeof value === "string" && value.trim() === "")
  );
}

export const validateCompleteness: ValidationRule = ({ draft }) => {
  const findings: ValidationFinding[] = [];

  for (const rule of requiredFields) {
    if (isMissing(draft[rule.field])) {
      findings.push(
        createDeterministicFinding({
          code: rule.code,
          severity: "ERROR",
          category: "COMPLETENESS",
          field: rule.field,
          message: rule.message,
          recommendation: rule.recommendation,
        }),
      );
    }
  }

  return findings;
};
