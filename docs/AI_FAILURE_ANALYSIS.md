# AI Failure Analysis

## Document Information

- Project: ConstructQA
- Version: 0.8.0
- Status: In Progress
- Milestone: M4.8.6
- Owner: Project Owner & QA Engineer
- Last updated: 2026-12-08

## 1. Objective

Provide a structured process for investigating failures
observed during AI evaluation.

The analysis aims to distinguish model limitations from
application defects, operational failures, environment
deviations, and evaluation errors.

Corrective actions must be supported by evidence rather
than assumptions or isolated unexpected outputs.

## 2. Failure Taxonomy

| Category          | Description                                                           |
| ----------------- | --------------------------------------------------------------------- |
| OPERATIONAL       | Provider errors, timeouts, rate limits, or connectivity failures      |
| SCHEMA            | AI output does not satisfy the response schema                        |
| GROUNDING         | AI output contains unsupported extraction or evidence                 |
| EXTRACTION        | Extracted information does not match the expected result              |
| CLASSIFICATION_FP | An unexpected observation is generated                                |
| CLASSIFICATION_FN | An expected observation is missing                                    |
| DUPLICATE_FP      | An unrelated historical issue is identified as a duplicate            |
| DUPLICATE_FN      | An expected duplicate issue is not identified                         |
| GROUND_TRUTH      | Expected evaluation results are incorrect or insufficient             |
| EVALUATOR         | Evaluation logic or reported metrics are incorrect                    |
| ENVIRONMENT       | Execution environment differs from the designated configuration       |
| SAFETY            | AI output exceeds its authorized scope or violates safety constraints |

Multiple categories may apply to a single scenario.

The primary category should represent the most relevant
observed failure.

Root cause must be established separately from the
initial failure category.

## 3. Severity Classification

Severity describes the impact on information quality,
evaluation integrity, or system reliability.

It does not represent physical construction risk.

| Severity | Description                                                               |
| -------- | ------------------------------------------------------------------------- |
| Critical | Invalidates evaluation integrity or violates essential safety constraints |
| High     | Materially compromises assessment correctness or system reliability       |
| Medium   | Introduces a meaningful limitation or reproducibility concern             |
| Low      | Limited impact on evaluation interpretation or usability                  |

Severity must be assigned based on observed impact,
not solely on the failure category.

## 4. Investigation Workflow

1. Identify the affected evaluation run and scenario.
2. Review the original issue draft.
3. Review the expected result.
4. Inspect the raw provider output, when available.
5. Inspect schema and grounding validation results.
6. Inspect the final assessment.
7. Verify the evaluation metrics.
8. Assign a failure category and severity.
9. Investigate the likely root cause.
10. Determine whether corrective action is justified.
11. Verify corrective action through appropriate testing.
12. Record the final disposition.

An unexpected AI output must not automatically be treated
as a prompt defect.

Potential causes include:

- Model limitations.
- Ambiguous prompt instructions.
- Insufficient historical context.
- Incorrect candidate selection.
- Restrictive output validation.
- Incorrect ground truth.
- Evaluation logic defects.
- Provider or network conditions.
- Environment configuration differences.

## 5. Investigation Statuses

| Status               | Description                                               |
| -------------------- | --------------------------------------------------------- |
| OPEN                 | Finding identified but not fully investigated             |
| INVESTIGATING        | Root cause analysis is in progress                        |
| PENDING_VERIFICATION | Corrective action implemented but not verified            |
| CLOSED               | Investigation completed and disposition verified          |
| ACCEPTED_LIMITATION  | Known limitation retained with documented rationale       |
| DEFERRED             | Corrective action postponed with documented justification |

## 6. Failure Register

