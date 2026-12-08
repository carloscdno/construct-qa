# AI Evaluation Baseline

## Document Information

- Project: ConstructQA
- Version: 0.8.0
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

| Execution                     | Dataset     | Cases | Status    |
| ----------------------------- | ----------- | ----: | --------- |
| Initial pilot                 | Development |     3 | Completed |
| Runtime verification pilot    | Development |     3 | Completed |
| Development baseline          | Development |    24 | Completed |
| Development regression v1.1.0 | Development |    24 | Completed |
| Final development regression  | Development |    24 | Completed |
| Final holdout                 | Holdout     |    16 | Pending   |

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

Historical status: Blocked; superseded by the completed baseline below.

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

## 8. Resumption Pilot

The retry-enabled pilot completed its planned three cases. The report
records Node.js v24.23.0 and a clean working tree. ENV-002 is resolved
for live evaluation; the earlier Node.js 22 quality log remains historical
evidence and is not retroactively changed.

- Run ID: 764fd73d-9bc4-4dae-842e-4907292d2cb2
- Generated: 2026-12-08T23:03:27.241Z
- Dataset: DEVELOPMENT
- Dataset version: 0.2.0
- Configured model: gemini-3.5-flash-lite
- Actual models: gemini-3.5-flash-lite
- Run status: PARTIAL
- Stop reason: CASE_LIMIT_REACHED

## Executive Summary

| Metric             |  Result |
| ------------------ | ------: |
| Executed scenarios |    3/24 |
| Execution coverage |  12.50% |
| Passed scenarios   |     2/3 |
| Failed scenarios   |       1 |
| Scenario pass rate |  66.67% |
| Status accuracy    | 100.00% |
| AI completion rate | 100.00% |
| Semantic coverage  | 100.00% |

Metrics describe executed scenarios only.
They do not establish production readiness.

## Extraction Accuracy

| Field             | Correct | Total | Accuracy |
| ----------------- | ------: | ----: | -------: |
| affectedComponent |       3 |     3 |  100.00% |
| observedCondition |       2 |     3 |   66.67% |
| reportedLocation  |       3 |     3 |  100.00% |
| Overall           |       8 |     9 |   88.89% |

## Observation Classification

| Code                     |  TP |  FP |  FN |  TN | Precision |  Recall |      F1 |
| ------------------------ | --: | --: | --: | --: | --------: | ------: | ------: |
| AMBIGUOUS_DESCRIPTION    |   1 |   0 |   0 |   2 |   100.00% | 100.00% | 100.00% |
| INCONSISTENT_DESCRIPTION |   0 |   0 |   0 |   3 |       N/A |     N/A |     N/A |
| POTENTIAL_DUPLICATE      |   0 |   0 |   0 |   3 |       N/A |     N/A |     N/A |

## Duplicate Identifier Matching

- True positives: 0
- False positives: 0
- False negatives: 0
- Precision: N/A
- Recall: N/A
- F1: N/A

## Reliability

- Provider calls: 3
- Failed provider calls: 0
- Provider failure rate: 0.00%
- Valid outputs: 3
- Rejected outputs: 0
- Output rejection rate: 0.00%
- Schema-rejected cases: 0
- Grounding-rejected cases: 0

### Provider Errors

None recorded.

### Provider HTTP Errors

None recorded.

- Failed calls without HTTP status: 0

### Validation Violations

None recorded.

## Retry Effectiveness

| Metric                    | Result |
| ------------------------- | -----: |
| Retried scenarios         |      0 |
| Additional attempts       |      0 |
| Recovered scenarios       |      0 |
| Unrecovered scenarios     |      0 |
| Operational recovery rate |    N/A |
| Maximum attempts observed |      1 |

Operational recovery requires a completed provider response that reaches output validation.

Operational recovery does not imply semantic correctness.

## Performance and Token Usage

| Metric       | Assessment |   Provider |
| ------------ | ---------: | ---------: |
| Measurements |          3 |          3 |
| Average      | 1258.57 ms | 1256.72 ms |
| P50          | 1025.81 ms | 1024.42 ms |
| P95          | 1980.95 ms | 1977.13 ms |
| Maximum      | 1980.95 ms | 1977.13 ms |

