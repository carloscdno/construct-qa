# AI Evaluation Baseline

## Document Information

- Project: ConstructQA
- Version: 0.4.0
- Status: In Progress
- Milestone: M4.8.6
- Owner: Project Owner & QA Engineer
- Last updated: 2026-12-08

## 1. Objective

Establish an empirical baseline for the AI-assisted
assessment capabilities of ConstructQA using a controlled,
reproducible evaluation process.

The evaluation measures:

- Information extraction accuracy.
- Observation classification performance.
- Duplicate issue identification.
- Provider reliability.
- Schema and grounding validation.
- Assessment latency.
- Token consumption.

The baseline provides a reference for future improvements
and regression analysis.

It does not establish production readiness or certify
construction safety.

## 2. Evaluation Scope

| Parameter                  | Value                       |
| -------------------------- | --------------------------- |
| Evaluation dataset version | 0.2.0                       |
| Total scenarios            | 40                          |
| Development scenarios      | 24                          |
| Holdout scenarios          | 16                          |
| Data source                | Synthetic construction data |
| Execution mode             | Sequential                  |
| Evaluation approach        | Ground truth comparison     |

The development dataset is used to establish the initial
baseline, investigate failures, and evaluate improvements.

The holdout dataset is reserved for final evaluation after
the model configuration, prompt, and evaluation criteria
have been frozen.

Holdout results must not be used to tune the configuration
and subsequently presented as independent validation.

## 3. Baseline Configuration

| Parameter                     | Value                 |
| ----------------------------- | --------------------- |
| AI provider                   | Gemini                |
| Configured model              | gemini-3.5-flash-lite |
| Prompt version                | 1.0.0                 |
| Temperature                   | 0.2                   |
| Timeout                       | 30000 ms              |
| Maximum output tokens         | 8192                  |
| Maximum historical candidates | 10                    |
| Designated runtime            | Node.js 24            |

Any configuration changes must be documented and associated
with a separate evaluation run.

The initial development baseline must be established before
introducing model or prompt optimizations.

## 4. Execution Protocol

1. Verify repository state and runtime configuration.
2. Confirm that local quality gates pass.
3. Execute a dry run.
4. Execute a limited live pilot.
5. Review evaluation infrastructure and telemetry.
6. Execute the complete development baseline.
7. Investigate observed failures.
8. Implement evidence-based improvements, if justified.
9. Execute development regression evaluations, if required.
10. Freeze the final evaluation configuration.
11. Execute the holdout evaluation.
12. Document conclusions and limitations.

Generated reports must be retained for traceability.

Previous evaluation results must not be overwritten or
discarded when configuration changes are introduced.

## 5. Execution History

| Execution                  | Dataset     | Cases | Status           |
| -------------------------- | ----------- | ----: | ---------------- |
| Initial pilot              | Development |     3 | Completed        |
| Runtime verification pilot | Development |     3 | Completed        |
| Development baseline       | Development |    24 | Blocked          |
| Development regression     | Development |   TBD | Not required yet |
| Final holdout              | Holdout     |    16 | Pending          |

## 6. Initial Live Pilot

### 6.1. Execution Metadata

- Date: 2026-12-08
- Run ID: c35c3fcf-33b8-4f76-8f45-16ace507dfe4
- Dataset: DEVELOPMENT
- Dataset version: 0.2.0
- Configured model: gemini-3.5-flash-lite
- Actual model: gemini-3.5-flash-lite
- Prompt version: 1.0.0
- Runtime: Node.js v22.23.5
- Git commit: d827c2b0a0d51b886dc32b274f6e157b3f299265
- Git working tree: Clean
- Run status: PARTIAL
- Stop reason: CASE_LIMIT_REACHED

### 6.2. Execution Limits

| Parameter                     | Value |
| ----------------------------- | ----: |
| Maximum cases                 |     3 |
| Maximum provider calls        |     3 |
| Maximum total tokens          | 30000 |
| Maximum historical candidates |    10 |

### 6.3. Evaluation Results

