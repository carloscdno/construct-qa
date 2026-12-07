# Requirements Traceability Matrix

- Project: ConstructQA
- Version: 0.1.0
- Milestone: M3 — Deterministic Validation Engine
- Status: Verified

## Purpose

Establish traceability between deterministic business
rules, implementation modules and acceptance scenarios.

This matrix measures requirements coverage. It does not
represent code coverage or prove the absence of defects.

## Deterministic Business Rules

| Rule   | Finding Code                 | Implementation  | Acceptance Tests               |
| ------ | ---------------------------- | --------------- | ------------------------------ |
| BR-001 | MISSING_PROJECT              | completeness.ts | TC-002, TC-018                 |
| BR-002 | MISSING_TITLE                | completeness.ts | TC-003, TC-017, TC-018         |
| BR-003 | MISSING_DESCRIPTION          | completeness.ts | TC-004, TC-018                 |
| BR-004 | MISSING_DISCIPLINE           | completeness.ts | TC-005, TC-018                 |
| BR-005 | MISSING_LOCATION             | completeness.ts | TC-006, TC-018                 |
| BR-006 | UNKNOWN_PROJECT              | references.ts   | TC-007, TC-022                 |
| BR-007 | UNKNOWN_LOCATION             | references.ts   | TC-008, TC-022                 |
| BR-008 | LOCATION_PROJECT_MISMATCH    | references.ts   | TC-009                         |
| BR-009 | MISSING_DOCUMENT_NUMBER      | documents.ts    | TC-011                         |
| BR-010 | MISSING_DOCUMENT_REVISION    | documents.ts    | TC-011, TC-012, TC-023         |
| BR-011 | UNKNOWN_DOCUMENT             | documents.ts    | TC-013, TC-019, TC-023, TC-024 |
| BR-012 | DOCUMENT_REVISION_MISMATCH   | documents.ts    | TC-014, TC-017, TC-021         |
| BR-013 | DOCUMENT_DISCIPLINE_MISMATCH | documents.ts    | TC-015                         |
| BR-014 | MISSING_EVIDENCE             | evidence.ts     | TC-016, TC-017, TC-018         |

## Negative and Control Scenarios

| Scenario | Purpose                                              |
| -------- | ---------------------------------------------------- |
| TC-001   | Confirm that a complete issue produces no findings   |
| TC-010   | Confirm that document references are optional        |
| TC-020   | Confirm correct project-specific document resolution |

## Supporting Automated Test Suites

| Test Suite            | Responsibility                              |
| --------------------- | ------------------------------------------- |
| completeness.test.ts  | Required-field validation                   |
| references.test.ts    | Project and location validation             |
| documents.test.ts     | Document validation and consistency         |
| evidence.test.ts      | Evidence metadata completeness              |
| engine.test.ts        | Rule orchestration and assessment metadata  |
| assessment.test.ts    | HTTP integration and error handling         |
| deterministic.test.ts | Business acceptance scenarios               |
| dataset.test.ts       | Synthetic dataset integrity                 |
| Shared schema tests   | Structural contracts and runtime validation |

## Functional Requirements

| Requirement | Status after M4.7        | Evidence                                                      |
| ----------- | ------------------------ | ------------------------------------------------------------- |
| FR-01       | Implemented              | Request body y query validation                               |
| FR-02       | Implemented              | Deterministic y hybrid assessment tests                       |
| FR-03       | Implemented              | Project, location y document validation                       |
| FR-04       | Implemented              | evaluation pending AI extraction, schema y grounding tests    |
| FR-05       | Implemented              | evaluation pending Candidate isolation y duplicate validation |
| FR-06       | Implemented at API level | Consolidated ValidationResult                                 |
| FR-07       | Pending                  | Human review interface                                        |
| FR-08       | Implemented              | Provider failure degradation                                  |

## M4.7 — API Integration Traceability

| Verification area          | Test evidence                                   |
| -------------------------- | ----------------------------------------------- |
| Query parameter validation | packages/shared/tests/assessment-query.test.ts  |
| Provider configuration     | apps/api/tests/ai/provider-factory.test.ts      |
| HTTP hybrid integration    | apps/api/tests/hybrid-assessment.test.ts        |
| Backward compatibility     | apps/api/tests/assessment.test.ts               |
| Deterministic acceptance   | apps/api/tests/acceptance/deterministic.test.ts |
| Hybrid orchestration       | apps/api/tests/validation/hybrid-engine.test.ts |
| Real HTTP verification     | apps/api/scripts/api-smoke.ts                   |

Functional implementation verification is separate
from formal AI semantic evaluation.

AI evaluation metrics remain pending until M4.8.

## Limitations

- Coverage is limited to the documented M3 scope.
- Synthetic project data is used.
- AI-specific requirements remain unverified.
- Human review workflows are not implemented yet.
- Construction safety and regulatory compliance
  are outside the product scope.
- Requirements coverage does not imply exhaustive
  input or execution-path coverage.