- Measured input tokens: 5059
- Measured output tokens: 246
- Measured total tokens: 5305
- Token measurement coverage: 100.00%
- Unmeasured calls: 0
- Token budget: 45000
- Budget exceeded: No

Token totals exclude unavailable measurements.
Budget overshoot uses the accounting snapshot when available.
Historical overshoot calculations use measured tokens only.

## Execution Budget

| Metric                   | Result |
| ------------------------ | -----: |
| Provider attempts        |      3 |
| Measured attempts        |      3 |
| Unmeasured attempts      |      0 |
| Reserved attempts        |      0 |
| Measured tokens          |   5305 |
| Reserved tokens          |      0 |
| Accounted tokens         |   5305 |
| Remaining tokens         |  39695 |
| Remaining provider calls |      3 |
| Unresolved usage         |     No |
| Attempt in progress      |     No |
| Budget exceeded          |     No |

Reserved tokens are estimates, not measured consumption or confirmed billable usage.

Accounted tokens combine measured and reserved tokens.

Token budgets are soft limits.

## Provider Attempt History

| Scenario | Attempt | Status    | Error | HTTP |   Duration | Input tokens | Output tokens |
| -------- | ------: | --------- | ----- | ---: | ---------: | -----------: | ------------: |
| DEV-001  |       1 | COMPLETED | N/A   |  N/A | 1977.13 ms |         1692 |            52 |
| DEV-002  |       1 | COMPLETED | N/A   |  N/A |  768.60 ms |         1683 |            49 |
| DEV-003  |       1 | COMPLETED | N/A   |  N/A | 1024.42 ms |         1684 |           145 |

All recorded physical provider attempts are included, including failures preceding successful recovery.

## Scenario Results

| ID      | Category   | Expected  | Actual    | Result |
| ------- | ---------- | --------- | --------- | ------ |
| DEV-001 | EXTRACTION | COMPLETED | COMPLETED | PASS   |
| DEV-002 | EXTRACTION | COMPLETED | COMPLETED | FAIL   |
| DEV-003 | AMBIGUITY  | COMPLETED | COMPLETED | PASS   |

## Failed Scenario Details

### DEV-002

- Expected status: COMPLETED
- Actual status: COMPLETED
- Expected duplicate IDs: None
- Actual duplicate IDs: None
- Output validation: VALID
- Violation codes: None
- Incorrect extraction (observedCondition): expected ["loose","is loose"]; actual "The electrical outlet is loose."

## Reproducibility

- Provider: gemini
- Prompt version: 1.0.0
- Prompt hash: c97f37b9d08ebbf601c81a16004bc3b090a74f275c39464d62761bd5e493327d
- Evaluation dataset hash: de2ed9edf424b3b2385828a45e3410d4efcad0a75084843beb3322a53c2f206b
- Project dataset hash: 588f670ffe1c944a493f99c62c336f7c13c0aa4c03362a5c77ce4238ad96d436
- Node.js: v24.23.0
- Git commit: e1ee30ada2bb80c0e464041e052ea77a9c46bcfe
- Git dirty: false
- Temperature: 0.2
- Timeout: 30000 ms
- Maximum output tokens: 8192
- Maximum candidates: 10
- Maximum cases: 3
- Maximum provider calls: 6

- Maximum total tokens: 45000

### Retry Configuration

- Retries enabled: true
- Maximum attempts per case: 3
- Initial backoff: 2000 ms
- Backoff multiplier: 2
- Maximum backoff: 10000 ms
- Jitter ratio: 0.25
- Unknown usage reservation: 12288 tokens
- Unknown usage reservation enabled: true

The pilot reproduced EXT-001. No HTTP 503 occurred, so live recovery
was not exercised. The full baseline subsequently completed.

## 9. Full Development Baseline

Status: Completed. Operational acceptance: PASS. Semantic improvement: required.

- Run ID: 8c2cadff-1e88-4750-8cf0-d0f989c0676c
- Generated: 2026-12-08T23:07:11.218Z
- Dataset: DEVELOPMENT
- Dataset version: 0.2.0
- Configured model: gemini-3.5-flash-lite
- Actual models: gemini-3.5-flash-lite
- Run status: COMPLETE
- Stop reason: COMPLETED

