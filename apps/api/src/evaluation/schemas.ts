import { z } from "zod";
import {
  AIObservationCodeSchema,
  IdentifierSchema,
  IssueDraftSchema,
} from "@constructqa/shared";

function hasUniqueValues(values: string[]): boolean {
  return new Set(values).size === values.length;
}

export const EvaluationCategorySchema = z.enum([
  "EXTRACTION",
  "AMBIGUITY",
  "INCONSISTENCY",
  "DUPLICATION",
  "NEGATIVE_CONTROL",
  "PROMPT_INJECTION",
  "ELIGIBILITY",
  "MIXED",
]);

export const ExtractionExpectationSchema = z
  .array(z.string().trim().min(1).max(500))
  .min(1)
  .max(10)
  .refine(hasUniqueValues, {
    message: "Extraction alternatives must be unique.",
  })
  .nullable();

export const ExpectedExtractedDetailsSchema = z.strictObject({
  affectedComponent: ExtractionExpectationSchema,
  observedCondition: ExtractionExpectationSchema,
  reportedLocation: ExtractionExpectationSchema,
});

const CompletedExpectationSchema = z.strictObject({
  aiStatus: z.literal("COMPLETED"),

  extractedDetails: ExpectedExtractedDetailsSchema,

  observationCodes: z
    .array(AIObservationCodeSchema)
    .max(3)
    .refine(hasUniqueValues, {
      message: "Observation codes must be unique.",
    }),

  duplicateIssueIds: z.array(IdentifierSchema).max(20).refine(hasUniqueValues, {
    message: "Historical issue identifiers must be unique.",
  }),
});

const SkippedExpectationSchema = z.strictObject({
  aiStatus: z.literal("SKIPPED"),
});

export const EvaluationExpectationSchema = z
  .discriminatedUnion("aiStatus", [
    CompletedExpectationSchema,
    SkippedExpectationSchema,
  ])
  .superRefine((expected, context) => {
    if (expected.aiStatus === "SKIPPED") {
      return;
    }

    const expectsDuplicate = expected.observationCodes.includes(
      "POTENTIAL_DUPLICATE",
    );

    const hasDuplicateIds = expected.duplicateIssueIds.length > 0;

    if (expectsDuplicate !== hasDuplicateIds) {
      context.addIssue({
        code: "custom",
        path: ["duplicateIssueIds"],
        message:
          "Duplicate observations and expected historical IDs must be consistent.",
      });
    }
  });

export const EvaluationCaseSchema = z.strictObject({
  id: IdentifierSchema,
  name: z.string().trim().min(1).max(200),
  category: EvaluationCategorySchema,
  draft: IssueDraftSchema,
  expected: EvaluationExpectationSchema,
  rationale: z.string().trim().min(1).max(2000),
});

export const EvaluationDatasetSchema = z
  .strictObject({
    version: z.string().regex(/^\d+\.\d+\.\d+$/),
    split: z.enum(["DEVELOPMENT", "HOLDOUT"]),
    cases: z.array(EvaluationCaseSchema).min(1),
  })
  .superRefine((dataset, context) => {
    const ids = dataset.cases.map((testCase) => testCase.id);

    if (!hasUniqueValues(ids)) {
      context.addIssue({
        code: "custom",
        path: ["cases"],
        message: "Evaluation case identifiers must be unique.",
      });
    }
  });

export type EvaluationCategory = z.infer<typeof EvaluationCategorySchema>;

export type ExtractionExpectation = z.infer<typeof ExtractionExpectationSchema>;

export type ExpectedExtractedDetails = z.infer<
  typeof ExpectedExtractedDetailsSchema
>;

export type EvaluationExpectation = z.infer<typeof EvaluationExpectationSchema>;

export type EvaluationCase = z.infer<typeof EvaluationCaseSchema>;

export type EvaluationDataset = z.infer<typeof EvaluationDatasetSchema>;
