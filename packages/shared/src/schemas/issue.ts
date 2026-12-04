import { z } from "zod";
import { DisciplineSchema, IdentifierSchema } from "./common.js";
import { DocumentReferenceSchema } from "./document.js";
import { EvidenceMetadataSchema } from "./evidence.js";

export const IssueStatusSchema = z.enum([
  "OPEN",
  "IN_PROGRESS",
  "RESOLVED",
  "CLOSED",
]);

const IssueOptionalFields = {
  locationDetails: z.string().trim().max(1000).optional(),
  documentReference: DocumentReferenceSchema.optional(),
  evidence: z.array(EvidenceMetadataSchema).max(20).default([]),
};

export const IssueDraftSchema = z.strictObject({
  projectId: z.string().trim().max(100).optional(),
  title: z.string().trim().max(200).optional(),
  description: z.string().trim().max(5000).optional(),
  discipline: DisciplineSchema.optional(),
  locationId: z.string().trim().max(100).optional(),
  ...IssueOptionalFields,
});

export const ConstructionIssueSchema = z.strictObject({
  id: IdentifierSchema,
  projectId: IdentifierSchema,
  title: z.string().trim().min(1).max(200),
  description: z.string().trim().min(1).max(5000),
  discipline: DisciplineSchema,
  locationId: IdentifierSchema,
  status: IssueStatusSchema,
  createdAt: z.iso.datetime({ offset: true }),
  ...IssueOptionalFields,
});

export type IssueStatus = z.infer<typeof IssueStatusSchema>;

export type IssueDraft = z.infer<typeof IssueDraftSchema>;

export type ConstructionIssue = z.infer<typeof ConstructionIssueSchema>;