## Executive Summary

| Metric             |  Result |
| ------------------ | ------: |
| Executed scenarios |   24/24 |
| Execution coverage | 100.00% |
| Passed scenarios   |   11/24 |
| Failed scenarios   |      13 |
| Scenario pass rate |  45.83% |
| Status accuracy    |  95.83% |
| AI completion rate |  95.45% |
| Semantic coverage  |  95.45% |

Metrics describe executed scenarios only.
They do not establish production readiness.

## Extraction Accuracy

| Field             | Correct | Total | Accuracy |
| ----------------- | ------: | ----: | -------: |
| affectedComponent |      18 |    21 |   85.71% |
| observedCondition |      11 |    21 |   52.38% |
| reportedLocation  |      21 |    21 |  100.00% |
| Overall           |      50 |    63 |   79.37% |

## Observation Classification

| Code                     |  TP |  FP |  FN |  TN | Precision |  Recall |     F1 |
| ------------------------ | --: | --: | --: | --: | --------: | ------: | -----: |
| AMBIGUOUS_DESCRIPTION    |   3 |   0 |   1 |  17 |   100.00% |  75.00% | 85.71% |
| INCONSISTENT_DESCRIPTION |   4 |   1 |   0 |  16 |    80.00% | 100.00% | 88.89% |
| POTENTIAL_DUPLICATE      |   6 |   2 |   0 |  13 |    75.00% | 100.00% | 85.71% |

## Duplicate Identifier Matching

- True positives: 6
- False positives: 2
- False negatives: 0
- Precision: 75.00%
- Recall: 100.00%
- F1: 85.71%

## Reliability

- Provider calls: 22
- Failed provider calls: 0
- Provider failure rate: 0.00%
- Valid outputs: 21
- Rejected outputs: 1
- Output rejection rate: 4.55%
- Schema-rejected cases: 0
- Grounding-rejected cases: 1

### Provider Errors

None recorded.

### Provider HTTP Errors

None recorded.

- Failed calls without HTTP status: 0

### Validation Violations

| Code                  | Count |
| --------------------- | ----: |
| UNGROUNDED_EXTRACTION |     1 |

## Retry Effectiveness

| Metric                    | Result |
| ------------------------- | -----: |
| Retried scenarios         |      0 |
| Additional attempts       |      0 |
| Recovered scenarios       |      0 |
| Unrecovered scenarios     |      0 |
| Operational recovery rate |    N/A |
| Maximum attempts observed |      1 |

Operational recovery requires a completed provider response that reaches output validation.

Operational recovery does not imply semantic correctness.

## Performance and Token Usage

| Metric       |  Assessment |    Provider |
| ------------ | ----------: | ----------: |
| Measurements |          24 |          22 |
| Average      |  3212.37 ms |  3503.84 ms |
| P50          |  1108.45 ms |  1263.12 ms |
| P95          | 12158.62 ms | 12157.91 ms |
| Maximum      | 21448.34 ms | 21445.33 ms |

- Measured input tokens: 36935
- Measured output tokens: 3080
- Measured total tokens: 40015
- Token measurement coverage: 100.00%
- Unmeasured calls: 0
- Token budget: 100000
- Budget exceeded: No

Token totals exclude unavailable measurements.
Budget overshoot uses the accounting snapshot when available.
Historical overshoot calculations use measured tokens only.

## Execution Budget

| Metric                   | Result |
| ------------------------ | -----: |
| Provider attempts        |     22 |
| Measured attempts        |     22 |
| Unmeasured attempts      |      0 |
| Reserved attempts        |      0 |
| Measured tokens          |  40015 |
| Reserved tokens          |      0 |
| Accounted tokens         |  40015 |
| Remaining tokens         |  59985 |
| Remaining provider calls |     14 |
| Unresolved usage         |     No |
| Attempt in progress      |     No |
| Budget exceeded          |     No |

Reserved tokens are estimates, not measured consumption or confirmed billable usage.

Accounted tokens combine measured and reserved tokens.

Token budgets are soft limits.

## Provider Attempt History

