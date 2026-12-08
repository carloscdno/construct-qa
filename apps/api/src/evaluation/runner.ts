import { randomUUID } from "node:crypto";

import type { ProjectDataset } from "@constructqa/shared";

import type { AIProvider } from "../ai/types.js";

import { buildAIContext } from "../ai/context.js";

import { validateAIOutput } from "../ai/validation/output-validator.js";

import { assessIssueHybrid } from "../validation/hybrid-engine.js";

import { validateEvaluationDataset } from "./dataset.js";

import {
  ExecutionBudgetController,
  type BudgetDenialReason,
} from "./execution-budget.js";

import { InstrumentedAIProvider } from "./instrumented-provider.js";

import { aggregateMetrics, evaluateCase } from "./metrics.js";

import { createRetryPolicy } from "./retry-policy.js";

import {
  ExecutionBudgetError,
  RetryingAIProvider,
} from "./retrying-provider.js";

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

export const DEFAULT_UNKNOWN_USAGE_RESERVATION = 12288;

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
    usage.outputTokens >= 0 &&
    Number.isSafeInteger(usage.inputTokens + usage.outputTokens)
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

  return hasValidUsage(total) ? total : undefined;
}

function mapBudgetDenial(reason: BudgetDenialReason): EvaluationStopReason {
  if (reason === "ATTEMPT_IN_PROGRESS") {
    throw new Error("Unexpected active attempt during sequential evaluation.");
  }

  return reason;
}

function inspectOutput(
  testCase: EvaluationDataset["cases"][number],
  projectDataset: ProjectDataset,
  maxCandidates: number,
  calls: ProviderCallTelemetry[],
  responseDelivered: boolean,
): OutputValidationTelemetry {
  if (!responseDelivered) {
    return {
      status: "NOT_EXECUTED",
      violationCodes: [],
    };
  }

  const completedCall = [...calls]
    .reverse()
    .find((call) => call.status === "COMPLETED");

  if (!completedCall) {
    throw new Error("Delivered response has no completed provider call.");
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

  const retryPolicy = createRetryPolicy(options.retry?.policy);

  const unknownUsageReservation =
    options.retry?.unknownUsageReservation ?? DEFAULT_UNKNOWN_USAGE_RESERVATION;

  const allowUnknownUsageReservation = retryPolicy.enabled;

  const budget = new ExecutionBudgetController({
    maxProviderCalls: options.limits.maxProviderCalls,
    maxTotalTokens: options.limits.maxTotalTokens,
    unknownUsageReservation,
    allowUnknownUsageReservation,
  });

  const runId = randomUUID();
  const startedAt = new Date().toISOString();
  const startedMs = performance.now();

  const scenarios: EvaluationScenarioExecution[] = [];
  const actualModels = new Set<string>();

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

    const authorization = budget.canStartAttempt();

    if (!authorization.authorized) {
      stopReason = mapBudgetDenial(authorization.reason);

      break;
    }

    const instrumented = new InstrumentedAIProvider(options.provider);

    const retrying = new RetryingAIProvider(instrumented, {
      budget,
      policy: retryPolicy,
    });

    let responseDelivered = false;

    let budgetDenial: BudgetDenialReason | undefined;

    const trackedProvider: AIProvider = {
      async analyze(request) {
        try {
          const result = await retrying.analyze(request);

          responseDelivered = true;

          return result;
        } catch (error: unknown) {
          if (error instanceof ExecutionBudgetError) {
            budgetDenial = error.reason;
          }

          throw error;
        }
      },
    };

    const caseStartedMs = performance.now();

    const assessment = await assessIssueHybrid(
      {
        draft: testCase.draft,
        dataset: projectDataset,
      },
      {
        enableAI: true,
        provider: trackedProvider,
        maxCandidates,
        signal: options.signal,
      },
    );

    const durationMs = performance.now() - caseStartedMs;

    const calls = instrumented.getCalls();

    for (const call of calls) {
      if (call.model) {
        actualModels.add(call.model);
      }
    }

    const usage = aggregateCallUsage(calls);

    const outputValidation = inspectOutput(
      testCase,
      projectDataset,
      maxCandidates,
      calls,
      responseDelivered && !options.signal?.aborted,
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

    if (budgetDenial !== undefined) {
      stopReason = mapBudgetDenial(budgetDenial);

      break;
    }
  }

  const budgetSnapshot = budget.getSnapshot();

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

    providerCalls: budgetSnapshot.providerCalls,
    measuredProviderCalls: budgetSnapshot.measuredCalls,
    totalTokens: budgetSnapshot.measuredTokens,

    budget: budgetSnapshot,

    retryConfiguration: {
      policy: retryPolicy,
      unknownUsageReservation,
      allowUnknownUsageReservation,
    },

    scenarios,

    metrics: aggregateMetrics(scenarios.map((scenario) => scenario.evaluation)),
  };
}