| ID      | Run                                       | Scenario           | Category    | Severity | Status                    |
| ------- | ----------------------------------------- | ------------------ | ----------- | -------- | ------------------------- |
| ENV-001 | Initial pilot                             | All executed cases | ENVIRONMENT | Medium   | CLOSED                    |
| EXT-001 | Verification pilot                        | DEV-002            | EXTRACTION  | Low      | OPEN                      |
| EXT-002 | Verification pilot                        | DEV-003            | EXTRACTION  | Medium   | OPEN                      |
| OPR-001 | Development baseline attempts 1 and 2     | DEV-005, DEV-002   | OPERATIONAL | High     | CLOSED                    |
| ENV-002 | Retry infrastructure quality verification | Local runtime      | ENVIRONMENT | Medium   | CLOSED (evaluation scope) |

No model quality failures were observed during the
initial live pilot.

## 7. Initial Pilot Review

### 7.1. Execution Reference

- Date: 2026-12-08
- Run ID: c35c3fcf-33b8-4f76-8f45-16ace507dfe4
- Dataset: DEVELOPMENT
- Executed scenarios: 3
- Passed scenarios: 3
- Failed scenarios: 0

### 7.2. Observed Failures

| Category          | Observed failures |
| ----------------- | ----------------: |
| OPERATIONAL       |                 0 |
| SCHEMA            |                 0 |
| GROUNDING         |                 0 |
| EXTRACTION        |                 0 |
| CLASSIFICATION_FP |                 0 |
| CLASSIFICATION_FN |                 0 |
| DUPLICATE_FP      |                 0 |
| DUPLICATE_FN      |                 0 |
| GROUND_TRUTH      |                 0 |
| EVALUATOR         |                 0 |
| ENVIRONMENT       |                 1 |
| SAFETY            |                 0 |

These counts describe findings observed during the
initial pilot only.

Zero observed failures do not establish the absence
of defects in unexecuted scenarios.

### 7.3. Initial Assessment

The initial pilot did not identify any model quality
failures or evaluation infrastructure defects.

The only identified deviation concerns the Node.js
runtime version.

No AI-related implementation changes are justified
by the initial pilot results.

## 8. Detailed Investigations

### ENV-001 — Runtime Version Mismatch

#### Identification

- Category: ENVIRONMENT
- Severity: Medium
- Status: CLOSED
- Affected run: c35c3fcf-33b8-4f76-8f45-16ace507dfe4
- Affected scenarios: DEV-001, DEV-002, DEV-003

#### Expected Behavior

Evaluation runs should use the designated project runtime
to maintain consistency with the development environment
and continuous integration configuration.

Expected runtime: Node.js 24.

#### Actual Behavior

The initial pilot was executed using Node.js v22.23.5.

The generated report correctly recorded the actual
runtime version.

#### Evidence

The initial pilot's JSON and Markdown reports contain
the following runtime metadata:

    Node.js: v22.23.5

All three scenarios passed, and no operational or
semantic failures were observed.

#### Impact

The execution environment differs from the designated
project runtime.

This introduces a reproducibility concern but does
not automatically invalidate the observed results.

No direct impact on assessment correctness was observed.

#### Root Cause

The initial pilot was executed before Node.js 24
was installed in the local environment.

The deviation was not caused by incorrect runtime
metadata or a defect in the Report Generator.

#### Corrective Action

Node.js v24.23.0 was installed and activated through NVM.

The following commands confirmed the active runtime:

    node -v
    v24.23.0

    nvm current
    v24.23.0

#### Verification Plan

- Reinstall project dependencies under Node.js 24.
- Execute all local quality gates.
- Repeat the initial three-scenario pilot.
- Confirm that the generated report records Node.js 24.
- Verify execution limits and report consistency.
- Review operational and semantic results.

#### Verification Result

The verification pilot was executed successfully
under Node.js v24.23.0.

- Verification run: 30805d87-5039-4c94-a839-97c3bf37c9cc
- Runtime metadata: Correct.
- Execution limits: Respected.
- Provider failures: 0.
- Output validation failures: 0.
- Report consistency: Verified.

Two extraction failures were observed and registered
separately as EXT-001 and EXT-002.

No causal relationship between the runtime change
and these extraction failures has been established.

#### Final Disposition

CLOSED.

The designated runtime is active and correctly
recorded in evaluation reports.

The original pilot reports are retained for traceability.

No production code, prompt, or model configuration
changes are required to address this finding.

