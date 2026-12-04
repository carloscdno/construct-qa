import { z } from "zod";
import { IdentifierSchema } from "./common.js";

export const ConstructionProjectSchema = z.strictObject({
  id: IdentifierSchema,
  name: z.string().trim().min(1).max(200),
  description: z.string().trim().max(2000).optional(),
});

export type ConstructionProject = z.infer<typeof ConstructionProjectSchema>;