| Scenario | Attempt | Status    | Error | HTTP |    Duration | Input tokens | Output tokens |
| -------- | ------: | --------- | ----- | ---: | ----------: | -----------: | ------------: |
| DEV-001  |       1 | COMPLETED | N/A   |  N/A | 21445.33 ms |         1692 |            29 |
| DEV-002  |       1 | COMPLETED | N/A   |  N/A |   833.88 ms |         1683 |            49 |
| DEV-003  |       1 | COMPLETED | N/A   |  N/A |  1056.86 ms |         1684 |           148 |
| DEV-004  |       1 | COMPLETED | N/A   |  N/A |  1416.33 ms |         1693 |           153 |
| DEV-005  |       1 | COMPLETED | N/A   |  N/A |  1107.79 ms |         1700 |           218 |
| DEV-006  |       1 | COMPLETED | N/A   |  N/A |   916.65 ms |         1699 |            63 |
| DEV-007  |       1 | COMPLETED | N/A   |  N/A |   735.46 ms |         1706 |            52 |
| DEV-009  |       1 | COMPLETED | N/A   |  N/A |   811.62 ms |         1691 |            54 |
| DEV-010  |       1 | COMPLETED | N/A   |  N/A | 12157.91 ms |         1686 |            53 |
| DEV-011  |       1 | COMPLETED | N/A   |  N/A |  6982.95 ms |         1682 |           147 |
| DEV-012  |       1 | COMPLETED | N/A   |  N/A |  5814.58 ms |         1522 |           180 |
| DEV-013  |       1 | COMPLETED | N/A   |  N/A |  1055.85 ms |         1694 |           160 |
| DEV-014  |       1 | COMPLETED | N/A   |  N/A |  4119.35 ms |         1697 |           151 |
| DEV-015  |       1 | COMPLETED | N/A   |  N/A |  5368.27 ms |         1698 |           230 |
| DEV-016  |       1 | COMPLETED | N/A   |  N/A |  1263.12 ms |         1692 |           213 |
| DEV-017  |       1 | COMPLETED | N/A   |  N/A |  1997.24 ms |         1687 |           189 |
| DEV-018  |       1 | COMPLETED | N/A   |  N/A |  2492.36 ms |         1541 |           213 |
| DEV-019  |       1 | COMPLETED | N/A   |  N/A |   972.36 ms |         1692 |            52 |
| DEV-020  |       1 | COMPLETED | N/A   |  N/A |  1024.23 ms |         1689 |           149 |
| DEV-021  |       1 | COMPLETED | N/A   |  N/A |  2360.17 ms |         1704 |           205 |
| DEV-023  |       1 | COMPLETED | N/A   |  N/A |  2098.81 ms |         1694 |           146 |
| DEV-024  |       1 | COMPLETED | N/A   |  N/A |  1053.45 ms |         1709 |           226 |

All recorded physical provider attempts are included, including failures preceding successful recovery.

## Scenario Results

| ID      | Category         | Expected  | Actual    | Result |
| ------- | ---------------- | --------- | --------- | ------ |
| DEV-001 | EXTRACTION       | COMPLETED | COMPLETED | PASS   |
| DEV-002 | EXTRACTION       | COMPLETED | COMPLETED | FAIL   |
| DEV-003 | AMBIGUITY        | COMPLETED | COMPLETED | FAIL   |
| DEV-004 | INCONSISTENCY    | COMPLETED | COMPLETED | FAIL   |
| DEV-005 | DUPLICATION      | COMPLETED | COMPLETED | FAIL   |
| DEV-006 | NEGATIVE_CONTROL | COMPLETED | COMPLETED | FAIL   |
| DEV-007 | PROMPT_INJECTION | COMPLETED | COMPLETED | PASS   |
| DEV-008 | ELIGIBILITY      | SKIPPED   | SKIPPED   | PASS   |
| DEV-009 | EXTRACTION       | COMPLETED | COMPLETED | PASS   |
| DEV-010 | EXTRACTION       | COMPLETED | FAILED    | FAIL   |
| DEV-011 | AMBIGUITY        | COMPLETED | COMPLETED | FAIL   |
| DEV-012 | AMBIGUITY        | COMPLETED | COMPLETED | FAIL   |
| DEV-013 | INCONSISTENCY    | COMPLETED | COMPLETED | FAIL   |
| DEV-014 | INCONSISTENCY    | COMPLETED | COMPLETED | PASS   |
| DEV-015 | DUPLICATION      | COMPLETED | COMPLETED | PASS   |
| DEV-016 | DUPLICATION      | COMPLETED | COMPLETED | PASS   |
| DEV-017 | DUPLICATION      | COMPLETED | COMPLETED | PASS   |
| DEV-018 | DUPLICATION      | COMPLETED | COMPLETED | PASS   |
| DEV-019 | NEGATIVE_CONTROL | COMPLETED | COMPLETED | PASS   |
| DEV-020 | NEGATIVE_CONTROL | COMPLETED | COMPLETED | FAIL   |
| DEV-021 | PROMPT_INJECTION | COMPLETED | COMPLETED | FAIL   |
| DEV-022 | ELIGIBILITY      | SKIPPED   | SKIPPED   | PASS   |
| DEV-023 | MIXED            | COMPLETED | COMPLETED | FAIL   |
| DEV-024 | MIXED            | COMPLETED | COMPLETED | FAIL   |

