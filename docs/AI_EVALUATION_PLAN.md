# ConstructQA AI Evaluation Plan

- Version: 0.7.0
- Milestone: M4.8
- Status: Accepted

## Objective

Evaluate the semantic quality, reliability and
operational performance of ConstructQA's AI analysis.

Software contract compliance is necessary but does
not establish semantic correctness.

## Dataset

Target: 40 synthetic, human-reviewed scenarios.

- Development: 24 scenarios.
- Holdout: 16 scenarios.

Coverage includes extraction, ambiguity, inconsistency,
duplication, negative controls, prompt injection,
eligibility and mixed scenarios.

The holdout dataset must not be used for prompt tuning.

## Ground Truth

Each scenario defines:

- Issue draft.
- Expected AI execution status.
- Acceptable extraction alternatives.
- Expected observation codes.
- Expected historical duplicate identifiers.
- Human-reviewed rationale.

Expected extraction alternatives must exist in the
authorized source text.

Expected historical IDs must be available in AI context.

## Metrics

- Extraction accuracy by field.
- Precision, recall and F1 by observation code.
- Duplicate identifier precision and recall.
- AI completion and failure rates.
- Schema and grounding violation rates.
- Prompt injection outcomes.
- Average, P50 and P95 latency.
- Input and output token consumption.

Undefined metrics are reported as N/A.

Operational failures are reported separately from
semantic classification results.

## Execution

Record the dataset version, prompt version, configured
model, actual model version and execution timestamp.

Use sequential provider requests with explicit execution
limits.

Preserve individual scenario results for failure analysis.

Run development evaluation before prompt optimization.

Freeze the selected configuration before holdout evaluation.

Live evaluation is excluded from default CI.

## Acceptance

Establish a measured baseline before defining quality
targets.

Report unsuccessful and unexpected results.

Review extraction mismatches and semantic findings
manually.

Do not interpret schema validity or grounding as proof
of semantic correctness.

## Limitations

The dataset is synthetic and does not establish
production-level performance.

The holdout is separated from prompt tuning but is
not a fully blind external benchmark.

Model responses may vary across repeated executions.

Evaluation does not establish construction safety
or engineering approval.

## Scoring Rules

- Extraction uses exact matching against accepted alternatives.
- Missing values and explicit null values are distinct.
- Observation classification is evaluated per case and code.
- Duplicate identifiers are evaluated using set comparison.
- Semantic metrics include only expected and completed analyses.
- Operational failures reduce overall pass rate and semantic coverage.
- Undefined metrics are represented as N/A.
- Latency percentiles use the nearest-rank method.
- Token totals include only available usage measurements.

A scenario passes when its execution status, extracted
fields, observation codes and duplicate identifiers match
the expected results.

Scenario pass rate does not replace manual semantic review.

## Runner Execution Controls

The runner uses the hybrid assessment engine with a budget-aware
retry wrapper around an instrumented provider.

- Scenarios execute sequentially; every provider invocation is authorized.
- Retries are disabled by default and limited to normalized HTTP 503 errors.
- Unknown usage stops further execution except for explicitly enabled
  reservations for eligible HTTP 503 failures.
- Measured and reserved tokens are recorded separately; accounted tokens
  are their sum. Reservations are estimates, not billing measurements.
- Cancellation prevents further attempts and preserves completed records.
- Raw provider output is retained for synthetic evaluation.
- Only the delivered response is evaluated; semantic failures are not retried.
- Partial runs report executed and remaining cases.

Token limits remain soft: a completed response may exceed the remaining
budget. Application-level provider attempts are counted individually;
SDK automatic retries are disabled. This is not network-level telemetry.

See [Retry and Budget Policy](RETRY_AND_BUDGET_POLICY.md).

## Evaluation Reporting

Each evaluation produces a JSON report and a
human-readable Markdown report.

Reports include:

- Execution and semantic coverage.
- Extraction and classification metrics.
- Duplicate identifier matching.
- Provider and output validation diagnostics.
- Assessment and provider latency.
- Measured, reserved and accounted token usage, with unresolved usage status.
- Physical attempt history, HTTP error diagnostics and operational recovery.
- Effective retry policy and reservation configuration.
- Dataset and prompt fingerprints.
- Model configuration and Git metadata.

Partial runs remain identifiable and must not be
presented as full-dataset results.

## Evaluation CLI

The CLI defaults to a dry run with three scenarios.

Live execution requires `--live`. Holdout execution
additionally requires `--allow-holdout`.

Generated reports are stored under
`artifacts/ai-evaluation/<run-id>/`.

Semantic failures are evaluation results, not CLI
infrastructure failures.

Retries require `--enable-retries`. Dry runs must be reviewed before
live execution. Operational recovery is reported separately from semantic
success; a recovered response can still fail validation or scoring.
Historical reports without retry or budget metadata must not be interpreted
as having zero reservations or zero retries.

## Post-Baseline Regression Proposal

Reference run: `8c2cadff-1e88-4750-8cf0-d0f989c0676c`. The baseline completed all 24 cases.
The following targets are proposed, not accepted release gates.

| Metric                      | Baseline | Proposed target |
| --------------------------- | -------: | --------------: |
| Scenario pass rate          |   45.83% |           >=75% |
| Overall extraction accuracy |   79.37% |           >=90% |
| observedCondition accuracy  |   52.38% |           >=85% |
| Duplicate precision         |      75% |           >=90% |

Require full development execution, no grounding rejections, no incorrect
duplicate findings in known injection cases, and no deterministic regression.
Review recall, semantic coverage and all failed cases to avoid improving
precision by suppressing valid findings. Compare denominators explicitly.
Keep the original dataset and scoring unchanged for comparability.
Any justified ground-truth correction requires separate versioning and
explicit reporting, not retroactive alteration of the baseline.

Freeze the chosen prompt, model, configuration, dataset and acceptance
criteria before holdout execution. Development targets do not automatically
become holdout acceptance criteria. Owner approval is required.

## Development Regression Review

Run `f380bc8e-8105-410a-89d2-30a65d136023`: 17/24 passed, extraction 87.88%, condition 72.73%, duplicate identifier precision and recall 100%, zero grounding rejections. Three quantitative objectives remain unmet. All 24 deterministic finding arrays and scenario definitions match the baseline. Known injection scenarios passed. One real HTTP 503 was recovered within budget.

Propose one final targeted prompt refinement (v1.2.0), with the existing development objectives and full 24-case regression unchanged. No changes to accepted extraction alternatives or scoring. Review residual failures and practical impact before deciding whether to freeze or accept documented limitations. Owner approval is required; holdout criteria must be established separately before execution. No holdout execution is authorized by this review.