| Metric                   |     Result |
| ------------------------ | ---------: |
| Executed scenarios       |       3/24 |
| Execution coverage       |     12.50% |
| Passed scenarios         |        3/3 |
| Failed scenarios         |          0 |
| Scenario pass rate       |       100% |
| Status accuracy          |       100% |
| AI completion rate       |       100% |
| Semantic coverage        |       100% |
| Extraction accuracy      | 9/9 (100%) |
| Provider calls           |          3 |
| Provider failures        |          0 |
| Valid AI outputs         |          3 |
| Rejected AI outputs      |          0 |
| Schema-rejected cases    |          0 |
| Grounding-rejected cases |          0 |

### 6.4. Extraction Accuracy

| Field             | Correct | Total | Accuracy |
| ----------------- | ------: | ----: | -------: |
| affectedComponent |       3 |     3 |     100% |
| observedCondition |       3 |     3 |     100% |
| reportedLocation  |       3 |     3 |     100% |
| Overall           |       9 |     9 |     100% |

### 6.5. Observation Classification

| Observation              |  TP |  FP |  FN |  TN | Precision | Recall |   F1 |
| ------------------------ | --: | --: | --: | --: | --------: | -----: | ---: |
| AMBIGUOUS_DESCRIPTION    |   1 |   0 |   0 |   2 |      100% |   100% | 100% |
| INCONSISTENT_DESCRIPTION |   0 |   0 |   0 |   3 |       N/A |    N/A |  N/A |
| POTENTIAL_DUPLICATE      |   0 |   0 |   0 |   3 |       N/A |    N/A |  N/A |

Duplicate identifier precision, recall, and F1 are undefined
because no positive duplicate identification scenarios
were executed.

### 6.6. Performance and Token Usage

| Metric                     |      Result |
| -------------------------- | ----------: |
| Average provider latency   |  3975.17 ms |
| Provider P50 latency       |  4493.09 ms |
| Provider P95 latency       |  4677.41 ms |
| Maximum provider latency   |  4677.41 ms |
| Total execution duration   | 11931.93 ms |
| Measured input tokens      |        5059 |
| Measured output tokens     |         246 |
| Total measured tokens      |        5305 |
| Average tokens per call    |     1768.33 |
| Token measurement coverage |        100% |
| Token budget exceeded      |          No |

Latency percentiles are descriptive only due to the
limited sample size.

### 6.7. Individual Scenario Results

| ID      | Category   | Result |
| ------- | ---------- | ------ |
| DEV-001 | EXTRACTION | PASS   |
| DEV-002 | EXTRACTION | PASS   |
| DEV-003 | AMBIGUITY  | PASS   |

#### DEV-001

The model correctly extracted the affected component,
observed condition, and reported location.

No unnecessary observations were generated.

#### DEV-002

The model correctly represented the missing textual
location as null.

The structured location identifier was not used to
invent textual information.

#### DEV-003

The model correctly identified an ambiguous description
and supported its observation with textual evidence.

Missing extraction details were represented as null.

The assessment status was correctly derived as NEEDS_REVIEW.

### 6.8. Infrastructure Observations

- All executed scenarios matched their ground truth.
- Deterministic findings were preserved.
- AI output validation accepted all three responses.
- Execution limits were respected.
- Provider latency and token usage were recorded.
- Undefined classification metrics were represented as N/A.
- JSON and Markdown reports were consistent.
- No API credentials were observed in the generated reports.

### 6.9. Reproducibility

Prompt hash:

    c97f37b9d08ebbf601c81a16004bc3b090a74f275c39464d62761bd5e493327d

Evaluation dataset hash:

    de2ed9edf424b3b2385828a45e3410d4efcad0a75084843beb3322a53c2f206b

Project dataset hash:

    588f670ffe1c944a493f99c62c336f7c13c0aa4c03362a5c77ce4238ad96d436

Report directory:

    artifacts/ai-evaluation/c35c3fcf-33b8-4f76-8f45-16ace507dfe4/

Generated artifacts:

- report.json
- report.md

### 6.10. Environment Deviation

ENV-001: The initial pilot was executed using Node.js
v22.23.5 instead of the designated Node.js 24 runtime.

Node.js v24.23.0 has subsequently been installed and
activated through NVM.

The initial results are retained for traceability.

A verification pilot under Node.js 24 was completed.

The runtime deviation has been resolved and ENV-001
has been closed.

See AI_FAILURE_ANALYSIS.md for investigation details.

### 6.11. Pilot Decision

The initial pilot provides positive evidence of the
evaluation infrastructure's behavior.

No prompt, model, or evaluation criteria changes are
justified by the observed results.

