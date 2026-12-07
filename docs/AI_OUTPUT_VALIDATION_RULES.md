# AI Output Validation Rules

- Version: 0.1.0
- Status: Draft
- Milestone: M4.5

## Purpose

Validate AI-generated construction issue analysis
before accepting extracted details or AI findings.

The validation layer is provider-independent.

## Validation Layers

1. Application schema validation.
2. Deterministic grounding validation.
3. Application-controlled finding mapping.

## Rule Catalog

| ID      | Description                                                             |
| ------- | ----------------------------------------------------------------------- |
| AOV-001 | Output must satisfy AIResponseSchema.                                   |
| AOV-002 | Extracted details must occur in the current issue title or description. |
| AOV-003 | Ambiguity evidence must originate from the current issue.               |
| AOV-004 | Inconsistency evidence must originate from the current issue.           |
| AOV-005 | Related issue IDs must exist among the supplied historical candidates.  |
| AOV-006 | Duplicate observations require current issue evidence.                  |
| AOV-007 | Every referenced historical issue requires supporting evidence.         |
| AOV-008 | Evidence must originate exclusively from authorized sources.            |
| AOV-009 | Finding severity, category and source are application-controlled.       |
| AOV-010 | Invalid responses must not produce accepted AI findings.                |

## Authorized Sources

### Extracted Details

- Current issue title.
- Current issue description.

Unknown extracted details may be null.

### Ambiguity and Inconsistency Evidence

- Current issue title.
- Current issue description.
- Current issue locationDetails, when available.

### Duplicate Evidence

- Authorized current issue evidence sources.
- Title and description of explicitly referenced
  historical candidates.

Unreferenced historical candidates are not authorized
evidence sources for a duplicate observation.

## Matching Policy

Evidence and extracted details are checked using
case-sensitive literal substring matching after
application schema normalization.

Text fragments must exist within individual source
fields.

The validator does not concatenate source fields,
perform fuzzy matching or infer semantic equivalence.

A fragment present in multiple authorized sources
may satisfy provenance checks for those sources.

## Rejection Policy

Schema validation is performed before grounding.

Grounding violations are collected across extracted
details and observations.

Any schema or grounding violation invalidates the
entire AI response.

Invalid responses do not expose accepted findings
or extracted details.

Deterministic assessment findings are outside the
scope of AI output rejection.

## Finding Authority

| Observation              | Category    | Severity | Source |
| ------------------------ | ----------- | -------- | ------ |
| AMBIGUOUS_DESCRIPTION    | CLARITY     | WARNING  | AI     |
| INCONSISTENT_DESCRIPTION | CONSISTENCY | WARNING  | AI     |
| POTENTIAL_DUPLICATE      | DUPLICATION | WARNING  | AI     |

AI-generated observations cannot create ERROR
findings or approve construction issues.

## Known Limitations

- Literal provenance does not establish semantic truth.
- Extracted details may be assigned to incorrect fields.
- Grounded evidence may not support the generated claim.
- Generic excerpts may match multiple unrelated issues.
- Message and recommendation semantics are not verified.
- Duplicate detection accuracy is not established.
- Null extraction values may conceal missed information.
- The validator does not establish engineering safety.
- Strict matching may reject otherwise useful paraphrases.
- Flat evidence arrays do not explicitly identify
  the source of each excerpt.

Semantic accuracy will be evaluated later.
