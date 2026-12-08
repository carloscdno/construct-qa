import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { loadDataset } from "../src/data/dataset.js";

import {
  loadEvaluationDataset,
  validateEvaluationDataset,
} from "../src/evaluation/dataset.js";

import { loadGeminiConfig } from "../src/ai/config.js";

import { createAIProvider } from "../src/ai/provider-factory.js";

import { GEMINI_TEMPERATURE } from "../src/ai/providers/gemini.js";

import { ISSUE_ANALYSIS_PROMPT_VERSION } from "../src/ai/prompts/issue-analysis.js";

import {
  parseEvaluationArgs,
  validateExecutionPermission,
  EVALUATION_HELP,
} from "../src/evaluation/cli.js";

import { runEvaluation } from "../src/evaluation/runner.js";

import { calculateHash, generateReport } from "../src/evaluation/report.js";

import { writeReport } from "../src/evaluation/report-writer.js";

import type { EvaluationReproducibility } from "../src/evaluation/report-types.js";

const repositoryRoot = fileURLToPath(new URL("../../../", import.meta.url));

function getGitMetadata(): Pick<
  EvaluationReproducibility,
  "gitCommit" | "gitDirty"
> {
  try {
    const gitCommit = execFileSync("git", ["rev-parse", "HEAD"], {
      cwd: repositoryRoot,
      encoding: "utf-8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();

    const status = execFileSync("git", ["status", "--porcelain"], {
      cwd: repositoryRoot,
      encoding: "utf-8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();

    return {
      gitCommit,
      gitDirty: status.length > 0,
    };
  } catch {
    return {};
  }
}

function calculatePromptHash(): string {
  const promptSource = readFileSync(
    new URL("../src/ai/prompts/issue-analysis.ts", import.meta.url),
    "utf-8",
  );

  const builderSource = readFileSync(
    new URL("../src/ai/prompt-builder.ts", import.meta.url),
    "utf-8",
  );

  return calculateHash({
    promptSource,
    builderSource,
  });
}

async function main(): Promise<void> {
  const options = parseEvaluationArgs(process.argv.slice(2));

  if (options.help) {
    console.log(EVALUATION_HELP);
    return;
  }

  const projectDataset = loadDataset();

  const evaluationDataset = loadEvaluationDataset(options.split);

  validateEvaluationDataset(
    evaluationDataset,
    projectDataset,
    options.maxCandidates,
  );

  const outputDirectory = resolve(repositoryRoot, options.outputDirectory);

  console.log("\nConstructQA AI Evaluation");
  console.log("-------------------------");
  console.log(`Dataset: ${options.split}`);
  console.log(`Version: ${evaluationDataset.version}`);
  console.log(`Available cases: ${evaluationDataset.cases.length}`);
  console.log(`Maximum cases: ${options.limits.maxCases}`);
  console.log(`Maximum calls: ${options.limits.maxProviderCalls}`);
  console.log(`Token budget: ${options.limits.maxTotalTokens}`);
  console.log(`Historical candidates: ${options.maxCandidates}`);
  console.log(`Output: ${outputDirectory}`);

  console.log("\nRetry configuration");
  console.log("-------------------");

  console.log(`Retries enabled: ${options.retry.policy.enabled}`);

  console.log(`Maximum attempts per case: ${options.retry.policy.maxAttempts}`);

  console.log(`Initial backoff: ${options.retry.policy.initialDelayMs} ms`);

  console.log(`Backoff multiplier: ${options.retry.policy.multiplier}`);

  console.log(`Maximum backoff: ${options.retry.policy.maxDelayMs} ms`);

  console.log(`Jitter ratio: ${options.retry.policy.jitterRatio}`);

  console.log(
    `Unknown usage reservation: ${options.retry.unknownUsageReservation} tokens`,
  );

  console.log(
    `Unknown usage reservation enabled: ${options.retry.policy.enabled}`,
  );

  if (options.retry.policy.enabled) {
    console.log("Retry eligibility: HTTP 503 SERVICE_UNAVAILABLE only.");

    console.log("Every attempt consumes the global provider call budget.");

    console.log("Token reservations are estimates, not measured consumption.");

    if (options.limits.maxTotalTokens < options.retry.unknownUsageReservation) {
      console.warn(
        "WARNING: The token budget is smaller than the required reservation. No provider attempt can be authorized.",
      );
    }

    if (
      options.limits.maxProviderCalls <=
      Math.min(options.limits.maxCases, evaluationDataset.cases.length)
    ) {
      console.warn(
        "WARNING: Retries may reduce the number of scenarios that can be executed within the provider call budget.",
      );
    }
  }

  if (!options.live) {
    console.log("\nDRY RUN — No AI requests were made.");
    console.log("Add --live to authorize execution.");
    return;
  }

  validateExecutionPermission(options);

  if (process.env.AI_PROVIDER?.trim() !== "gemini") {
    throw new Error("Live evaluation requires AI_PROVIDER=gemini.");
  }

  const config = loadGeminiConfig();

  const reproducibility: EvaluationReproducibility = {
    provider: "gemini",
    configuredModel: config.model,
    promptVersion: ISSUE_ANALYSIS_PROMPT_VERSION,
    promptHash: calculatePromptHash(),
    evaluationDatasetHash: calculateHash(evaluationDataset),
    projectDatasetHash: calculateHash(projectDataset),
    nodeVersion: process.version,
    configuration: {
      timeoutMs: config.timeoutMs,
      maxOutputTokens: config.maxOutputTokens,
      temperature: GEMINI_TEMPERATURE,
    },
    ...getGitMetadata(),
  };

  const provider = createAIProvider();

  if (!provider) {
    throw new Error("AI provider is not configured.");
  }

  const controller = new AbortController();

  function cancel(): void {
    if (!controller.signal.aborted) {
      console.log("\nCancellation requested. Preserving results...");

      controller.abort();
    }
  }

  process.on("SIGINT", cancel);
  process.on("SIGTERM", cancel);

  try {
    console.log(`Model: ${config.model}`);
    console.log("\nStarting live evaluation...");

    const run = await runEvaluation(evaluationDataset, projectDataset, {
      provider,
      configuredModel: config.model,
      limits: options.limits,
      maxCandidates: options.maxCandidates,
      signal: controller.signal,
      retry: options.retry,
    });

    const report = generateReport(run, reproducibility);

    const paths = await writeReport(report, outputDirectory);

    console.log("\nEvaluation finished.");
    console.log(`Stop reason: ${run.stopReason}`);
    console.log(`Executed: ${run.executedCases}/${run.plannedCases}`);
    console.log(`Passed: ${run.metrics.passedCases}`);
    console.log(`Failed: ${run.metrics.failedCases}`);
    console.log(`Measured tokens: ${run.totalTokens}`);
    console.log(`Provider attempts: ${run.providerCalls}`);

    if (run.budget) {
      console.log(`Measured attempts: ${run.budget.measuredCalls}`);

      console.log(`Unmeasured attempts: ${run.budget.unmeasuredCalls}`);

      console.log(`Reserved attempts: ${run.budget.reservedCalls}`);

      console.log(`Reserved tokens: ${run.budget.reservedTokens}`);

      console.log(`Accounted tokens: ${run.budget.accountedTokens}`);

      console.log(`Remaining token budget: ${run.budget.remainingTokens}`);

      console.log(
        `Remaining provider calls: ${run.budget.remainingProviderCalls}`,
      );

      console.log(`Unresolved usage: ${run.budget.unresolvedUsage}`);

      console.log(`Budget exceeded: ${run.budget.budgetExceeded}`);
    }

    console.log("\nReports:");
    console.log(paths.jsonPath);
    console.log(paths.markdownPath);

    if (run.stopReason === "CANCELLED") {
      process.exitCode = 130;
    } else if (run.stopReason !== "COMPLETED" || run.remainingCases > 0) {
      process.exitCode = 2;
    }
  } finally {
    process.off("SIGINT", cancel);
    process.off("SIGTERM", cancel);
  }
}

void main().catch((error: unknown) => {
  console.error("Evaluation command failed.");

  if (error instanceof Error) {
    console.error(error.message);
  }

  process.exitCode = 1;
});
