import { z } from "zod";
import { DisciplineSchema, IdentifierSchema } from "./common.js";

export const ProjectDocumentSchema = z.strictObject({
  id: IdentifierSchema,
  projectId: IdentifierSchema,
  documentNumber: z.string().trim().min(1).max(100),
  title: z.string().trim().min(1).max(200),
  discipline: DisciplineSchema,
  currentRevision: z.string().trim().min(1).max(50),
});

export const DocumentReferenceSchema = z.strictObject({
  documentNumber: z.string().trim().max(100).optional(),
  revision: z.string().trim().max(50).optional(),
});

export type ProjectDocument = z.infer<typeof ProjectDocumentSchema>;

export type DocumentReference = z.infer<typeof DocumentReferenceSchema>;
