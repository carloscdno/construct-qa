# ConstructQA AI Evaluation Plan

- Version: 0.4.0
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

The runner uses the existing hybrid assessment engine
with an instrumented AI provider.

- Scenarios execute sequentially.
- Case and provider call limits restrict execution.
- Token limits are checked between scenarios.
- Unknown token usage stops further execution.
- Cancellation preserves completed scenario records.
- Raw provider output is retained for synthetic evaluation.
- Provider and assessment latency are measured separately.
- Partial runs report executed and remaining cases.

Token limits are soft limits and may be exceeded by
the final provider response.

Provider call counts represent application-level calls,
not necessarily individual network attempts.

## Evaluation Reporting

Each evaluation produces a JSON report and a
human-readable Markdown report.

Reports include:

- Execution and semantic coverage.
- Extraction and classification metrics.
- Duplicate identifier matching.
- Provider and output validation diagnostics.
- Assessment and provider latency.
- Measured token usage.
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
