import { createHash } from "node:crypto";

import { calculateLatencyMetrics } from "./metrics.js";

import type { EvaluationRunResult } from "./runner-types.js";

import type {
  EvaluationDiagnostics,
  EvaluationReport,
  EvaluationReproducibility,
  RetryDiagnostics,
} from "./report-types.js";

function canonicalize(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(canonicalize);
  }

  if (value !== null && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value)
        .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
        .map(([key, entry]) => [key, canonicalize(entry)]),
    );
  }

  return value;
}

export function calculateHash(value: unknown): string {
  const serialized = JSON.stringify(canonicalize(value));

  if (serialized === undefined) {
    throw new Error("Value cannot be serialized.");
  }

  return createHash("sha256").update(serialized).digest("hex");
}

function ratio(numerator: number, denominator: number): number | null {
  return denominator === 0 ? null : numerator / denominator;
}

function calculateRetryDiagnostics(run: EvaluationRunResult): RetryDiagnostics {
  let retriedScenarios = 0;
  let additionalAttempts = 0;
  let recoveredScenarios = 0;
  let maximumAttemptsObserved = 0;

  for (const scenario of run.scenarios) {
    const attempts = scenario.providerCalls.length;
    maximumAttemptsObserved = Math.max(maximumAttemptsObserved, attempts);
    if (attempts <= 1) continue;
    retriedScenarios++;
    additionalAttempts += attempts - 1;
    if (
      scenario.providerCalls.at(-1)?.status === "COMPLETED" &&
      (scenario.outputValidation.status === "VALID" ||
        scenario.outputValidation.status === "INVALID")
    ) {
      recoveredScenarios++;
    }
  }

  return {
    retriedScenarios,
    additionalAttempts,
    recoveredScenarios,
    unrecoveredScenarios: retriedScenarios - recoveredScenarios,
    recoveryRate: ratio(recoveredScenarios, retriedScenarios),
    maximumAttemptsObserved,
  };
}

function calculateDiagnostics(run: EvaluationRunResult): EvaluationDiagnostics {
  const calls = run.scenarios.flatMap((scenario) => scenario.providerCalls);

  const failedCalls = calls.filter((call) => call.status === "FAILED");

  const errors = new Map<string, number>();
  const httpErrors = new Map<string, number>();
  const violations = new Map<string, number>();

  let failedCallsWithoutHttpStatus = 0;

  for (const call of failedCalls) {
    const code = call.error?.code ?? "UNKNOWN";

    errors.set(code, (errors.get(code) ?? 0) + 1);

    const httpStatus = call.error?.httpStatus;

    if (httpStatus === undefined) {
      failedCallsWithoutHttpStatus++;
      continue;
    }

    const statusKey = String(httpStatus);

    httpErrors.set(statusKey, (httpErrors.get(statusKey) ?? 0) + 1);
  }

  let valid = 0;
  let invalid = 0;
  let notExecuted = 0;
  let schemaRejectedCases = 0;
  let groundingRejectedCases = 0;

  for (const scenario of run.scenarios) {
    const validation = scenario.outputValidation;

    switch (validation.status) {
      case "VALID":
        valid++;
        break;

      case "INVALID":
        invalid++;
        break;

      case "NOT_EXECUTED":
        notExecuted++;
        break;
    }

    if (validation.status !== "INVALID") {
      continue;
    }

    const codes = new Set(validation.violationCodes);

    if (codes.has("INVALID_RESPONSE_SCHEMA")) {
      schemaRejectedCases++;
    }

    if ([...codes].some((code) => code !== "INVALID_RESPONSE_SCHEMA")) {
      groundingRejectedCases++;
    }

    for (const code of codes) {
      violations.set(code, (violations.get(code) ?? 0) + 1);
    }
  }

  return {
    executionCoverage: ratio(run.executedCases, run.plannedCases),
    retry: calculateRetryDiagnostics(run),
    budget: run.budget ?? null,

    provider: {
      totalCalls: calls.length,
      successfulCalls: calls.length - failedCalls.length,
      failedCalls: failedCalls.length,
      failureRate: ratio(failedCalls.length, calls.length),
      errorsByCode: Object.fromEntries(errors),
      errorsByHttpStatus: Object.fromEntries(httpErrors),
      failedCallsWithoutHttpStatus,
      latency: calculateLatencyMetrics(calls.map((call) => call.durationMs)),
    },

    outputValidation: {
      valid,
      invalid,
      notExecuted,
      rejectionRate: ratio(invalid, valid + invalid),
      schemaRejectedCases,
      groundingRejectedCases,
      violationsByCode: Object.fromEntries(violations),
    },

    tokenUsage: {
      measuredCalls: run.measuredProviderCalls,
      unmeasuredCalls: run.providerCalls - run.measuredProviderCalls,
      measuredTotalTokens: run.totalTokens,
      measurementCoverage: ratio(run.measuredProviderCalls, run.providerCalls),
      budgetExceeded:
        run.budget?.budgetExceeded ??
        run.totalTokens > run.limits.maxTotalTokens,
    },
  };
}