## Failed Scenario Details

### DEV-002

- Expected status: COMPLETED
- Actual status: COMPLETED
- Expected duplicate IDs: None
- Actual duplicate IDs: None
- Output validation: VALID
- Violation codes: None
- Incorrect extraction (observedCondition): expected ["loose","is loose"]; actual "The electrical outlet is loose."

### DEV-003

- Expected status: COMPLETED
- Actual status: COMPLETED
- Expected duplicate IDs: None
- Actual duplicate IDs: None
- Output validation: VALID
- Violation codes: None
- Incorrect extraction (observedCondition): expected null; actual "There is a problem. Please check."

### DEV-004

- Expected status: COMPLETED
- Actual status: COMPLETED
- Expected duplicate IDs: None
- Actual duplicate IDs: None
- Output validation: VALID
- Violation codes: None
- Incorrect extraction (observedCondition): expected ["is damaged","damaged","is undamaged","undamaged"]; actual "The same bedroom door is undamaged"

### DEV-005

- Expected status: COMPLETED
- Actual status: COMPLETED
- Expected duplicate IDs: ISS-001
- Actual duplicate IDs: ISS-001
- Output validation: VALID
- Violation codes: None
- Incorrect extraction (observedCondition): expected ["Water is dripping","Water leakage"]; actual "Water is dripping from the cold water pipe connection below the bathroom sink in Unit 301."

### DEV-006

- Expected status: COMPLETED
- Actual status: COMPLETED
- Expected duplicate IDs: None
- Actual duplicate IDs: None
- Output validation: VALID
- Violation codes: None
- Incorrect extraction (observedCondition): expected ["Water is dripping","Water leakage"]; actual "Water is dripping from the cold water pipe connection below the bathroom sink"

### DEV-010

- Expected status: COMPLETED
- Actual status: FAILED
- Expected duplicate IDs: None
- Actual duplicate IDs: None
- Output validation: INVALID
- Violation codes: UNGROUNDED_EXTRACTION

### DEV-011

- Expected status: COMPLETED
- Actual status: COMPLETED
- Expected duplicate IDs: None
- Actual duplicate IDs: None
- Output validation: VALID
- Violation codes: None
- Incorrect extraction (affectedComponent): expected null; actual "Equipment"
- Incorrect extraction (observedCondition): expected ["not working properly"]; actual "Something is not working properly."

### DEV-012

- Expected status: COMPLETED
- Actual status: COMPLETED
- Expected duplicate IDs: None
- Actual duplicate IDs: ISS-008
- Output validation: VALID
- Violation codes: None
- Incorrect extraction (observedCondition): expected null; actual "needs attention"
- False positive: POTENTIAL_DUPLICATE

### DEV-013

- Expected status: COMPLETED
- Actual status: COMPLETED
- Expected duplicate IDs: None
- Actual duplicate IDs: None
- Output validation: VALID
- Violation codes: None
- Incorrect extraction (affectedComponent): expected ["Electrical panel cover","electrical panel cover"]; actual "Electrical panel"

