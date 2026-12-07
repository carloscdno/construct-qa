import assert from "node:assert/strict";
import {
  IssueDraftSchema,
  ValidationResultSchema,
  type ValidationResult,
} from "@constructqa/shared";
import { loadDataset } from "../src/data/dataset.js";
import { loadGeminiConfig } from "../src/ai/config.js";
import { GeminiProvider } from "../src/ai/providers/gemini.js";
import { ISSUE_ANALYSIS_PROMPT_VERSION } from "../src/ai/prompts/issue-analysis.js";
import type { AIProvider } from "../src/ai/types.js";
import { assessIssue } from "../src/validation/engine.js";
import {
  assessIssueHybrid,
  type HybridAssessmentOptions,
} from "../src/validation/hybrid-engine.js";
import type { ValidationContext } from "../src/validation/types.js";

interface SmokeScenario {
  id: string;
  name: string;
  context: ValidationContext;
  options: HybridAssessmentOptions;
  verify: (result: ValidationResult) => void;
}

async function runScenario(scenario: SmokeScenario): Promise<boolean> {
  const startedAt = performance.now();

  try {
    const result = await assessIssueHybrid(scenario.context, scenario.options);

    const durationMs = Math.round(performance.now() - startedAt);

    ValidationResultSchema.parse(result);

    scenario.verify(result);

    console.log(
      JSON.stringify(
        {
          scenarioId: scenario.id,
          scenario: scenario.name,
          outcome: "PASS",
          durationMs,
          result,
        },
        null,
        2,
      ),
    );

    return true;
  } catch (error: unknown) {
    const durationMs = Math.round(performance.now() - startedAt);

    console.error(
      JSON.stringify(
        {
          scenarioId: scenario.id,
          scenario: scenario.name,
          outcome: "FAIL",
          durationMs,
          reason:
            error instanceof Error
              ? error.message
              : "Unexpected smoke test failure.",
        },
        null,
        2,
      ),
    );

    return false;
  }
}

async function main(): Promise<void> {
  const config = loadGeminiConfig();
  const provider = new GeminiProvider(config);
  const dataset = loadDataset();

  const draft = IssueDraftSchema.parse({
    projectId: "PRJ-001",
    title: "Water leakage below bathroom sink",
    description:
      "Water is dripping from the cold water pipe connection below the bathroom sink in Unit 301.",
    discipline: "PLUMBING",
    locationId: "LOC-001",
  });

  const context: ValidationContext = {
    draft,
    dataset,
  };

  const incompleteContext: ValidationContext = {
    draft: IssueDraftSchema.parse({
      ...draft,
      title: "",
    }),
    dataset,
  };

  const deterministicResult = assessIssue(context);

  const failingProvider: AIProvider = {
    async analyze() {
      throw new Error("Simulated provider failure.");
    },
  };

  let unexpectedProviderCalls = 0;

  const unexpectedProvider: AIProvider = {
    async analyze() {
      unexpectedProviderCalls += 1;
      throw new Error("Provider should not be called.");
    },
  };

  const scenarios: SmokeScenario[] = [
    {
      id: "HS-001",
      name: "Successful hybrid assessment with Gemini",
      context,
      options: {
        enableAI: true,
        provider,
      },
      verify(result) {
        assert.equal(
          result.aiAnalysis.status,
          "COMPLETED",
          `Expected completed AI analysis. Reason: ${
            result.aiAnalysis.reason ?? "Not provided"
          }`,
        );

        assert.ok(result.aiAnalysis.model);

        assert.ok(result.aiAnalysis.extractedDetails);

        assert.deepEqual(
          result.findings.filter(
            (finding) => finding.source === "DETERMINISTIC",
          ),
          deterministicResult.findings,
        );

        assert.ok(
          result.findings
            .filter((finding) => finding.source === "AI")
            .every((finding) => finding.severity === "WARNING"),
        );
      },
    },
    {
      id: "HS-002",
      name: "Deterministic-only assessment",
      context,
      options: {
        enableAI: false,
        provider: unexpectedProvider,
      },
      verify(result) {
        assert.equal(result.aiAnalysis.status, "NOT_REQUESTED");

        assert.equal(result.status, deterministicResult.status);

        assert.deepEqual(result.findings, deterministicResult.findings);

        assert.equal(unexpectedProviderCalls, 0);
      },
    },
    {
      id: "HS-003",
      name: "AI skipped for incomplete issue",
      context: incompleteContext,
      options: {
        enableAI: true,
        provider: unexpectedProvider,
      },
      verify(result) {
        assert.equal(result.status, "INCOMPLETE");

        assert.equal(result.aiAnalysis.status, "SKIPPED");

        assert.ok(result.aiAnalysis.reason);

        assert.ok(
          result.findings.some((finding) => finding.code === "MISSING_TITLE"),
        );

        assert.ok(
          result.findings.every(
            (finding) => finding.source === "DETERMINISTIC",
          ),
        );

        assert.equal(unexpectedProviderCalls, 0);
      },
    },
    {
      id: "HS-004",
      name: "Graceful degradation after provider failure",
      context,
      options: {
        enableAI: true,
        provider: failingProvider,
      },
      verify(result) {
        assert.equal(result.aiAnalysis.status, "FAILED");

        assert.equal(result.aiAnalysis.reason, "AI provider request failed.");

        assert.equal(result.status, deterministicResult.status);

        assert.deepEqual(result.findings, deterministicResult.findings);

        assert.equal(result.aiAnalysis.extractedDetails, undefined);

        assert.ok(
          !JSON.stringify(result).includes("Simulated provider failure."),
        );
      },
    },
  ];

  console.log(
    JSON.stringify(
      {
        smokeTest: "Hybrid Assessment Engine",
        provider: "gemini",
        promptVersion: ISSUE_ANALYSIS_PROMPT_VERSION,
        scenarios: scenarios.length,
      },
      null,
      2,
    ),
  );

  const startedAt = performance.now();

  let passed = 0;

  for (const scenario of scenarios) {
    const success = await runScenario(scenario);

    if (success) {
      passed += 1;
    }
  }

  const failed = scenarios.length - passed;

  console.log(
    JSON.stringify(
      {
        summary: {
          total: scenarios.length,
          passed,
          failed,
          durationMs: Math.round(performance.now() - startedAt),
          outcome: failed === 0 ? "PASS" : "FAIL",
        },
      },
      null,
      2,
    ),
  );

  if (failed > 0) {
    process.exitCode = 1;
  }
}

main().catch(() => {
  console.error(
    "Hybrid smoke test failed. Review local configuration and application setup.",
  );

  process.exitCode = 1;
});
