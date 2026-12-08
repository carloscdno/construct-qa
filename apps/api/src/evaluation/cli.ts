import { parseArgs } from "node:util";

import type { EvaluationRunLimits } from "./runner-types.js";

import {
  createRetryPolicy,
  DEFAULT_RETRY_POLICY,
  type RetryPolicy,
} from "./retry-policy.js";

import { DEFAULT_UNKNOWN_USAGE_RESERVATION } from "./runner.js";

export interface EvaluationCLIOptions {
  split: "development" | "holdout";
  limits: EvaluationRunLimits;
  maxCandidates: number;
  outputDirectory: string;
  live: boolean;
  allowHoldout: boolean;
  help: boolean;
  retry: {
    policy: Readonly<RetryPolicy>;
    unknownUsageReservation: number;
  };
}

function parseInteger(
  name: string,
  value: string,
  minimum: number,
  maximum: number,
): number {
  if (!/^\d+$/.test(value)) {
    throw new Error(`${name} must be an integer.`);
  }

  const parsed = Number(value);

  if (!Number.isSafeInteger(parsed) || parsed < minimum || parsed > maximum) {
    throw new Error(`${name} must be between ${minimum} and ${maximum}.`);
  }

  return parsed;
}

function parseDecimal(name: string, value: string): number {
  if (!/^\d+(?:\.\d+)?$/.test(value)) {
    throw new Error(`${name} must be a decimal number.`);
  }

  const parsed = Number(value);

  if (!Number.isFinite(parsed)) {
    throw new Error(`${name} must be finite.`);
  }

  return parsed;
}

export function parseEvaluationArgs(args: string[]): EvaluationCLIOptions {
  const { values, tokens } = parseArgs({
    args,
    strict: true,
    allowPositionals: false,
    tokens: true,
    options: {
      split: {
        type: "string",
        default: "development",
      },
      "max-cases": {
        type: "string",
        default: "3",
      },
      "max-provider-calls": {
        type: "string",
      },
      "max-total-tokens": {
        type: "string",
        default: "30000",
      },
      "max-candidates": {
        type: "string",
        default: "10",
      },
      "output-dir": {
        type: "string",
        default: "artifacts/ai-evaluation",
      },
      "enable-retries": {
        type: "boolean",
        default: DEFAULT_RETRY_POLICY.enabled,
      },
      "max-attempts": {
        type: "string",
        default: String(DEFAULT_RETRY_POLICY.maxAttempts),
      },
      "initial-delay-ms": {
        type: "string",
        default: String(DEFAULT_RETRY_POLICY.initialDelayMs),
      },
      "backoff-multiplier": {
        type: "string",
        default: String(DEFAULT_RETRY_POLICY.multiplier),
      },
      "max-delay-ms": {
        type: "string",
        default: String(DEFAULT_RETRY_POLICY.maxDelayMs),
      },
      "jitter-ratio": {
        type: "string",
        default: String(DEFAULT_RETRY_POLICY.jitterRatio),
      },
      "unknown-usage-reservation": {
        type: "string",
        default: String(DEFAULT_UNKNOWN_USAGE_RESERVATION),
      },
      live: {
        type: "boolean",
        default: false,
      },
      "allow-holdout": {
        type: "boolean",
        default: false,
      },
      help: {
        type: "boolean",
        default: false,
        short: "h",
      },
    },
  });

  const seen = new Set<string>();

  for (const token of tokens) {
    if (token.kind !== "option") {
      continue;
    }

    if (seen.has(token.name)) {
      throw new Error(`Duplicate argument: --${token.name}`);
    }

    seen.add(token.name);
  }

  if (values.split !== "development" && values.split !== "holdout") {
    throw new Error("Invalid dataset split.");
  }

  const maxCases = parseInteger("--max-cases", values["max-cases"], 1, 40);

  const outputDirectory = values["output-dir"].trim();

  if (outputDirectory === "") {
    throw new Error("--output-dir must not be empty.");
  }

  const retryPolicy = createRetryPolicy({
    enabled: values["enable-retries"],

    maxAttempts: parseInteger("--max-attempts", values["max-attempts"], 1, 5),

    initialDelayMs: parseInteger(
      "--initial-delay-ms",
      values["initial-delay-ms"],
      1,
      60000,
    ),

    multiplier: parseDecimal(
      "--backoff-multiplier",
      values["backoff-multiplier"],
    ),

    maxDelayMs: parseInteger(
      "--max-delay-ms",
      values["max-delay-ms"],
      1,
      60000,
    ),

    jitterRatio: parseDecimal("--jitter-ratio", values["jitter-ratio"]),
  });

  const unknownUsageReservation = parseInteger(
    "--unknown-usage-reservation",
    values["unknown-usage-reservation"],
    1,
    1000000,
  );

  const maximumProviderCalls = retryPolicy.enabled ? 200 : 40;

  return {
    split: values.split,

    limits: {
      maxCases,

      maxProviderCalls: parseInteger(
        "--max-provider-calls",
        values["max-provider-calls"] ?? String(maxCases),
        1,
        maximumProviderCalls,
      ),

      maxTotalTokens: parseInteger(
        "--max-total-tokens",
        values["max-total-tokens"],
        1,
        1000000,
      ),
    },

    maxCandidates: parseInteger(
      "--max-candidates",
      values["max-candidates"],
      0,
      20,
    ),

    outputDirectory,

    live: values.live,

    allowHoldout: values["allow-holdout"],

    help: values.help,

    retry: {
      policy: retryPolicy,
      unknownUsageReservation,
    },
  };
}

