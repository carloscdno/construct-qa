import { z } from "zod";
import { ConstructionProjectSchema } from "./project.js";
import { ProjectLocationSchema } from "./location.js";
import { ProjectDocumentSchema } from "./document.js";

export const ProjectContextSchema = z.strictObject({
  projects: z.array(ConstructionProjectSchema).min(1),
  locations: z.array(ProjectLocationSchema),
  documents: z.array(ProjectDocumentSchema),
});

export type ProjectContext = z.infer<typeof ProjectContextSchema>;
