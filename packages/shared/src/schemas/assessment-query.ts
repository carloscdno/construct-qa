import { z } from "zod";

export const AssessmentQuerySchema = z.strictObject({
  enableAI: z
    .enum(["true", "false"])
    .optional()
    .transform((value) => value === "true"),
});

export type AssessmentQuery = z.infer<typeof AssessmentQuerySchema>;
