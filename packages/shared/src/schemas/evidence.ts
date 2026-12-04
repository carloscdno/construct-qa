import { z } from "zod";

export const EvidenceTypeSchema = z.enum([
  "PHOTO",
  "VIDEO",
  "DOCUMENT",
  "OTHER",
]);

export const EvidenceMetadataSchema = z.strictObject({
  type: EvidenceTypeSchema,
  fileName: z.string().trim().min(1).max(255),
  description: z.string().trim().max(1000).optional(),
});

export type EvidenceType = z.infer<typeof EvidenceTypeSchema>;

export type EvidenceMetadata = z.infer<typeof EvidenceMetadataSchema>;
