import { z } from "zod";
import { IdentifierSchema } from "./common.js";

export const FindingSourceSchema = z.enum(["DETERMINISTIC", "AI"]);

export const FindingSeveritySchema = z.enum(["ERROR", "WARNING", "INFO"]);

export const FindingCategorySchema = z.enum([
  "COMPLETENESS",
  "CONSISTENCY",
  "REFERENCE",
  "CLARITY",
  "DUPLICATION",
]);

export const FindingCodeSchema = z.enum([
  "MISSING_PROJECT",
  "MISSING_TITLE",
  "MISSING_DESCRIPTION",
  "MISSING_DISCIPLINE",
  "MISSING_LOCATION",
  "UNKNOWN_PROJECT",
  "UNKNOWN_LOCATION",
  "LOCATION_PROJECT_MISMATCH",
  "MISSING_DOCUMENT_NUMBER",
  "MISSING_DOCUMENT_REVISION",
  "UNKNOWN_DOCUMENT",
  "DOCUMENT_REVISION_MISMATCH",
  "DOCUMENT_DISCIPLINE_MISMATCH",
  "MISSING_EVIDENCE",
  "AMBIGUOUS_DESCRIPTION",
  "INCONSISTENT_DESCRIPTION",
  "POTENTIAL_DUPLICATE",
]);

export const ValidationFindingSchema = z
  .strictObject({
    code: FindingCodeSchema,
    source: FindingSourceSchema,
    severity: FindingSeveritySchema,
    category: FindingCategorySchema,
    field: z.string().trim().min(1).max(200).optional(),
    message: z.string().trim().min(1).max(1000),
    recommendation: z.string().trim().min(1).max(1000),
    evidence: z.array(z.string().trim().min(1).max(1000)).max(10).default([]),
    relatedIssueIds: z.array(IdentifierSchema).max(20).default([]),
  })
  .superRefine((finding, ctx) => {
    if (finding.source === "AI" && finding.severity === "ERROR") {
      ctx.addIssue({
        code: "custom",
        path: ["severity"],
        message: "AI findings cannot have ERROR severity.",
      });
    }

    if (
      finding.code === "POTENTIAL_DUPLICATE" &&
      finding.relatedIssueIds.length === 0
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["relatedIssueIds"],
        message: "Potential duplicates must reference existing issues.",
      });
    }
  });

export type FindingSource = z.infer<typeof FindingSourceSchema>;

export type FindingSeverity = z.infer<typeof FindingSeveritySchema>;

export type FindingCategory = z.infer<typeof FindingCategorySchema>;

export type FindingCode = z.infer<typeof FindingCodeSchema>;

export type ValidationFinding = z.infer<typeof ValidationFindingSchema>;