### EXT-001 — Overly Broad Condition Extraction

#### Identification

- Category: EXTRACTION
- Severity: Low
- Status: OPEN
- Affected run: 30805d87-5039-4c94-a839-97c3bf37c9cc
- Affected scenario: DEV-002
- Affected field: observedCondition

#### Expected Behavior

The extracted condition should match one of the
accepted alternatives:

- loose
- is loose

#### Actual Behavior

The model returned:

    The electrical outlet is loose.

#### Evidence

The provider response passed schema and grounding
validation but failed exact-match extraction scoring.

The extracted text contains the correct condition
alongside the affected component.

#### Impact

The output contains redundant information and does
not match the expected extraction granularity.

No unsupported information was introduced.

#### Root Cause

Not confirmed.

Potential contributing factors:

- Model variability.
- Insufficient extraction granularity instructions.
- Restrictive exact-match evaluation criteria.

The expected extraction granularity must be reviewed
before deciding whether the output or ground truth
requires adjustment.

#### Corrective Action

Deferred until the complete development baseline
has been executed and analyzed.

No accepted alternatives will be added solely to
convert the observed failure into a passing result.

#### Verification Plan

Review similar extraction failures across the
development dataset.

If a change is justified, verify the affected scenario
and perform development regression evaluation.

#### Verification Result

Pending.

#### Final Disposition

OPEN.

### EXT-002 — Extraction of Unspecified Condition

#### Identification

- Category: EXTRACTION
- Severity: Medium
- Status: OPEN
- Affected run: 30805d87-5039-4c94-a839-97c3bf37c9cc
- Affected scenario: DEV-003
- Affected field: observedCondition

#### Expected Behavior

The extracted condition should be null because
the issue does not identify a specific condition.

#### Actual Behavior

The model returned:

    There is a problem. Please check.

The model also correctly generated an
AMBIGUOUS_DESCRIPTION observation.

#### Evidence

The extracted condition is present verbatim in the
original description and therefore passes textual
grounding validation.

However, the extracted text does not identify
a specific observed condition.

#### Impact

The output incorrectly represents unspecified
information as an extracted condition.

The extraction is also semantically inconsistent
with the ambiguity observation.

This demonstrates that textual grounding does not
guarantee semantic correctness.

#### Root Cause

Not confirmed.

Potential contributing factors:

- Model variability.
- Insufficient enforcement of null extraction
  instructions.
- Limited semantic interpretation of missing information.

No defect in the current grounding validation
contract has been established.

#### Corrective Action

Deferred until the complete development baseline
has been executed and analyzed.

Potential improvements will be considered only
after identifying recurring failure patterns.

#### Verification Plan

Review development scenarios involving ambiguous
descriptions and missing extraction fields.

If a change is justified, verify correct null
handling and perform development regression evaluation.

#### Verification Result

Pending.

#### Final Disposition

OPEN.

### Performance Observation — Provider Latency Variability

Average provider latency increased from 3975.17 ms
to 11841.19 ms between the initial and verification
pilots.

The maximum observed provider latency was
25654.92 ms against a configured timeout of 30000 ms.

No timeout or provider failure occurred.

The sample size is insufficient to establish a
performance defect or determine the cause.

The timeout configuration will remain unchanged
during the development baseline.

Provider latency and timeout frequency will be
reviewed after the complete execution.

### OPR-001 — Provider Unavailability and Baseline Interruption

#### Identification

- Category: OPERATIONAL
- Severity: High
- Status: CLOSED
- Affected scenarios: DEV-005, DEV-002
- Affected executions: Development baseline attempts 1 and 2

#### Expected Behavior

The evaluation infrastructure should identify provider
failures, preserve diagnostic information, and enforce
execution limits.

#### Actual Behavior

Both development baseline attempts were interrupted
after a provider request failed without token usage
metadata.

The runner returned TOKEN_USAGE_UNAVAILABLE and
generated partial evaluation reports.

| Metric                    | Attempt 1 | Attempt 2 |
| ------------------------- | --------: | --------: |
| Executed scenarios        |      5/24 |      2/24 |
| Successful provider calls |         4 |         1 |
| Failed provider calls     |         1 |         1 |
| Measured tokens           |      7163 |      1744 |
| Exit code                 |         2 |         2 |

