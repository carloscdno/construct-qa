import assert from "node:assert/strict";
import {
  ApiErrorResponseSchema,
  ValidationResultSchema,
} from "@constructqa/shared";

const BASE_URL = "http://127.0.0.1:3000";

const draft = {
  projectId: "PRJ-001",
  title: "Water leakage below bathroom sink",
  description:
    "Water is dripping from the cold water pipe connection below the bathroom sink in Unit 301.",
  discipline: "PLUMBING",
  locationId: "LOC-001",
};

interface SmokeScenario {
  id: string;
  name: string;
  execute: () => Promise<void>;
}

async function postAssessment(
  query: string,
  payload: unknown,
): Promise<Response> {
  return fetch(`${BASE_URL}/api/assessments${query}`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
    },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(130_000),
  });
}

async function main(): Promise<void> {
  const healthUrl = `${BASE_URL}/api/health`;

  console.log(`Checking API health: ${healthUrl}`);

  const health = await fetch(healthUrl, {
    signal: AbortSignal.timeout(5000),
  });

  const healthBody = await health.text();

  console.log(`Health HTTP status: ${health.status}`);
  console.log(`Health response body: ${healthBody}`);

  assert.equal(health.status, 200, "Health endpoint must return HTTP 200.");

  assert.deepEqual(
    JSON.parse(healthBody),
    {
      status: "ok",
      service: "constructqa-api",
    },
    "Health response does not match the expected contract.",
  );

  console.log("Health check passed.");

  const scenarios: SmokeScenario[] = [
    {
      id: "AS-001",
      name: "Deterministic assessment",
      async execute() {
        const response = await postAssessment("", draft);

        assert.equal(response.status, 200);

        const result = ValidationResultSchema.parse(await response.json());

        assert.equal(result.aiAnalysis.status, "NOT_REQUESTED");

        assert.equal(result.status, "NO_BLOCKING_FINDINGS");

        assert.ok(
          result.findings.every(
            (finding) => finding.source === "DETERMINISTIC",
          ),
        );
      },
    },
    {
      id: "AS-002",
      name: "Real hybrid assessment",
      async execute() {
        const response = await postAssessment("?enableAI=true", draft);

        assert.equal(response.status, 200);

        const result = ValidationResultSchema.parse(await response.json());

        assert.equal(
          result.aiAnalysis.status,
          "COMPLETED",
          result.aiAnalysis.reason ?? "Expected completed AI analysis.",
        );

        assert.ok(result.aiAnalysis.model);
        assert.ok(result.aiAnalysis.extractedDetails);

        assert.ok(
          result.findings.some(
            (finding) =>
              finding.code === "MISSING_EVIDENCE" &&
              finding.source === "DETERMINISTIC",
          ),
        );

        console.log(
          JSON.stringify(
            {
              assessmentId: result.assessmentId,
              assessmentStatus: result.status,
              aiAnalysis: result.aiAnalysis,
              findings: result.findings,
            },
            null,
            2,
          ),
        );
      },
    },
    {
      id: "AS-003",
      name: "Explicitly disabled AI",
      async execute() {
        const response = await postAssessment("?enableAI=false", draft);

        assert.equal(response.status, 200);

        const result = ValidationResultSchema.parse(await response.json());

        assert.equal(result.aiAnalysis.status, "NOT_REQUESTED");
      },
    },
    {
      id: "AS-004",
      name: "Ineligible issue",
      async execute() {
        const response = await postAssessment("?enableAI=true", {
          ...draft,
          title: "",
        });

        assert.equal(response.status, 200);

        const result = ValidationResultSchema.parse(await response.json());

        assert.equal(result.status, "INCOMPLETE");

        assert.equal(result.aiAnalysis.status, "SKIPPED");
      },
    },
    {
      id: "AS-005",
      name: "Invalid query parameter",
      async execute() {
        const response = await postAssessment("?enableAI=yes", draft);

        assert.equal(response.status, 400);

        const result = ApiErrorResponseSchema.parse(await response.json());

        assert.equal(result.error.code, "INVALID_REQUEST");
      },
    },
    {
      id: "AS-006",
      name: "Invalid request body",
      async execute() {
        const response = await postAssessment("?enableAI=true", {
          ...draft,
          title: 123,
        });

        assert.equal(response.status, 400);

        const result = ApiErrorResponseSchema.parse(await response.json());

        assert.equal(result.error.code, "INVALID_REQUEST");
      },
    },
  ];

  let passed = 0;

  for (const scenario of scenarios) {
    const startedAt = performance.now();

    try {
      await scenario.execute();

      passed += 1;

      console.log(
        `${scenario.id} PASS — ${scenario.name} (${Math.round(
          performance.now() - startedAt,
        )} ms)`,
      );
    } catch (error: unknown) {
      console.error(
        `${scenario.id} FAIL — ${scenario.name}: ${
          error instanceof Error ? error.message : "Unexpected failure."
        }`,
      );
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

main().catch((error: unknown) => {
  console.error("API smoke test initialization failed.");
  console.error(error);

  process.exitCode = 1;
});
