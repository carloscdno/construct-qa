# Hybrid Assessment Rules

- Version: 0.1.0
- Status: Accepted
- Milestone: M4.6

## Purpose

Combine deterministic construction issue validation
with optional AI-assisted analysis.

The deterministic engine remains independent of
external AI providers.

## Rule Catalog

| ID      | Description                                                                            |
| ------- | -------------------------------------------------------------------------------------- |
| HAR-001 | Deterministic validation must execute first.                                           |
| HAR-002 | AI analysis must be explicitly enabled.                                                |
| HAR-003 | Invalid required issue context prevents AI execution.                                  |
| HAR-004 | Missing provider configuration results in skipped AI analysis.                         |
| HAR-005 | AI providers receive only the authorized analysis context.                             |
| HAR-006 | Provider output must pass application output validation.                               |
| HAR-007 | Invalid AI responses must not contribute findings or extracted details.                |
| HAR-008 | Provider failures must preserve deterministic assessment results.                      |
| HAR-009 | Valid AI findings must be appended to deterministic findings.                          |
| HAR-010 | Assessment status must be derived from consolidated findings.                          |
| HAR-011 | Extracted details may only be exposed for completed AI analysis.                       |
| HAR-012 | Raw provider error messages must not be exposed in assessment results.                 |
| HAR-013 | Cancelled AI analysis must not contribute accepted AI output.                          |
| HAR-014 | Unexpected application errors outside the provider call must propagate.                |
| HAR-015 | Assessment identifiers and timestamps must remain consistent throughout orchestration. |

## AI Analysis States

### NOT_REQUESTED

AI analysis was not explicitly enabled.

### SKIPPED

AI analysis was requested but could not execute
because required preconditions were not satisfied.

Examples:

- Missing required issue fields.
- Unknown project or location.
- Project and location mismatch.
- Missing AI provider configuration.

### COMPLETED

The provider returned output that passed application
schema and grounding validation.

A completed response may contain zero observations.

Completed analysis does not imply semantic accuracy
or engineering approval.

### FAILED

AI analysis was requested but failed because of
provider rejection, cancellation or invalid output.

Deterministic findings remain available.

## Finding Consolidation

Deterministic findings are preserved.

Validated AI findings are appended after deterministic
findings.

Assessment status is recalculated using the shared
deriveAssessmentStatus function.

AI findings cannot override deterministic findings
or assign ERROR severity.

## Assessment Status

| Deterministic status | AI outcome     | Final status         |
| -------------------- | -------------- | -------------------- |
| INCOMPLETE           | Skipped        | INCOMPLETE           |
| NO_BLOCKING_FINDINGS | No AI findings | NO_BLOCKING_FINDINGS |
| NO_BLOCKING_FINDINGS | AI warning     | NEEDS_REVIEW         |
| NEEDS_REVIEW         | AI warning     | NEEDS_REVIEW         |
| NEEDS_REVIEW         | Failed         | NEEDS_REVIEW         |
| NO_BLOCKING_FINDINGS | Failed         | NO_BLOCKING_FINDINGS |

NO_BLOCKING_FINDINGS does not represent construction
issue approval.

When AI analysis fails or is skipped, the assessment
status reflects deterministic findings only.

## Failure Boundaries

Provider exceptions are converted into safe
AI analysis failure results.

Unexpected application exceptions outside the
provider call are not silently converted into
provider failures.

The hybrid engine does not implement provider retries
or independent network timeout handling.

Provider cancellation signals are forwarded.

Responses received after cancellation are discarded.

## Metadata

The original deterministic assessment identifier
and timestamp are preserved.

The model identifier returned by the provider is
exposed when applicable.

Validated extracted details are stored inside
aiAnalysis.

Extracted details are not used to overwrite the
original issue draft.

## Smoke Test Verification

The hybrid assessment smoke test verifies the complete
assessment orchestration flow.

### Execution

Run from the repository root:

```bash
npm run hybrid:smoke
```

### Scenarios

| ID     | Scenario                      | Expected AI status |
| ------ | ----------------------------- | ------------------ |
| HS-001 | Real Gemini integration       | COMPLETED          |
| HS-002 | Deterministic-only assessment | NOT_REQUESTED      |
| HS-003 | Incomplete issue              | SKIPPED            |
| HS-004 | Simulated provider failure    | FAILED             |

### Verification Scope

The smoke test verifies:

- Final response schema compliance.
- Deterministic finding preservation.
- AI analysis state transitions.
- Validated extracted details.
- Application-controlled finding severity.
- AI execution eligibility.
- Graceful degradation after provider failure.
- Raw provider error message protection.

### Execution Policy

Only HS-001 requires a real Gemini request.

The remaining scenarios use local provider
implementations and do not consume Gemini API quota.

After successful initialization, all four scenarios
are attempted even if an individual scenario fails.

The script returns a non-zero exit code when one
or more scenarios fail.

The smoke test is executed manually and is not
part of the default CI pipeline.

Valid Gemini configuration is required to initialize
the smoke test.

### Smoke Test Limitations

A successful smoke test demonstrates integration
functionality, not AI semantic accuracy.

Duplicate detection accuracy, extraction accuracy,
false positives and false negatives are evaluated
separately during M4.8.

The reported duration measures end-to-end hybrid
assessment execution rather than isolated
provider latency.

## Automated Verification

The hybrid engine is verified using automated tests
with simulated AI providers.

The automated test suite covers:

- Deterministic-only assessments.
- AI eligibility.
- Provider context isolation.
- Historical candidate limits.
- Successful AI analysis.
- Finding consolidation.
- Assessment status recalculation.
- Provider failure degradation.
- Invalid AI output rejection.
- Cancellation.
- Application error propagation.
- Assessment metadata preservation.
- Input immutability.
- Assessment isolation.
- Final response schema compliance.

Automated tests do not require real Gemini credentials
or external API requests.

## Known Limitations

- Some deterministic eligibility rules execute twice.
- No automatic provider fallback is implemented.
- No partial acceptance of invalid AI responses.
- Provider failure reasons are intentionally generic.
- Provider cancellation depends on provider cooperation.
- Assessment timestamps represent initial assessment
  creation, not AI completion time.
- Token usage and detailed latency metrics are not
  exposed in the public assessment result.
- Literal evidence provenance does not guarantee
  semantic correctness.
- Completed AI analysis does not establish engineering
  safety or construction issue approval.
- No assessment persistence is implemented.

## Future Work

API integration is deferred to M4.7.

Formal AI evaluation is deferred to M4.8.

Performance optimization will be considered when
measurements justify changes to the current
orchestration design.