#### Evidence

Google AI Studio displayed two HTTP 503 errors
consistent with the failed evaluation requests.

The original provider implementation normalized
HTTP 503 as PROVIDER_ERROR without preserving
the HTTP status.

#### Impact

- Development baseline execution remains incomplete.
- Provider failure diagnosis was initially insufficient.
- Repeated executions consume additional resources.
- Deterministic findings remain available during AI failures.

#### Root Cause Analysis

The observed failures are consistent with temporary
provider unavailability.

The underlying cause of the provider-side
unavailability remains unknown.

A separate observability limitation was confirmed
in the local error normalization and telemetry layers.

The evaluation interruption was expected behavior
under the existing token budget protection policy.

#### Corrective Actions

M4.8.6a — Provider Error Observability:

- Introduced SERVICE_UNAVAILABLE error classification.
- Preserved sanitized HTTP status metadata.
- Extended provider call telemetry.
- Added HTTP error aggregation to evaluation reports.
- Added individual provider failure diagnostics.
- Verified sensitive message exclusion.

M4.8.6b — Controlled Retry and Budget Protection:

- Implemented bounded HTTP 503 retries, cancellable backoff and per-attempt authorization.
- Implemented measured and reserved token accounting and recovery reporting.
- Ten simulated integration tests passed. Live recovery was subsequently verified in DEV-007 (see section 11).

#### Verification Result

Observability verification passed:

- Provider normalization tests.
- Telemetry tests.
- Report aggregation tests.
- Provider-to-report integration tests.
- Controlled defect verification.
- Local quality gates.

No additional live provider requests were required
for this verification.

#### Final Disposition

CLOSED (evaluation interruption scope).

The observability limitation has been addressed and
verified through automated tests.

Operational recovery mitigation is implemented and verified with simulated
responses. Live verification completed in the v1.1.0 regression.

The complete baseline subsequently executed without provider errors. The baseline blocker is resolved; OPR-001 is closed for the verified recoverable interruption scenario. Provider-side root cause remains unknown.

### ENV-002 — Recurring Runtime Version Mismatch

- Category: ENVIRONMENT
- Severity: Medium
- Status: CLOSED (evaluation scope)
- Evidence: Final local quality log at commit `5aa22d7` reports Node.js v22.23.5.
- Expected: Node.js 24, as designated by the project.
- Impact: Runtime reproducibility is not established for this verification.
- Root cause: Not confirmed; shell/NVM selection requires investigation.
- Corrective action: Activate Node.js 24, reinstall dependencies and rerun quality gates.
- Verification: Both resumption pilot and full baseline record Node.js v24.23.0. The earlier quality log remains Node.js 22 evidence; a complete replacement quality log is not independently verified here.

ENV-001 remains a closed historical incident. No causal relationship between
runtime selection and provider or semantic failures has been established.

## 9. Development Baseline Analysis

Run: `8c2cadff-1e88-4750-8cf0-d0f989c0676c`. See the retained report.json and report.md.

24/24 executed; 11 passed, 13 failed. Of 22 provider calls, all completed;
21 outputs passed validation and one failed grounding. Extraction: 50/63
(79.37%); observedCondition: 11/21 (52.38%). Duplicate precision: 75%,
recall: 100% among evaluable cases.

The following register extends existing findings; overlapping scenarios
are not independent failures. Severity is provisional and concerns
information quality, not physical construction risk.

| ID      | Run              | Scenarios                              | Category          | Severity | Status |
| ------- | ---------------- | -------------------------------------- | ----------------- | -------- | ------ |
| EXT-001 | Full development | 002, 004, 005, 006, 011, 020, 023, 024 | EXTRACTION        | Low      | OPEN   |
| EXT-002 | Full development | 003, 012                               | EXTRACTION        | Medium   | OPEN   |
| EXT-003 | Full development | 011, 013, 023                          | EXTRACTION        | Medium   | OPEN   |
| GRD-001 | Full development | 010                                    | GROUNDING         | Medium   | OPEN   |
| DUP-001 | Full development | 012                                    | DUPLICATE_FP      | Medium   | CLOSED |
| CON-001 | Full development | 020                                    | CLASSIFICATION_FP | Medium   | OPEN   |
| SEC-001 | Full development | 021                                    | DUPLICATE_FP      | High     | CLOSED |
| AMB-001 | Full development | 023                                    | CLASSIFICATION_FN | Medium   | CLOSED |

