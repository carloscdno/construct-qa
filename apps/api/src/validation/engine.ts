import { randomUUID } from "node:crypto";
import {
  deriveAssessmentStatus,
  ValidationResultSchema,
} from "@constructqa/shared";
import type { ValidationResult } from "@constructqa/shared";
import type { ValidationContext, ValidationRule } from "./types.js";
import { validateCompleteness } from "./rules/completeness.js";
import { validateReferences } from "./rules/references.js";
import { validateDocuments } from "./rules/documents.js";
import { validateEvidence } from "./rules/evidence.js";

export interface AssessmentDependencies {
  generateId: () => string;
  now: () => Date;
}

const defaultDependencies: AssessmentDependencies = {
  generateId: randomUUID,
  now: () => new Date(),
};

const deterministicRules: readonly ValidationRule[] = [
  validateCompleteness,
  validateReferences,
  validateDocuments,
  validateEvidence,
];

export function assessIssue(
  context: ValidationContext,
  dependencies: AssessmentDependencies = defaultDependencies,
): ValidationResult {
  const findings = deterministicRules.flatMap((rule) => rule(context));

  const result: ValidationResult = {
    assessmentId: dependencies.generateId(),
    assessedAt: dependencies.now().toISOString(),
    status: deriveAssessmentStatus(findings),
    findings,
    aiAnalysis: {
      status: "NOT_REQUESTED",
    },
  };

  return ValidationResultSchema.parse(result);
}