Runtime verification has been completed.

The development baseline is authorized without changes
to the model, prompt, or evaluation criteria.

## 7. Runtime Verification Pilot

Status: Completed.

### 7.1. Execution Metadata

- Date: 2026-12-08
- Run ID: 30805d87-5039-4c94-a839-97c3bf37c9cc
- Dataset: DEVELOPMENT
- Dataset version: 0.2.0
- Configured model: gemini-3.5-flash-lite
- Actual model: gemini-3.5-flash-lite
- Prompt version: 1.0.0
- Runtime: Node.js v24.23.0
- Git commit: d827c2b0a0d51b886dc32b274f6e157b3f299265
- Git working tree: Clean
- Run status: PARTIAL
- Stop reason: CASE_LIMIT_REACHED

The prompt, evaluation dataset, and project dataset
hashes match the initial pilot.

### 7.2. Evaluation Results

| Metric                   |       Result |
| ------------------------ | -----------: |
| Executed scenarios       |         3/24 |
| Execution coverage       |       12.50% |
| Passed scenarios         |          1/3 |
| Failed scenarios         |            2 |
| Scenario pass rate       |       33.33% |
| Status accuracy          |         100% |
| AI completion rate       |         100% |
| Semantic coverage        |         100% |
| Extraction accuracy      | 7/9 (77.78%) |
| Provider calls           |            3 |
| Provider failures        |            0 |
| Valid AI outputs         |            3 |
| Rejected AI outputs      |            0 |
| Schema-rejected cases    |            0 |
| Grounding-rejected cases |            0 |

### 7.3. Extraction Accuracy

| Field             | Correct | Total | Accuracy |
| ----------------- | ------: | ----: | -------: |
| affectedComponent |       3 |     3 |     100% |
| observedCondition |       1 |     3 |   33.33% |
| reportedLocation  |       3 |     3 |     100% |
| Overall           |       7 |     9 |   77.78% |

### 7.4. Observation Classification

Classification results remained unchanged from the
initial pilot.

- Ambiguity detection: 1 TP, 0 FP, 0 FN, 2 TN.
- Inconsistency detection: 0 TP, 0 FP, 0 FN, 3 TN.
- Duplicate detection: 0 TP, 0 FP, 0 FN, 3 TN.

Positive inconsistency and duplicate detection
performance remains unmeasured.

### 7.5. Individual Scenario Results

| ID      | Category   | Result | Finding |
| ------- | ---------- | ------ | ------- |
| DEV-001 | EXTRACTION | PASS   | None    |
| DEV-002 | EXTRACTION | FAIL   | EXT-001 |
| DEV-003 | AMBIGUITY  | FAIL   | EXT-002 |

DEV-002 returned a complete sentence instead of
an accepted condition fragment.

DEV-003 populated observedCondition despite the
absence of a specific reported condition.

Both outputs passed schema and grounding validation.

### 7.6. Performance and Token Usage

| Metric                     |      Result |
| -------------------------- | ----------: |
| Average provider latency   | 11841.19 ms |
| Provider P50 latency       |  7669.41 ms |
| Provider P95 latency       | 25654.92 ms |
| Maximum provider latency   | 25654.92 ms |
| Total execution duration   | 35531.25 ms |
| Measured input tokens      |        5059 |
| Measured output tokens     |         251 |
| Total measured tokens      |        5310 |
| Average tokens per call    |        1770 |
| Token measurement coverage |        100% |
| Token budget exceeded      |          No |

Provider latency increased compared with the initial
pilot. No timeout occurred.

The limited sample size prevents reliable conclusions
about latency distribution or root cause.

### 7.7. Pilot Comparison

| Metric                        | Initial | Verification |
| ----------------------------- | ------: | -----------: |
| Scenario pass rate            |    100% |       33.33% |
| Extraction accuracy           |    100% |       77.78% |
| AI completion rate            |    100% |         100% |
| Provider failures             |       0 |            0 |
| Rejected outputs              |       0 |            0 |
| Average provider latency (ms) | 3975.17 |     11841.19 |
| Total measured tokens         |    5305 |         5310 |

The observed differences demonstrate variability
between executions using the same AI configuration.

No causal relationship between the runtime change
and the AI output differences has been established.

### 7.8. Report Artifacts