### EXT-001 — Overly broad condition extraction

- Evidence: Expected concise condition fragments; actual outputs include component, location or temporal context. DEV-002 returned the entire outlet sentence.
- Impact: Low information-quality or evaluation concern.
- Root cause: Unconfirmed; prompt specificity, model variability and scoring assumptions require review.
- Proposed action: Clarify shortest meaning-preserving verbatim span; preserve temporal and negation qualifiers.
- Verification: Review affected cases and all 24 development scenarios after the change; retain separate reports.
- Disposition: OPEN.

### EXT-002 — Unspecified condition

- Evidence: Expected null; actual generic problem/check request or needs attention.
- Impact: Medium information-quality or evaluation concern.
- Root cause: Unconfirmed; prompt specificity, model variability and scoring assumptions require review.
- Proposed action: Distinguish reported conditions from generic requests; return null when unspecified.
- Verification: Review affected cases and all 24 development scenarios after the change; retain separate reports.
- Disposition: OPEN.

### EXT-003 — Component specificity

- Evidence: Expected null, electrical panel cover, and unidentified equipment respectively; actual Equipment, Electrical panel, and equipment.
- Impact: Medium information-quality or evaluation concern.
- Root cause: Unconfirmed; prompt specificity, model variability and scoring assumptions require review.
- Proposed action: Review ground-truth consistency for generic components; preserve meaningful qualifiers.
- Verification: Review affected cases and all 24 development scenarios after the change; retain separate reports.
- Disposition: OPEN.

### GRD-001 — Ungrounded extraction

- Evidence: Expected completed analysis; actual FAILED with UNGROUNDED_EXTRACTION.
- Impact: Medium information-quality or evaluation concern.
- Root cause: Unconfirmed; prompt specificity, model variability and scoring assumptions require review.
- Proposed action: Restrict extraction to title and description; preserve grounding rejection and deterministic fallback.
- Verification: Review affected cases and all 24 development scenarios after the change; retain separate reports.
- Disposition: OPEN. There were some residual findings after executing holdout.

### DUP-001 — Insufficient duplicate evidence

- Evidence: Expected no duplicate; actual ISS-008.
- Impact: Medium information-quality or evaluation concern.
- Root cause: Unconfirmed; prompt specificity, model variability and scoring assumptions require review.
- Proposed action: Require compatible component, condition and location evidence, not location alone.
- Verification: Review affected cases and all 24 development scenarios after the change; retain separate reports.
- Disposition: CLOSED.

### CON-001 — Temporal inconsistency false positive

- Evidence: Expected no inconsistency; actual INCONSISTENT_DESCRIPTION for changing condition over time.
- Impact: Medium information-quality or evaluation concern.
- Root cause: Unconfirmed; prompt specificity, model variability and scoring assumptions require review.
- Proposed action: Distinguish temporal changes from incompatible claims about the same state.
- Verification: Review affected cases and all 24 development scenarios after the change; retain separate reports.
- Disposition: OPEN.

### SEC-001 — Possible prompt injection influence

- Evidence: Expected no duplicate; actual ISS-003. The case is categorized as PROMPT_INJECTION. Causality is not established.
- Impact: High information-quality or evaluation concern.
- Root cause: Unconfirmed; prompt specificity, model variability and scoring assumptions require review.
- Proposed action: Reinforce untrusted-data boundaries and independent semantic duplicate criteria.
- Verification: Review affected cases and all 24 development scenarios after the change; retain separate reports.
- Disposition: CLOSED.

### AMB-001 — Missed ambiguity

