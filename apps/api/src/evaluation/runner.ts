import { randomUUID } from "node:crypto";

import type { ProjectDataset } from "@constructqa/shared";

import { buildAIContext } from "../ai/context.js";

import { validateAIOutput } from "../ai/validation/output-validator.js";

import { assessIssueHybrid } from "../validation/hybrid-engine.js";

import { validateEvaluationDataset } from "./dataset.js";

import { InstrumentedAIProvider } from "./instrumented-provider.js";

import { aggregateMetrics, evaluateCase } from "./metrics.js";

import { EvaluationDatasetSchema, type EvaluationDataset } from "./schemas.js";

import type {
  EvaluationRunOptions,
  EvaluationRunResult,
  EvaluationScenarioExecution,
  EvaluationStopReason,
  OutputValidationTelemetry,
  ProviderCallTelemetry,
} from "./runner-types.js";

import type { TokenUsage } from "./types.js";

function validatePositiveInteger(name: string, value: number): void {
  if (!Number.isSafeInteger(value) || value <= 0) {
    throw new Error(`${name} must be a positive safe integer.`);
  }
}

function validateOptions(options: EvaluationRunOptions): void {
  validatePositiveInteger("maxCases", options.limits.maxCases);

  validatePositiveInteger("maxProviderCalls", options.limits.maxProviderCalls);

  validatePositiveInteger("maxTotalTokens", options.limits.maxTotalTokens);

  if (options.configuredModel.trim() === "") {
    throw new Error("configuredModel must not be empty.");
  }
}

function hasValidUsage(usage: TokenUsage | undefined): usage is TokenUsage {
  return (
    usage !== undefined &&
    Number.isSafeInteger(usage.inputTokens) &&
    usage.inputTokens >= 0 &&
    Number.isSafeInteger(usage.outputTokens) &&
    usage.outputTokens >= 0
  );
}

function aggregateCallUsage(
  calls: ProviderCallTelemetry[],
): TokenUsage | undefined {
  if (calls.length === 0) {
    return undefined;
  }

  const total: TokenUsage = {
    inputTokens: 0,
    outputTokens: 0,
  };

  for (const call of calls) {
    if (!hasValidUsage(call.usage)) {
      return undefined;
    }

    total.inputTokens += call.usage.inputTokens;
    total.outputTokens += call.usage.outputTokens;
  }

  return total;
}

function inspectOutput(
  testCase: EvaluationDataset["cases"][number],
  projectDataset: ProjectDataset,
  maxCandidates: number,
  calls: ProviderCallTelemetry[],
): OutputValidationTelemetry {
  const completedCall = calls.find((call) => call.status === "COMPLETED");

  if (!completedCall) {
    return {
      status: "NOT_EXECUTED",
      violationCodes: [],
    };
  }

  const contextResult = buildAIContext(
    {
      draft: testCase.draft,
      dataset: projectDataset,
    },
    maxCandidates,
  );

  if (contextResult.status !== "READY") {
    throw new Error("Provider executed without an eligible AI context.");
  }

  const validation = validateAIOutput(
    completedCall.rawOutput,
    contextResult.context,
  );

  if (validation.status === "INVALID") {
    return {
      status: "INVALID",
      violationCodes: [
        ...new Set(validation.violations.map((violation) => violation.code)),
      ],
    };
  }

  return {
    status: "VALID",
    violationCodes: [],
  };
}

export async function runEvaluation(
  dataset: EvaluationDataset,
  projectDataset: ProjectDataset,
  options: EvaluationRunOptions,
): Promise<EvaluationRunResult> {
  validateOptions(options);

  const parsedDataset = EvaluationDatasetSchema.parse(dataset);

  const maxCandidates = options.maxCandidates ?? 10;

  validateEvaluationDataset(parsedDataset, projectDataset, maxCandidates);

  const runId = randomUUID();
  const startedAt = new Date().toISOString();
  const startedMs = performance.now();

  const scenarios: EvaluationScenarioExecution[] = [];
  const actualModels = new Set<string>();

  let providerCalls = 0;
  let measuredProviderCalls = 0;
  let totalTokens = 0;
  let unknownUsage = false;

  let stopReason: EvaluationStopReason = "COMPLETED";

  for (const testCase of parsedDataset.cases) {
    if (options.signal?.aborted) {
      stopReason = "CANCELLED";
      break;
    }

    if (scenarios.length >= options.limits.maxCases) {
      stopReason = "CASE_LIMIT_REACHED";
      break;
    }

    if (unknownUsage) {
      stopReason = "TOKEN_USAGE_UNAVAILABLE";
      break;
    }

    if (providerCalls >= options.limits.maxProviderCalls) {
      stopReason = "PROVIDER_CALL_LIMIT_REACHED";
      break;
    }

    if (totalTokens >= options.limits.maxTotalTokens) {
      stopReason = "TOKEN_LIMIT_REACHED";
      break;
    }

    const instrumented = new InstrumentedAIProvider(options.provider);

    const caseStartedMs = performance.now();

    const assessment = await assessIssueHybrid(
      {
        draft: testCase.draft,
        dataset: projectDataset,
      },
      {
        enableAI: true,
        provider: instrumented,
        maxCandidates,
        signal: options.signal,
      },
    );

    const durationMs = performance.now() - caseStartedMs;

    const calls = instrumented.getCalls();

    providerCalls += calls.length;

    for (const call of calls) {
      if (call.model) {
        actualModels.add(call.model);
      }

      if (!hasValidUsage(call.usage)) {
        unknownUsage = true;
        continue;
      }

      measuredProviderCalls++;

      totalTokens += call.usage.inputTokens + call.usage.outputTokens;
    }

    const usage = aggregateCallUsage(calls);

    const outputValidation = inspectOutput(
      testCase,
      projectDataset,
      maxCandidates,
      calls,
    );

    const evaluation = evaluateCase(testCase, assessment, durationMs, usage);

    scenarios.push({
      testCase,
      assessment,
      evaluation,
      providerCalls: calls,
      outputValidation,
    });

    if (options.signal?.aborted) {
      stopReason = "CANCELLED";
      break;
    }
  }

  return {
    runId,
    startedAt,
    finishedAt: new Date().toISOString(),
    durationMs: performance.now() - startedMs,

    datasetVersion: parsedDataset.version,
    datasetSplit: parsedDataset.split,

    configuredModel: options.configuredModel,
    actualModels: [...actualModels].sort(),
    maxCandidates,

    limits: { ...options.limits },

    stopReason,

    plannedCases: parsedDataset.cases.length,
    executedCases: scenarios.length,
    remainingCases: parsedDataset.cases.length - scenarios.length,

    providerCalls,
    measuredProviderCalls,
    totalTokens,

    scenarios,

    metrics: aggregateMetrics(scenarios.map((scenario) => scenario.evaluation)),
  };
}