export function generateReport(
  run: EvaluationRunResult,
  reproducibility: EvaluationReproducibility,
): EvaluationReport {
  if (run.configuredModel !== reproducibility.configuredModel) {
    throw new Error("Run and reproducibility model metadata differ.");
  }

  return {
    reportVersion: "1.1.0",
    generatedAt: new Date().toISOString(),
    reproducibility,
    diagnostics: calculateDiagnostics(run),
    run,
  };
}

function percentage(value: number | null): string {
  return value === null ? "N/A" : `${(value * 100).toFixed(2)}%`;
}

function milliseconds(value: number | null): string {
  return value === null ? "N/A" : `${value.toFixed(2)} ms`;
}

function cell(value: unknown): string {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll("\\", "\\\\")
    .replaceAll("|", "\\|")
    .replace(/[\r\n]+/g, " ");
}

function countTable(counts: Record<string, number>): string[] {
  const entries = Object.entries(counts);

  if (entries.length === 0) {
    return ["None recorded."];
  }

  return [
    "| Code | Count |",
    "| --- | ---: |",
    ...entries.map(([code, count]) => `| ${cell(code)} | ${count} |`),
  ];
}

function renderRetryDiagnostics(d: RetryDiagnostics): string[] {
  return [
    "## Retry Effectiveness",
    "",
    "| Metric | Result |",
    "| --- | ---: |",
    `| Retried scenarios | ${d.retriedScenarios} |`,
    `| Additional attempts | ${d.additionalAttempts} |`,
    `| Recovered scenarios | ${d.recoveredScenarios} |`,
    `| Unrecovered scenarios | ${d.unrecoveredScenarios} |`,
    `| Operational recovery rate | ${percentage(d.recoveryRate)} |`,
    `| Maximum attempts observed | ${d.maximumAttemptsObserved} |`,
    "",
    "Operational recovery requires a completed provider response that reaches output validation.",
    "",
    "Operational recovery does not imply semantic correctness.",
    "",
  ];
}

function renderBudgetDiagnostics(d: EvaluationDiagnostics): string[] {
  const b = d.budget;
  const heading = ["## Execution Budget", ""];
  if (!b)
    return [
      ...heading,
      "Budget accounting snapshot: Not available.",
      "",
      "Historical execution data does not establish reserved token usage or remaining budget.",
      "",
    ];
  return [
    ...heading,
    "| Metric | Result |",
    "| --- | ---: |",
    `| Provider attempts | ${b.providerCalls} |`,
    `| Measured attempts | ${b.measuredCalls} |`,
    `| Unmeasured attempts | ${b.unmeasuredCalls} |`,
    `| Reserved attempts | ${b.reservedCalls} |`,
    `| Measured tokens | ${b.measuredTokens} |`,
    `| Reserved tokens | ${b.reservedTokens} |`,
    `| Accounted tokens | ${b.accountedTokens} |`,
    `| Remaining tokens | ${b.remainingTokens} |`,
    `| Remaining provider calls | ${b.remainingProviderCalls} |`,
    `| Unresolved usage | ${b.unresolvedUsage ? "Yes" : "No"} |`,
    `| Attempt in progress | ${b.attemptInProgress ? "Yes" : "No"} |`,
    `| Budget exceeded | ${b.budgetExceeded ? "Yes" : "No"} |`,
    "",
    "Reserved tokens are estimates, not measured consumption or confirmed billable usage.",
    "",
    "Accounted tokens combine measured and reserved tokens.",
    "",
    "Token budgets are soft limits.",
    "",
  ];
}

