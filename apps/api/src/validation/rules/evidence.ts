import type { ValidationRule } from "../types.js";
import { createDeterministicFinding } from "../findings.js";

export const validateEvidence: ValidationRule = ({ draft }) => {
  if (draft.evidence.length > 0) {
    return [];
  }

  return [
    createDeterministicFinding({
      code: "MISSING_EVIDENCE",
      severity: "INFO",
      category: "COMPLETENESS",
      field: "evidence",
      message: "No supporting evidence metadata was provided.",
      recommendation:
        "Consider adding relevant supporting evidence to improve issue traceability.",
    }),
  ];
};
