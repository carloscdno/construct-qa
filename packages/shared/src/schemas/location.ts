import { z } from "zod";
import { IdentifierSchema } from "./common.js";

export const ProjectLocationSchema = z.strictObject({
  id: IdentifierSchema,
  projectId: IdentifierSchema,
  building: z.string().trim().min(1).max(100),
  level: z.string().trim().min(1).max(100),
  zone: z.string().trim().min(1).max(100).optional(),
});

export type ProjectLocation = z.infer<typeof ProjectLocationSchema>;