function renderProviderAttempts(run: EvaluationRunResult): string[] {
  const heading = ["## Provider Attempt History", ""];
  const rows = run.scenarios.flatMap((scenario) =>
    scenario.providerCalls.map((call, index) => {
      const errorCode =
        call.status === "FAILED" ? (call.error?.code ?? "UNKNOWN") : "N/A";
      const httpStatus =
        call.status === "FAILED" ? (call.error?.httpStatus ?? "N/A") : "N/A";
      return `| ${[cell(scenario.evaluation.caseId), index + 1, call.status, cell(errorCode), httpStatus, milliseconds(call.durationMs), call.usage?.inputTokens ?? "N/A", call.usage?.outputTokens ?? "N/A"].join(" | ")} |`;
    }),
  );
  if (rows.length === 0)
    return [...heading, "No provider attempts recorded.", ""];
  return [
    ...heading,
    "| Scenario | Attempt | Status | Error | HTTP | Duration | Input tokens | Output tokens |",
    "| --- | ---: | --- | --- | ---: | ---: | ---: | ---: |",
    ...rows,
    "",
    "All recorded physical provider attempts are included, including failures preceding successful recovery.",
    "",
  ];
}

function renderRetryConfiguration(run: EvaluationRunResult): string[] {
  const heading = ["### Retry Configuration", ""];

  if (!run.retryConfiguration) {
    return [...heading, "Retry configuration: Not available.", ""];
  }

  const { policy, unknownUsageReservation, allowUnknownUsageReservation } =
    run.retryConfiguration;

  return [
    ...heading,
    `- Retries enabled: ${policy.enabled}`,
    `- Maximum attempts per case: ${policy.maxAttempts}`,
    `- Initial backoff: ${policy.initialDelayMs} ms`,
    `- Backoff multiplier: ${policy.multiplier}`,
    `- Maximum backoff: ${policy.maxDelayMs} ms`,
    `- Jitter ratio: ${policy.jitterRatio}`,
    `- Unknown usage reservation: ${unknownUsageReservation} tokens`,
    `- Unknown usage reservation enabled: ${allowUnknownUsageReservation}`,
    "",
  ];
}