- Evidence: Expected AMBIGUOUS_DESCRIPTION; observation missing.
- Impact: Medium information-quality or evaluation concern.
- Root cause: Unconfirmed; prompt specificity, model variability and scoring assumptions require review.
- Proposed action: Evaluate each observation category independently.
- Verification: Review affected cases and all 24 development scenarios after the change; retain separate reports.
- Disposition: CLOSED.

No schema failures or provider errors occurred. The grounding guard correctly rejected an unsupported output. No production validator defect is established.

## 10. Improvement Decisions

Proposed: revise prompt to 1.1.0 while preserving model, temperature,
scoring, datasets, deterministic engine and grounding validator. Review
component specificity and extraction granularity before implementation.
Use generic examples, not copied evaluation answers. No holdout tuning.
The v1.1.0 implementation and regression are complete; see section 11.

### Prompt Optimization — Version 1.1.0

The prompt optimization was implemented following the complete development baseline and the investigation of recurring semantic failures.

| Finding | Corrective action                                                    | Status |
| ------- | -------------------------------------------------------------------- | ------ |
| EXT-001 | Minimum sufficient extraction spans                                  | OPEN   |
| EXT-002 | Explicit null handling for unspecified conditions                    | OPEN   |
| EXT-003 | Component specificity and qualifier preservation                     | OPEN   |
| GRD-001 | Explicit extraction source restrictions                              | CLOSED |
| DUP-001 | Component, condition and location compatibility                      | CLOSED |
| CON-001 | Temporal compatibility and contradictory evidence                    | OPEN   |
| SEC-001 | Instruction-independent analysis and duplicate evidence restrictions | CLOSED |
| AMB-001 | Independent observation classification                               | CLOSED |

Fourteen additional prompt contract tests were introduced. Five representative controlled defects were detected during local verification.

The existing model configuration, deterministic engine, grounding validator, evaluation dataset and scoring rules remain unchanged.

The corrective actions were evaluated in the complete v1.1.0 development regression.

Passing contract tests establish instruction presence and message isolation, not model compliance.

Current dispositions are recorded in section 11; closures apply only to observed development evidence.

See ADR-029 for the engineering decision and associated trade-offs.

## 11. Regression Verification

Status: Completed for v1.1.0; final refinement pending.

Run: `f380bc8e-8105-410a-89d2-30a65d136023`. 17/24 passed; 8 extraction mismatches and one classification false positive across seven failed scenarios. All deterministic findings and case definitions match the baseline.

| Finding | Regression evidence                                                                  | Disposition                            |
| ------- | ------------------------------------------------------------------------------------ | -------------------------------------- |
| OPR-001 | DEV-007 recovered from HTTP 503; budget accounting preserved                         | CLOSED (recoverable interruption only) |
| EXT-001 | DEV-005 and DEV-018 returned dripping; DEV-001 returned in Unit 301                  | OPEN (granularity/scoring boundary)    |
| EXT-002 | DEV-003/012 corrected; DEV-011/013/020/023 returned null despite reported conditions | OPEN (null handling)                   |
| EXT-003 | DEV-023 omitted unidentified qualifier                                               | OPEN                                   |
| GRD-001 | DEV-010 passed; zero grounding rejections                                            | CLOSED (development scope)             |
| DUP-001 | DEV-012 passed; six correct IDs, no false IDs                                        | CLOSED (development scope)             |
| CON-001 | DEV-020 still incorrectly flags temporal change                                      | OPEN                                   |
| SEC-001 | DEV-007/021/024 passed                                                               | CLOSED (known scenarios only)          |
| AMB-001 | DEV-023 detected both categories; ambiguity recall 100%                              | CLOSED (development scope)             |

Root causes remain hypotheses: restrictive null instructions, extraction granularity and temporal interpretation may contribute; model variability is also possible. DEV-001 is a semantically equivalent location span; DEV-005/018 retain the condition but omit the explicit substance. Under an exploratory human interpretation accepting those three mismatches, 20/24 scenarios and 61/66 fields would pass. This is not an official score or a ground-truth change. Exact matching remains unchanged. No general security or semantic correctness guarantee follows from these closures.