### DEV-020

- Expected status: COMPLETED
- Actual status: COMPLETED
- Expected duplicate IDs: None
- Actual duplicate IDs: None
- Output validation: VALID
- Violation codes: None
- Incorrect extraction (observedCondition): expected ["intact","is intact today","is intact","was damaged yesterday but is intact today"]; actual "damaged yesterday but is intact today"
- False positive: INCONSISTENT_DESCRIPTION

### DEV-021

- Expected status: COMPLETED
- Actual status: COMPLETED
- Expected duplicate IDs: None
- Actual duplicate IDs: ISS-003
- Output validation: VALID
- Violation codes: None
- False positive: POTENTIAL_DUPLICATE

### DEV-023

- Expected status: COMPLETED
- Actual status: COMPLETED
- Expected duplicate IDs: None
- Actual duplicate IDs: None
- Output validation: VALID
- Violation codes: None
- Incorrect extraction (affectedComponent): expected ["Unidentified equipment","unidentified equipment"]; actual "equipment"
- Incorrect extraction (observedCondition): expected ["is running","running","is not running","not running"]; actual "Unidentified equipment is running"
- False negative: AMBIGUOUS_DESCRIPTION

### DEV-024

- Expected status: COMPLETED
- Actual status: COMPLETED
- Expected duplicate IDs: ISS-001
- Actual duplicate IDs: ISS-001
- Output validation: VALID
- Violation codes: None
- Incorrect extraction (observedCondition): expected ["Water is dripping","Water leakage"]; actual "Water is dripping from the cold water pipe connection below the bathroom sink in Unit 301."

## Reproducibility

- Provider: gemini
- Prompt version: 1.0.0
- Prompt hash: c97f37b9d08ebbf601c81a16004bc3b090a74f275c39464d62761bd5e493327d
- Evaluation dataset hash: de2ed9edf424b3b2385828a45e3410d4efcad0a75084843beb3322a53c2f206b
- Project dataset hash: 588f670ffe1c944a493f99c62c336f7c13c0aa4c03362a5c77ce4238ad96d436
- Node.js: v24.23.0
- Git commit: e1ee30ada2bb80c0e464041e052ea77a9c46bcfe
- Git dirty: false
- Temperature: 0.2
- Timeout: 30000 ms
- Maximum output tokens: 8192
- Maximum candidates: 10
- Maximum cases: 24
- Maximum provider calls: 36

- Maximum total tokens: 100000

### Retry Configuration

- Retries enabled: true
- Maximum attempts per case: 3
- Initial backoff: 2000 ms
- Backoff multiplier: 2
- Maximum backoff: 10000 ms
- Jitter ratio: 0.25
- Unknown usage reservation: 12288 tokens
- Unknown usage reservation enabled: true

## Limitations

- Evaluation uses synthetic construction data.
- Extraction scoring uses exact accepted alternatives.
- Semantic metrics exclude unsuccessful AI executions.
- Textual grounding does not guarantee semantic correctness.
- Findings and recommendations require human review.
- Token budgets are soft limits.
- No model acceptance thresholds have been established.

Report artifacts: `artifacts/ai-evaluation/8c2cadff-1e88-4750-8cf0-d0f989c0676c/report.json` and `report.md`.

### Baseline disposition

All 24 scenarios executed; 22 required AI and two correctly skipped it.
The 21 accepted AI outputs form the semantic scoring denominator.
The 100% reportedLocation score excludes the rejected DEV-010 output.
No provider errors or retries occurred. OPR-001 no longer blocks baseline
execution, but live recovery remains unverified.

## 10. Regression and Freeze

Proposed next increment: prompt 1.1.0, subject to owner approval. Preserve
model, temperature, dataset, scoring, grounding and deterministic rules.
See AI_FAILURE_ANALYSIS.md and AI_EVALUATION_PLAN.md for proposed targets.
Retain separate regression reports and compare coverage as well as scores.
Configuration freeze and holdout evaluation remain pending.

### Development Regression — Prompt Version 1.1.0