export function validateExecutionPermission(
  options: EvaluationCLIOptions,
): void {
  if (!options.live) {
    throw new Error("Live execution requires the --live flag.");
  }

  if (options.split === "holdout" && !options.allowHoldout) {
    throw new Error("Holdout execution requires --allow-holdout.");
  }
}

export const EVALUATION_HELP = `
ConstructQA AI Evaluation CLI

Usage:
  npm run ai:evaluate -- [options]

Execution options:
  --split <development|holdout>
  --max-cases <1-40>
  --max-provider-calls <1-40; up to 200 with retries>
  --max-total-tokens <1-1000000>
  --max-candidates <0-20>
  --output-dir <path>
  --live
  --allow-holdout
  --help, -h

Retry options:
  --enable-retries
  --max-attempts <1-5>
  --initial-delay-ms <1-60000>
  --backoff-multiplier <1-5>
  --max-delay-ms <initial-delay-ms-60000>
  --jitter-ratio <0-1>
  --unknown-usage-reservation <1-1000000>

Defaults:
  Split: development
  Cases: 3
  Provider calls: same as max-cases
  Token budget: 30000
  Historical candidates: 10

Retry defaults:
  Enabled: ${DEFAULT_RETRY_POLICY.enabled}
  Maximum attempts: ${DEFAULT_RETRY_POLICY.maxAttempts}
  Initial delay: ${DEFAULT_RETRY_POLICY.initialDelayMs} ms
  Backoff multiplier: ${DEFAULT_RETRY_POLICY.multiplier}
  Maximum delay: ${DEFAULT_RETRY_POLICY.maxDelayMs} ms
  Jitter ratio: ${DEFAULT_RETRY_POLICY.jitterRatio}
  Unknown usage reservation: ${DEFAULT_UNKNOWN_USAGE_RESERVATION} tokens

Retries are disabled unless --enable-retries is provided.

Only normalized HTTP 503 SERVICE_UNAVAILABLE failures
are eligible for retry.

Every attempt consumes the global provider call budget.
Enabling retries does not automatically increase that budget.

Token reservations are estimates, not measured consumption.
The token budget is a soft limit.

Without --live, the CLI validates configuration
and displays the execution plan without calling AI.
`.trim();