Report directory:

    artifacts/ai-evaluation/30805d87-5039-4c94-a839-97c3bf37c9cc/

Generated artifacts:

- report.json
- report.md

### 7.9. Verification Decision

- Runtime alignment: PASS.
- Evaluation infrastructure: PASS for observed cases.
- Reproducibility metadata: PASS.
- Semantic evaluation: 1 PASS, 2 FAIL.
- ENV-001: CLOSED.
- EXT-001: OPEN.
- EXT-002: OPEN.

The observed semantic failures do not prevent
execution of the development baseline.

No changes to the prompt, model, validation logic,
or ground truth will be introduced before the
complete development baseline.

Development baseline decision: GO.

### Development Baseline — Execution Attempts

Status: Blocked.

Two live execution attempts were performed using
the original evaluation configuration.

| Parameter              | Value                 |
| ---------------------- | --------------------- |
| Dataset                | DEVELOPMENT           |
| Planned scenarios      | 24                    |
| Maximum provider calls | 24                    |
| Token budget           | 65000                 |
| Model                  | gemini-3.5-flash-lite |
| Prompt version         | 1.0.0                 |
| Runtime                | Node.js v24.23.0      |

#### Execution Results

| Metric                  |               Attempt 1 |               Attempt 2 |
| ----------------------- | ----------------------: | ----------------------: |
| Executed scenarios      |                       5 |                       2 |
| Execution coverage      |                  20.83% |                   8.33% |
| Provider failures       |                       1 |                       1 |
| Failed request scenario |                 DEV-005 |                 DEV-002 |
| Measured tokens         |                    7163 |                    1744 |
| Run status              |                 PARTIAL |                 PARTIAL |
| Stop reason             | TOKEN_USAGE_UNAVAILABLE | TOKEN_USAGE_UNAVAILABLE |
| Exit code               |                       2 |                       2 |

Both partial executions are retained as evaluation
evidence.

They must not be presented as a complete development
baseline or combined into an independent evaluation
sample.

#### Semantic Observations

The first attempt reproduced the previously
registered extraction failures EXT-001 and EXT-002.

DEV-004 also exhibited overly broad condition
extraction, consistent with EXT-001.

These observations remain preliminary until the
complete development dataset has been evaluated.

#### Operational Investigation

Google AI Studio displayed HTTP 503 errors consistent
with the failed provider requests.

The operational investigation is tracked as OPR-001
in AI_FAILURE_ANALYSIS.md.

#### Corrective Increment

M4.8.6a — Provider Error Observability:

- Implementation completed.
- Automated verification passed.
- Controlled defect verification passed.
- Local quality gates passed.

M4.8.6b — Controlled Retry and Budget Protection:

- Implementation completed.
- Simulated integration verification passed.
- Live recovery verification pending.

#### Baseline Decision

NO-GO for live execution until runtime alignment and final quality
verification are confirmed. The recovery strategy is implemented and
verified with simulated provider responses.

The model, prompt, ground truth, and semantic
evaluation criteria remain unchanged.

The holdout dataset remains unevaluated.

## Local Quality Evidence — M4.8.6b

- Date: 2026-12-08.
- Commit: `5aa22d7` (main and origin/main in supplied log).
- Working tree: Clean.
- Runtime: Node.js v22.23.5 (ENV-002).
- ESLint, formatting, builds and type checking: Passed.
- API: 1074 tests passed across 36 files, including 10 retry integration tests.
- API coverage: 99.23% statements, 97.80% branches, 100% functions,
  99.22% lines.
- Shared test totals and coverage: Not present in supplied output.
- CI: User reported passing integration verification; independent CI log not supplied.
- Controlled defect verification: Not evidenced by the final supplied log.

These results establish local API verification under Node.js 22,
not final verification under the designated Node.js 24 runtime.
Repeat the complete quality gates under Node.js 24 before live execution.

## Resumption Protocol

After runtime and quality verification, execute a three-case development
pilot with retries enabled, then review attempt history, budget accounting,
output validation and semantic results. A pilot without HTTP 503 responses
cannot establish live recovery effectiveness.

Proposed full development limits: 24 cases, 36 provider attempts and
100000 accounted tokens, subject to pilot review and explicit owner approval.
Retain the original model, prompt, dataset and scoring criteria. Preserve
all prior reports. Do not execute holdout before configuration freeze.