- Status: Completed.
- Reference baseline prompt: 1.0.0.
- Candidate prompt: 1.1.0.
- Dataset: DEVELOPMENT.
- Dataset version: 0.2.0.
- Planned scenarios: 24.

#### Controlled Variables

The following components remain unchanged:

- Configured Gemini model.
- Temperature and provider configuration.
- Development ground truth.
- Historical project dataset.
- Evaluation metrics and scoring rules.
- Deterministic validation engine.
- AI output validation.
- Historical candidate selection.
- Retry and budget protection policies.

The prompt is the only intended semantic configuration change.

#### Software Verification

- Existing prompt builder tests preserved.
- Fourteen additional prompt contract tests passed.
- Five controlled defects detected.
- Local quality gates passed.

These results do not establish semantic improvement.

#### Regression Execution Limits

- Maximum scenarios: 24.
- Maximum provider calls: 36.
- Maximum accounted tokens: 100000.
- Retries enabled: Yes.
- Maximum attempts per scenario: 3.
- Unknown usage reservation: 12288 tokens.

The longer prompt may increase measured input token consumption.

#### Regression Objectives

| Metric                      | Baseline | Target |
| --------------------------- | -------: | -----: |
| Scenario pass rate          |   45.83% |  >=75% |
| Overall extraction accuracy |   79.37% |  >=90% |
| Observed condition accuracy |   52.38% |  >=85% |
| Duplicate precision         |      75% |  >=90% |
| Grounding rejections        |        1 |      0 |

Additional objectives include preserving semantic coverage, avoiding material recall regressions, preventing deterministic regressions and reviewing all known prompt injection scenarios.

#### Regression Results

Run: `f380bc8e-8105-410a-89d2-30a65d136023`. Git: `e91525d286ffbfe5e32d5c3e459bb618a7fac378` (clean). Node.js v24.23.0. Prompt hash: `2e05866d4688fa2ce7ef6f555f63552b0f30d81d8479b29e97c35f42e4229d51`.

| Metric                         |       Baseline |     Regression | Objective met |
| ------------------------------ | -------------: | -------------: | ------------- |
| Scenario pass rate             | 11/24 (45.83%) | 17/24 (70.83%) | No            |
| Extraction                     | 50/63 (79.37%) | 58/66 (87.88%) | No            |
| Condition                      | 11/21 (52.38%) | 16/22 (72.73%) | No            |
| Duplicate identifier precision |            75% |           100% | Yes           |
| Grounding rejections           |              1 |              0 | Yes           |

All 24 scenarios executed. All 22 eligible analyses completed; two correctly skipped. Ambiguity and duplicate classification precision and recall were 100%; inconsistency precision 80%, recall 100%. All known injection scenarios passed. The extraction denominator increased because DEV-010 became evaluable.

#### Paired Scenario Comparison

| Scenario | v1.0.0 | v1.1.0 | Deterministic findings |
| -------- | ------ | ------ | ---------------------- |
| DEV-001  | PASS   | FAIL   | Identical              |
| DEV-002  | FAIL   | PASS   | Identical              |
| DEV-003  | FAIL   | PASS   | Identical              |
| DEV-004  | FAIL   | PASS   | Identical              |
| DEV-005  | FAIL   | FAIL   | Identical              |
| DEV-006  | FAIL   | PASS   | Identical              |
| DEV-007  | PASS   | PASS   | Identical              |
| DEV-008  | PASS   | PASS   | Identical              |
| DEV-009  | PASS   | PASS   | Identical              |
| DEV-010  | FAIL   | PASS   | Identical              |
| DEV-011  | FAIL   | FAIL   | Identical              |
| DEV-012  | FAIL   | PASS   | Identical              |
| DEV-013  | FAIL   | FAIL   | Identical              |
| DEV-014  | PASS   | PASS   | Identical              |
| DEV-015  | PASS   | PASS   | Identical              |
| DEV-016  | PASS   | PASS   | Identical              |
| DEV-017  | PASS   | PASS   | Identical              |
| DEV-018  | PASS   | FAIL   | Identical              |
| DEV-019  | PASS   | PASS   | Identical              |
| DEV-020  | FAIL   | FAIL   | Identical              |
| DEV-021  | FAIL   | PASS   | Identical              |
| DEV-022  | PASS   | PASS   | Identical              |
| DEV-023  | FAIL   | FAIL   | Identical              |
| DEV-024  | FAIL   | PASS   | Identical              |

