import { z } from "zod";
import { IdentifierSchema } from "./common.js";
import { ValidationFindingSchema } from "./finding.js";
import type { ValidationFinding } from "./finding.js";
import { AIExtractedDetailsSchema } from "./ai.js";

export const AssessmentStatusSchema = z.enum([
  "INCOMPLETE",
  "NEEDS_REVIEW",
  "NO_BLOCKING_FINDINGS",
]);

export const AIAnalysisStatusSchema = z.enum([
  "NOT_REQUESTED",
  "COMPLETED",
  "FAILED",
  "SKIPPED",
]);

export const AIAnalysisSchema = z.strictObject({
  status: AIAnalysisStatusSchema,
  model: z.string().trim().min(1).max(200).optional(),
  reason: z.string().trim().min(1).max(1000).optional(),
  extractedDetails: AIExtractedDetailsSchema.optional(),
});
export type AssessmentStatus = z.infer<typeof AssessmentStatusSchema>;

export type AIAnalysisStatus = z.infer<typeof AIAnalysisStatusSchema>;

export type AIAnalysis = z.infer<typeof AIAnalysisSchema>;

export function deriveAssessmentStatus(
  findings: readonly ValidationFinding[],
): AssessmentStatus {
  if (findings.some((finding) => finding.severity === "ERROR")) {
    return "INCOMPLETE";
  }

  if (findings.some((finding) => finding.severity === "WARNING")) {
    return "NEEDS_REVIEW";
  }

  return "NO_BLOCKING_FINDINGS";
}

export const ValidationResultSchema = z
  .strictObject({
    assessmentId: IdentifierSchema,
    assessedAt: z.iso.datetime({ offset: true }),
    status: AssessmentStatusSchema,
    findings: z.array(ValidationFindingSchema),
    aiAnalysis: AIAnalysisSchema,
  })
  .superRefine((result, ctx) => {
    const expectedStatus = deriveAssessmentStatus(result.findings);

    if (result.status !== expectedStatus) {
      ctx.addIssue({
        code: "custom",
        path: ["status"],
        message: "Assessment status does not match findings.",
      });
    }

    const hasAIFindings = result.findings.some(
      (finding) => finding.source === "AI",
    );

    if (hasAIFindings && result.aiAnalysis.status !== "COMPLETED") {
      ctx.addIssue({
        code: "custom",
        path: ["aiAnalysis", "status"],
        message: "AI findings require a completed AI analysis.",
      });
    }

    if (result.aiAnalysis.status === "COMPLETED" && !result.aiAnalysis.model) {
      ctx.addIssue({
        code: "custom",
        path: ["aiAnalysis", "model"],
        message: "Completed AI analysis requires a model identifier.",
      });
    }

    if (
      (result.aiAnalysis.status === "FAILED" ||
        result.aiAnalysis.status === "SKIPPED") &&
      !result.aiAnalysis.reason
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["aiAnalysis", "reason"],
        message: "Failed or skipped AI analysis requires a reason.",
      });
    }

    if (
      result.aiAnalysis.extractedDetails !== undefined &&
      result.aiAnalysis.status !== "COMPLETED"
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["aiAnalysis", "extractedDetails"],
        message: "Extracted details require completed AI analysis.",
      });
    }
  });

export type ValidationResult = z.infer<typeof ValidationResultSchema>;
