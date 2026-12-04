import { z } from "zod";
import { ConstructionProjectSchema } from "./project.js";
import { ProjectLocationSchema } from "./location.js";
import { ProjectDocumentSchema } from "./document.js";
import { ConstructionIssueSchema } from "./issue.js";

export const ProjectDatasetSchema = z.strictObject({
  projects: z.array(ConstructionProjectSchema).min(1),
  locations: z.array(ProjectLocationSchema),
  documents: z.array(ProjectDocumentSchema),
  issues: z.array(ConstructionIssueSchema),
});

export type ProjectDataset = z.infer<typeof ProjectDatasetSchema>;