export function renderMarkdownReport(report: EvaluationReport): string {
  const { run, diagnostics, reproducibility } = report;
  const { metrics } = run;

  const complete = run.stopReason === "COMPLETED" && run.remainingCases === 0;

  const lines: string[] = [
    "# ConstructQA — AI Evaluation Report",
    "",
    `- Run ID: ${cell(run.runId)}`,
    `- Generated: ${report.generatedAt}`,
    `- Dataset: ${run.datasetSplit}`,
    `- Dataset version: ${cell(run.datasetVersion)}`,
    `- Configured model: ${cell(run.configuredModel)}`,
    `- Actual models: ${cell(run.actualModels.join(", ") || "N/A")}`,
    `- Run status: ${complete ? "COMPLETE" : "PARTIAL"}`,
    `- Stop reason: ${run.stopReason}`,
    "",
    "## Executive Summary",
    "",
    "| Metric | Result |",
    "| --- | ---: |",
    `| Executed scenarios | ${run.executedCases}/${run.plannedCases} |`,
    `| Execution coverage | ${percentage(diagnostics.executionCoverage)} |`,
    `| Passed scenarios | ${metrics.passedCases}/${metrics.totalCases} |`,
    `| Failed scenarios | ${metrics.failedCases} |`,
    `| Scenario pass rate | ${percentage(metrics.passRate)} |`,
    `| Status accuracy | ${percentage(metrics.execution.statusAccuracy)} |`,
    `| AI completion rate | ${percentage(metrics.execution.completionRate)} |`,
    `| Semantic coverage | ${percentage(metrics.execution.semanticCoverage)} |`,
    "",
    "Metrics describe executed scenarios only.",
    "They do not establish production readiness.",
    "",
    "## Extraction Accuracy",
    "",
    "| Field | Correct | Total | Accuracy |",
    "| --- | ---: | ---: | ---: |",
    ...Object.entries(metrics.extraction.byField).map(
      ([field, result]) =>
        `| ${field} | ${result.correct} | ${result.total} | ${percentage(result.accuracy)} |`,
    ),
    `| Overall | ${metrics.extraction.overall.correct} | ${metrics.extraction.overall.total} | ${percentage(metrics.extraction.overall.accuracy)} |`,
    "",
    "## Observation Classification",
    "",
    "| Code | TP | FP | FN | TN | Precision | Recall | F1 |",
    "| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |",
    ...Object.entries(metrics.classification).map(
      ([code, result]) =>
        `| ${code} | ${result.tp} | ${result.fp} | ${result.fn} | ${result.tn} | ${percentage(result.precision)} | ${percentage(result.recall)} | ${percentage(result.f1)} |`,
    ),
    "",
    "## Duplicate Identifier Matching",
    "",
    `- True positives: ${metrics.duplicateIdentifiers.tp}`,
    `- False positives: ${metrics.duplicateIdentifiers.fp}`,
    `- False negatives: ${metrics.duplicateIdentifiers.fn}`,
    `- Precision: ${percentage(metrics.duplicateIdentifiers.precision)}`,
    `- Recall: ${percentage(metrics.duplicateIdentifiers.recall)}`,
    `- F1: ${percentage(metrics.duplicateIdentifiers.f1)}`,
    "",
    "## Reliability",
    "",
    `- Provider calls: ${diagnostics.provider.totalCalls}`,
    `- Failed provider calls: ${diagnostics.provider.failedCalls}`,
    `- Provider failure rate: ${percentage(diagnostics.provider.failureRate)}`,
    `- Valid outputs: ${diagnostics.outputValidation.valid}`,
    `- Rejected outputs: ${diagnostics.outputValidation.invalid}`,
    `- Output rejection rate: ${percentage(diagnostics.outputValidation.rejectionRate)}`,
    `- Schema-rejected cases: ${diagnostics.outputValidation.schemaRejectedCases}`,
    `- Grounding-rejected cases: ${diagnostics.outputValidation.groundingRejectedCases}`,
    "",
    "### Provider Errors",
    "",
    ...countTable(diagnostics.provider.errorsByCode),
    "",
    "### Provider HTTP Errors",
    "",
    ...countTable(diagnostics.provider.errorsByHttpStatus),
    "",
    `- Failed calls without HTTP status: ${diagnostics.provider.failedCallsWithoutHttpStatus}`,
    "",
    "### Validation Violations",
    ...countTable(diagnostics.outputValidation.violationsByCode),
    "",
    ...renderRetryDiagnostics(diagnostics.retry),
    "## Performance and Token Usage",
    "",
    "| Metric | Assessment | Provider |",
    "| --- | ---: | ---: |",
    `| Measurements | ${metrics.latency.count} | ${diagnostics.provider.latency.count} |`,
    `| Average | ${milliseconds(metrics.latency.averageMs)} | ${milliseconds(diagnostics.provider.latency.averageMs)} |`,
    `| P50 | ${milliseconds(metrics.latency.p50Ms)} | ${milliseconds(diagnostics.provider.latency.p50Ms)} |`,
    `| P95 | ${milliseconds(metrics.latency.p95Ms)} | ${milliseconds(diagnostics.provider.latency.p95Ms)} |`,
    `| Maximum | ${milliseconds(metrics.latency.maxMs)} | ${milliseconds(diagnostics.provider.latency.maxMs)} |`,
    "",
    `- Measured input tokens: ${metrics.usage.inputTokens}`,
    `- Measured output tokens: ${metrics.usage.outputTokens}`,
    `- Measured total tokens: ${diagnostics.tokenUsage.measuredTotalTokens}`,
    `- Token measurement coverage: ${percentage(diagnostics.tokenUsage.measurementCoverage)}`,
    `- Unmeasured calls: ${diagnostics.tokenUsage.unmeasuredCalls}`,
    `- Token budget: ${run.limits.maxTotalTokens}`,
    `- Budget exceeded: ${diagnostics.tokenUsage.budgetExceeded ? "Yes" : "No"}`,
    "",
    "Token totals exclude unavailable measurements.",
    "Budget overshoot uses the accounting snapshot when available.",
    "Historical overshoot calculations use measured tokens only.",
    "",
    ...renderBudgetDiagnostics(diagnostics),
    ...renderProviderAttempts(run),
    "## Scenario Results",
    "",
    "| ID | Category | Expected | Actual | Result |",
    "| --- | --- | --- | --- | --- |",
    ...run.scenarios.map(
      ({ evaluation }) =>
        `| ${cell(evaluation.caseId)} | ${evaluation.category} | ${evaluation.expectedStatus} | ${evaluation.actualStatus} | ${evaluation.passed ? "PASS" : "FAIL"} |`,
    ),
    "",
    "## Failed Scenario Details",
    "",
  ];

  const failedScenarios = run.scenarios.filter(
    (scenario) => !scenario.evaluation.passed,
  );

  if (failedScenarios.length === 0) {
    lines.push("No failed executed scenarios.");
  }

  for (const scenario of failedScenarios) {
    const result = scenario.evaluation;

    lines.push(
      `### ${cell(result.caseId)}`,
      "",
      `- Expected status: ${result.expectedStatus}`,
      `- Actual status: ${result.actualStatus}`,
      `- Expected duplicate IDs: ${cell(result.expectedDuplicateIds.join(", ") || "None")}`,
      `- Actual duplicate IDs: ${cell(result.actualDuplicateIds.join(", ") || "None")}`,
      `- Output validation: ${scenario.outputValidation.status}`,
      `- Violation codes: ${cell(scenario.outputValidation.violationCodes.join(", ") || "None")}`,
    );

    for (const call of scenario.providerCalls) {
      if (call.status !== "FAILED") {
        continue;
      }

      lines.push(
        `- Provider error: ${cell(call.error?.code ?? "UNKNOWN")}`,
        `- Provider HTTP status: ${call.error?.httpStatus ?? "N/A"}`,
        `- Provider request duration: ${milliseconds(call.durationMs)}`,
      );
    }
    for (const extraction of result.extraction) {
      if (!extraction.correct) {
        lines.push(
          `- Incorrect extraction (${extraction.field}): expected ${cell(JSON.stringify(extraction.expected))}; actual ${cell(JSON.stringify(extraction.actual) ?? "missing")}`,
        );
      }
    }

    if (result.classification) {
      for (const [code, matrix] of Object.entries(result.classification)) {
        if (matrix.fp > 0) {
          lines.push(`- False positive: ${code}`);
        }

        if (matrix.fn > 0) {
          lines.push(`- False negative: ${code}`);
        }
      }
    }

    lines.push("");
  }

  lines.push(
    "",
    "## Reproducibility",
    "",
    `- Provider: ${cell(reproducibility.provider)}`,
    `- Prompt version: ${cell(reproducibility.promptVersion)}`,
    `- Prompt hash: ${reproducibility.promptHash}`,
    `- Evaluation dataset hash: ${reproducibility.evaluationDatasetHash}`,
    `- Project dataset hash: ${reproducibility.projectDatasetHash}`,
    `- Node.js: ${cell(reproducibility.nodeVersion)}`,
    `- Git commit: ${cell(reproducibility.gitCommit ?? "N/A")}`,
    `- Git dirty: ${reproducibility.gitDirty ?? "N/A"}`,
    `- Temperature: ${reproducibility.configuration.temperature}`,
    `- Timeout: ${reproducibility.configuration.timeoutMs} ms`,
    `- Maximum output tokens: ${reproducibility.configuration.maxOutputTokens}`,
    `- Maximum candidates: ${run.maxCandidates}`,
    `- Maximum cases: ${run.limits.maxCases}`,
    `- Maximum provider calls: ${run.limits.maxProviderCalls}`,
    "",
    `- Maximum total tokens: ${run.limits.maxTotalTokens}`,
    "",
    ...renderRetryConfiguration(run),
    "## Limitations",
    "",
    "- Evaluation uses synthetic construction data.",
    "- Extraction scoring uses exact accepted alternatives.",
    "- Semantic metrics exclude unsuccessful AI executions.",
    "- Textual grounding does not guarantee semantic correctness.",
    "- Findings and recommendations require human review.",
    "- Token budgets are soft limits.",
    "- No model acceptance thresholds have been established.",
    "",
  );

  return lines.join("\n");
}
