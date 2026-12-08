# Retry and Budget Policy

- Project: ConstructQA
- Version: 1.0.0
- Milestone: M4.8.6b
- Status: Implemented; live verification pending

## Scope

Applies to sequential AI evaluation, not the public assessment API.
See ADR-028 and the requirements traceability matrix.

## Effective Defaults

| Parameter                     | Default      | CLI option                    |
| ----------------------------- | ------------ | ----------------------------- |
| Retry enabled                 | false        | `--enable-retries`            |
| Maximum attempts per scenario | 3            | `--max-attempts`              |
| Initial delay                 | 2000 ms      | `--initial-delay-ms`          |
| Multiplier                    | 2            | `--backoff-multiplier`        |
| Maximum delay                 | 10000 ms     | `--max-delay-ms`              |
| Jitter ratio                  | 0.25         | `--jitter-ratio`              |
| Unknown usage reservation     | 12288 tokens | `--unknown-usage-reservation` |

## Retry Rules

Only AIProviderError with SERVICE_UNAVAILABLE and HTTP status 503 is
retryable. Maximum attempts include the initial request. Authentication,
rate limits, timeouts, connectivity errors, cancellation and other failures
are not retried. Schema, grounding and semantic failures are not retried.
SDK retry attempts are set to one. Each application-level provider attempt
is recorded separately.

Backoff uses capped exponential delay with bounded symmetric jitter and
an abortable wait. Default retry delays are nominally 2 and 4 seconds,
with ranges of 1.5–2.5 and 3–5 seconds respectively. Cancellation is checked
before subsequent attempts. Authorization is checked before backoff and
again before the provider invocation.

## Budget Rules

- Each authorized attempt consumes one provider-call slot.
- Valid measured usage contributes input plus output tokens.
- With retries enabled, an eligible HTTP 503 failure without valid usage
  reserves the configured estimate. Other unknown usage remains unresolved.
- Accounted tokens equal measured tokens plus reserved tokens.
- Unresolved usage prevents further attempts.
- With reservation enabled, remaining tokens must cover the reservation
  before any attempt, including the initial one.
- Token limits are soft: actual response usage can exceed the remaining budget.
- Reservations are conservative planning estimates, not measured consumption,
  guaranteed upper bounds or billing records.

The default reservation combines the configured 8192 output-token allowance
with an estimated 4096 input tokens. Actual input size may vary.

## Reporting and Evaluation

Record every attempt, sanitized error code and HTTP status when available,
measured usage, reservations, budget snapshot and effective configuration.
Do not treat unavailable historical metadata as zero. Recovery means a
response was delivered after multiple attempts, even if validation or semantic
scoring subsequently fails. Denied retries do not count as provider attempts.
Discarded responses do not establish recovery. Deterministic findings survive
AI failures. A completed run may contain failed scenarios.

## Execution Authorization

Dry runs do not call the provider. Live execution requires `--live` and
holdout additionally requires `--allow-holdout`. No live evaluation in default CI.
Review runtime, effective configuration and budget before authorizing execution.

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

## Limitations

Simulated responses establish application behavior, not actual Gemini
availability, billing or live recovery effectiveness. OPR-001 remains open.
No model, prompt or ground truth changes are justified by this increment.
