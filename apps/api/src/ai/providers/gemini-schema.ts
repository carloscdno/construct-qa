import { AIObservationCodeSchema } from "@constructqa/shared";

const nullableText = {
  type: ["string", "null"],
};

export const GEMINI_RESPONSE_SCHEMA = {
  type: "object",
  additionalProperties: false,
  properties: {
    extractedDetails: {
      type: "object",
      additionalProperties: false,
      properties: {
        affectedComponent: nullableText,
        observedCondition: nullableText,
        reportedLocation: nullableText,
      },
      required: ["affectedComponent", "observedCondition", "reportedLocation"],
    },
    observations: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        properties: {
          code: {
            type: "string",
            enum: [...AIObservationCodeSchema.options],
          },
          message: {
            type: "string",
          },
          recommendation: {
            type: "string",
          },
          evidence: {
            type: "array",
            items: {
              type: "string",
            },
          },
          relatedIssueIds: {
            type: "array",
            items: {
              type: "string",
            },
          },
        },
        required: [
          "code",
          "message",
          "recommendation",
          "evidence",
          "relatedIssueIds",
        ],
      },
    },
  },
  required: ["extractedDetails", "observations"],
};