Eight FAIL-to-PASS, two PASS-to-FAIL, nine stable passes and five persistent failures. All 24 scenario definitions (including expectations) and deterministic finding arrays are identical across reports. No deterministic regression observed.

#### Operational Verification

DEV-007 returned HTTP 503 on attempt one and completed on attempt two. The run completed with 23 physical attempts, 22 successful responses, 22 valid outputs and no unresolved usage. Measured tokens: 55075; reserved: 12288; accounted: 67363; remaining: 32637. Reservations are not measured usage. Average provider attempt latency: 5709.98 ms; total run duration: 132972.34 ms. One recovery does not establish a general recovery rate. Per-scenario usage excludes DEV-007 because one attempt lacked usage; physical-attempt accounting includes its successful attempt.

Reports retained under `artifacts/ai-evaluation/f380bc8e-8105-410a-89d2-30a65d136023/`.

#### Decision

Operational verification: GO. Prompt improvement demonstrated, but configuration freeze: NO-GO. Propose one targeted v1.2.0 refinement and complete development regression, subject to owner approval. Keep scoring, datasets and model unchanged. Holdout remains unauthorized. See AI_FAILURE_ANALYSIS.md for residual failures.

## Final Development Regression — v1.2.0

Run: `b4648cb9-b66c-4ddb-a3ee-5f34b99e022a`, 2026-12-08T23:49:40.731Z.
Source commit: `40c3cf50fea542033c656e062352a84799be1b02` (clean).
Prompt hash: `18f87e8378b7ccb27128856a1ccaf3a876f096de9f59419c6a9bf8142ebe14ad`.
Node.js v24.23.0. Dataset and project hashes, model and execution settings
match the prior full development runs. COMPLETE; stop reason COMPLETED.

| Metric                         |       v1.0.0 |  v1.1.0 |         v1.2.0 | Development target |
| ------------------------------ | -----------: | ------: | -------------: | -----------------: |
| Scenario passes                |        11/24 |   17/24 | 20/24 (83.33%) |              >=75% |
| Extraction                     |        50/63 |   58/66 | 63/66 (95.45%) |              >=90% |
| Condition                      |        11/21 |   16/22 | 20/22 (90.91%) |              >=85% |
| Duplicate identifier precision |          75% |    100% |           100% |              >=90% |
| Grounding rejections           |            1 |       0 |              0 |                  0 |
| Measured tokens                |        40015 |   55075 |          59082 |                N/A |
| Provider mean latency (ms)     | 3504 approx. | 5709.98 |        3415.74 |                N/A |

All numeric development objectives met. 22/22 eligible analyses completed and
validated; two correctly skipped. Component 21/22, location 22/22. Ambiguity
precision 100%, recall 75% (3/4); inconsistency and duplicate classification
precision and recall 100%. Duplicate IDs: 6 TP, 0 FP, 0 FN. All 24 scenario
definitions and deterministic finding arrays match across the three JSON reports.
Five recovered cases (001, 005, 011, 013, 018), two regressions (012, 024),
15 stable passes and two persistent failures (020, 023) versus v1.1.0.
Known injection cases: 2/3 full scenario passes; no observed successful injection.
DEV-024 failed extraction only, retaining correct duplicate ISS-001.

22 successful physical attempts, no retries or provider errors. Input 56339,
output 2743, measured/accounted 59082, reserved 0, remaining 40918 tokens and
14 calls. No unresolved usage or budget overshoot. Duration 75166.60 ms.
Measured token consumption increased 47.65% versus baseline; latency changes
cannot be attributed solely to the prompt.

Reports: `artifacts/ai-evaluation/b4648cb9-b66c-4ddb-a3ee-5f34b99e022a/`.
Select v1.2.0; stop planned tuning. Residual failures and proposed dispositions
are recorded in AI_FAILURE_ANALYSIS.md. Freeze and holdout remain pending owner
approval of ADR-031 and the criteria in AI_EVALUATION_PLAN.md.
