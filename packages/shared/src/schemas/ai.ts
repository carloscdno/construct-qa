import { z } from "zod";
import { IdentifierSchema } from "./common.js";

export const AIObservationCodeSchema = z.enum([
  "AMBIGUOUS_DESCRIPTION",
  "INCONSISTENT_DESCRIPTION",
  "POTENTIAL_DUPLICATE",
]);

export const AIObservationSchema = z
  .strictObject({
    code: AIObservationCodeSchema,
    message: z.string().trim().min(1).max(1000),
    recommendation: z.string().trim().min(1).max(1000),
    evidence: z.array(z.string().trim().min(1).max(1000)).min(1).max(10),
    relatedIssueIds: z.array(IdentifierSchema).max(20),
  })
  .superRefine((observation, ctx) => {
    const isDuplicate = observation.code === "POTENTIAL_DUPLICATE";

    if (isDuplicate && observation.relatedIssueIds.length === 0) {
      ctx.addIssue({
        code: "custom",
        path: ["relatedIssueIds"],
        message: "Duplicate observations must reference existing issues.",
      });
    }

    if (!isDuplicate && observation.relatedIssueIds.length > 0) {
      ctx.addIssue({
        code: "custom",
        path: ["relatedIssueIds"],
        message: "Only duplicate observations may reference related issues.",
      });
    }

    const uniqueIds = new Set(observation.relatedIssueIds);

    if (uniqueIds.size !== observation.relatedIssueIds.length) {
      ctx.addIssue({
        code: "custom",
        path: ["relatedIssueIds"],
        message: "Related issue IDs must be unique.",
      });
    }
  });

const ExtractedTextSchema = z.string().trim().min(1).max(500).nullable();

export const AIExtractedDetailsSchema = z.strictObject({
  affectedComponent: ExtractedTextSchema,
  observedCondition: ExtractedTextSchema,
  reportedLocation: ExtractedTextSchema,
});

export const AIResponseSchema = z.strictObject({
  extractedDetails: AIExtractedDetailsSchema,
  observations: z.array(AIObservationSchema).max(10),
});

export type AIObservationCode = z.infer<typeof AIObservationCodeSchema>;

export type AIObservation = z.infer<typeof AIObservationSchema>;

export type AIExtractedDetails = z.infer<typeof AIExtractedDetailsSchema>;

export type AIResponse = z.infer<typeof AIResponseSchema>;
