import { parseArgs } from "node:util";

import type { EvaluationRunLimits } from "./runner-types.js";

export interface EvaluationCLIOptions {
  split: "development" | "holdout";
  limits: EvaluationRunLimits;
  maxCandidates: number;
  outputDirectory: string;
  live: boolean;
  allowHoldout: boolean;
  help: boolean;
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

  return {
    split: values.split,
    limits: {
      maxCases,
      maxProviderCalls: parseInteger(
        "--max-provider-calls",
        values["max-provider-calls"] ?? String(maxCases),
        1,
        40,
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

Options:
  --split <development|holdout>
  --max-cases <1-40>
  --max-provider-calls <1-40>
  --max-total-tokens <1-1000000>
  --max-candidates <0-20>
  --output-dir <path>
  --live
  --allow-holdout
  --help, -h

Defaults:
  Split: development
  Cases: 3
  Provider calls: same as max-cases
  Token budget: 30000
  Historical candidates: 10

Without --live, the CLI validates configuration
and displays the execution plan without calling AI.
`.trim();
