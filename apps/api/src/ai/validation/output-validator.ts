import { AIResponseSchema } from "@constructqa/shared";
import type { AIAnalysisContext } from "../types.js";
import type { AIOutputValidationResult } from "./types.js";
import { validateGrounding } from "./grounding.js";
import { mapAIObservation } from "./finding-mapper.js";

export function validateAIOutput(
  output: unknown,
  context: AIAnalysisContext,
): AIOutputValidationResult {
  const parsed = AIResponseSchema.safeParse(output);

  if (!parsed.success) {
    return {
      status: "INVALID",
      violations: parsed.error.issues.map((issue) => ({
        code: "INVALID_RESPONSE_SCHEMA",
        path: issue.path.map(String).join(".") || "$",
        message: issue.message,
      })),
    };
  }

  const violations = validateGrounding(parsed.data, context);

  if (violations.length > 0) {
    return {
      status: "INVALID",
      violations,
    };
  }

  return {
    status: "VALID",
    extractedDetails: parsed.data.extractedDetails,
    findings: parsed.data.observations.map(mapAIObservation),
  };
}
