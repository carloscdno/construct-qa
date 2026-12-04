# Deterministic Validation Test Matrix

Version: 0.1.0
Status: Proposed

## Baseline

All scenarios use a complete issue draft with:

- projectId: PRJ-001
- title: Water leakage below bathroom sink
- description: Water is dripping from the cold water
  pipe connection.
- discipline: PLUMBING
- locationId: LOC-001
- documentNumber: PL-103
- revision: C
- evidence: One valid PHOTO metadata entry.

Unless specified otherwise, all baseline fields remain
unchanged.

Expected findings represent the complete set of finding
codes for each scenario. Finding order is not significant.

AI analysis is NOT_REQUESTED for all scenarios.

## Acceptance Scenarios

| ID     | Modification                                            | Expected findings                                                                                           | Expected status      |
| ------ | ------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- | -------------------- |
| TC-001 | None                                                    | None                                                                                                        | NO_BLOCKING_FINDINGS |
| TC-002 | Omit projectId                                          | MISSING_PROJECT                                                                                             | INCOMPLETE           |
| TC-003 | Empty title                                             | MISSING_TITLE                                                                                               | INCOMPLETE           |
| TC-004 | Whitespace-only description                             | MISSING_DESCRIPTION                                                                                         | INCOMPLETE           |
| TC-005 | Omit discipline                                         | MISSING_DISCIPLINE                                                                                          | INCOMPLETE           |
| TC-006 | Omit locationId                                         | MISSING_LOCATION                                                                                            | INCOMPLETE           |
| TC-007 | projectId = PRJ-999                                     | UNKNOWN_PROJECT                                                                                             | INCOMPLETE           |
| TC-008 | locationId = LOC-999                                    | UNKNOWN_LOCATION                                                                                            | INCOMPLETE           |
| TC-009 | locationId = LOC-007                                    | LOCATION_PROJECT_MISMATCH                                                                                   | INCOMPLETE           |
| TC-010 | Omit documentReference                                  | None                                                                                                        | NO_BLOCKING_FINDINGS |
| TC-011 | documentReference = {}                                  | MISSING_DOCUMENT_NUMBER, MISSING_DOCUMENT_REVISION                                                          | NEEDS_REVIEW         |
| TC-012 | Omit document revision                                  | MISSING_DOCUMENT_REVISION                                                                                   | NEEDS_REVIEW         |
| TC-013 | documentNumber = UNKNOWN                                | UNKNOWN_DOCUMENT                                                                                            | NEEDS_REVIEW         |
| TC-014 | revision = A                                            | DOCUMENT_REVISION_MISMATCH                                                                                  | NEEDS_REVIEW         |
| TC-015 | documentNumber = AR-101, revision = B                   | DOCUMENT_DISCIPLINE_MISMATCH                                                                                | NO_BLOCKING_FINDINGS |
| TC-016 | evidence = []                                           | MISSING_EVIDENCE                                                                                            | NO_BLOCKING_FINDINGS |
| TC-017 | Empty title, revision = A, evidence = []                | MISSING_TITLE, DOCUMENT_REVISION_MISMATCH, MISSING_EVIDENCE                                                 | INCOMPLETE           |
| TC-018 | Empty draft object                                      | MISSING_PROJECT, MISSING_TITLE, MISSING_DESCRIPTION, MISSING_DISCIPLINE, MISSING_LOCATION, MISSING_EVIDENCE | INCOMPLETE           |
| TC-019 | documentNumber = AR-201, revision = C                   | UNKNOWN_DOCUMENT                                                                                            | NEEDS_REVIEW         |
| TC-020 | projectId = PRJ-002, locationId = LOC-007, revision = A | None                                                                                                        | NO_BLOCKING_FINDINGS |
| TC-021 | projectId = PRJ-002, locationId = LOC-007               | DOCUMENT_REVISION_MISMATCH                                                                                  | NEEDS_REVIEW         |
| TC-022 | projectId = PRJ-999, locationId = LOC-999               | UNKNOWN_PROJECT, UNKNOWN_LOCATION                                                                           | INCOMPLETE           |
| TC-023 | documentNumber = UNKNOWN, omit revision                 | UNKNOWN_DOCUMENT, MISSING_DOCUMENT_REVISION                                                                 | NEEDS_REVIEW         |
| TC-024 | documentNumber = pl-103                                 | UNKNOWN_DOCUMENT                                                                                            | NEEDS_REVIEW         |

## Additional Assertions

For each generated finding, verify:

- Stable finding code.
- Expected severity and category.
- Source is DETERMINISTIC.
- Expected field reference.
- Non-empty message and recommendation.
- Contextual evidence when applicable.
- No unexpected or redundant findings.

Structural validation scenarios are covered separately
by the shared schema test suite.

These scenarios will be automated later.
