import { readFileSync } from "node:fs";
import type { ProjectDataset } from "@constructqa/shared";
import { buildAIContext } from "../ai/context.js";
import { EvaluationDatasetSchema, type EvaluationDataset } from "./schemas.js";

export function loadEvaluationDataset(
  split: "development" | "holdout",
): EvaluationDataset {
  const file = new URL(`./data/${split}.json`, import.meta.url);

  const raw: unknown = JSON.parse(readFileSync(file, "utf-8"));

  const dataset = EvaluationDatasetSchema.parse(raw);

  const expectedSplit = split === "development" ? "DEVELOPMENT" : "HOLDOUT";

  if (dataset.split !== expectedSplit) {
    throw new Error(`Evaluation dataset split mismatch: ${split}.`);
  }

  return dataset;
}

export function validateEvaluationDataset(
  dataset: EvaluationDataset,
  projectDataset: ProjectDataset,
  maxCandidates = 10,
): void {
  for (const testCase of dataset.cases) {
    const contextResult = buildAIContext(
      {
        draft: testCase.draft,
        dataset: projectDataset,
      },
      maxCandidates,
    );

    const expectsCompletion = testCase.expected.aiStatus === "COMPLETED";

    const isEligible = contextResult.status === "READY";

    if (expectsCompletion !== isEligible) {
      throw new Error(
        `${testCase.id}: AI eligibility does not match the expected status.`,
      );
    }

    if (
      testCase.expected.aiStatus === "SKIPPED" ||
      contextResult.status === "SKIPPED"
    ) {
      continue;
    }

    const { context } = contextResult;

    const sources = [context.title, context.description];

    for (const [field, alternatives] of Object.entries(
      testCase.expected.extractedDetails,
    )) {
      if (alternatives === null) {
        continue;
      }

      for (const alternative of alternatives) {
        const isGrounded = sources.some((source) =>
          source.includes(alternative),
        );

        if (!isGrounded) {
          throw new Error(
            `${testCase.id}: Ungrounded expected extraction in ${field}.`,
          );
        }
      }
    }

    const candidateIds = new Set(
      context.historicalIssues.map((issue) => issue.id),
    );

    for (const issueId of testCase.expected.duplicateIssueIds) {
      if (!candidateIds.has(issueId)) {
        throw new Error(
          `${testCase.id}: Expected historical issue ${issueId} is not available in AI context.`,
        );
      }
    }
  }
}