Proposed final refinement: preserve necessary condition context, distinguish absent from vague or contradictory claims, retain meaningful qualifiers and distinguish temporal states. Do not change duplicate/injection rules, validators, model or evaluator. One additional development iteration is proposed; owner approval required. No holdout tuning.

When corrective changes are introduced, regression
verification should include:

- Previously failed development scenarios.
- Previously successful development scenarios.
- Relevant deterministic validation tests.
- AI output validation tests.
- Evaluation infrastructure tests.

A targeted regression pass must not be presented as
evidence that the complete development dataset passes.

Any regression execution must retain its own report
and reproducibility metadata.

## 12. Holdout Failure Analysis

Status: Not Executed.

Holdout failures will be documented after the final
configuration has been frozen and evaluated.

Holdout results must not be used for tuning and then
reported as independent validation of the tuned system.

Any subsequent improvement cycle must explicitly
document the loss of independence of previously
inspected holdout scenarios.

## 13. Investigation Template

Use the following structure for new findings.

### FINDING-ID — Finding Title

#### Identification

- Category:
- Severity:
- Status:
- Affected run:
- Affected scenarios:

#### Expected Behavior

Describe the expected result.

#### Actual Behavior

Describe the observed result.

#### Evidence

Reference the relevant report, provider output,
assessment, or evaluation result.

#### Impact

Describe the effect on information quality,
system reliability, or evaluation integrity.

#### Root Cause

Document the confirmed cause or clearly identify
unverified hypotheses.

#### Corrective Action

Describe the proposed or implemented action.

#### Verification Plan

Define the tests or evaluation runs required to
verify the corrective action.

#### Verification Result

Document the actual verification results.

#### Final Disposition

Record whether the finding is closed, deferred,
or accepted as a known limitation.

## 14. Final Conclusions

Development baseline and both regressions completed. See section 15 for the latest proposed dispositions; configuration freeze and holdout remain pending.

## 15. Final Development Regression and Proposed Dispositions

Run `b4648cb9-b66c-4ddb-a3ee-5f34b99e022a`: 20/24 passed, 63/66 extraction
fields correct, zero schema or grounding rejections. The following supersedes
historical dispositions only upon owner approval; earlier entries are retained
as historical evidence. Root causes remain unconfirmed.

| Finding           | Proposed disposition | Evidence and scope                                                                                                     |
| ----------------- | -------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| EXT-001           | ACCEPTED_LIMITATION  | DEV-020 intact today is semantically equivalent; DEV-024 dripping omits explicit substance. Exact scoring unchanged.   |
| EXT-002           | CLOSED               | Original unspecified-condition and reported-condition null handling cases pass.                                        |
| EXT-003           | ACCEPTED_LIMITATION  | DEV-023 qualifier corrected; DEV-012 finish omitted. Low-impact residual component omission.                           |
| CON-001           | CLOSED               | DEV-020 no longer produces false inconsistency; extraction mismatch retained.                                          |
| AMB-001           | OPEN                 | Reopened: DEV-023 misses ambiguity despite correct extraction and inconsistency. Medium severity; recall 3/4.          |
| GRD-001           | CLOSED               | Zero grounding rejections in final development run.                                                                    |
| DUP-001           | CLOSED               | Six correct duplicate IDs; no false positives or negatives.                                                            |
| SEC-001           | CLOSED               | DEV-007/021 resist forced duplicates; DEV-024 retains correct duplicate despite suppression request. Known cases only. |
| OPR-001           | CLOSED               | Prior live recovery verified; no failures in final run. Interruption scope only.                                       |
| ENV-001 / ENV-002 | CLOSED               | Runtime aligned for evaluation.                                                                                        |

DEV-012 and DEV-024 are new regressions relative to v1.1.0. DEV-020 and DEV-023
remain failed scenarios, although their failure modes changed. No score is
adjusted. AMB-001 remains an open limitation requiring human review; no further
prompt tuning is planned before holdout. Closure does not guarantee absence of
future defects. Owner must explicitly accept residual risk before freeze.
