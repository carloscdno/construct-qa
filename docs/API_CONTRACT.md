# ConstructQA API Contract

- Version: 0.1.0
- Status: Accepted
- Milestone: M4.7

## Purpose

Expose deterministic and AI-assisted construction
issue assessments through a REST API.

The API maintains application-controlled assessment
authority and supports graceful degradation when
external AI analysis is unavailable.

## Base URL

Local development:

http://127.0.0.1:3000

The API is currently intended for local development
and controlled verification.

## Health Endpoint

### GET /api/health

Returns HTTP 200 when the application can respond
to the health request.

Example:

```json
{
  "status": "ok",
  "service": "constructqa-api"
}
```

The health endpoint does not verify Gemini
availability, credentials or remaining API quota.

## Project Context Endpoint

### GET /api/context

Returns HTTP 200 with the read-only synthetic project
reference catalog used to populate Issue Inspector
controls (`projects`, `locations`, and `documents`).

Historical issues are intentionally excluded from this
endpoint and remain server-side validation context.

Example:

```json
{
  "projects": [
    {
      "id": "PRJ-001",
      "name": "Riverside Residential Complex",
      "description": "Residential development consisting of two multi-story buildings."
    }
  ],
  "locations": [
    {
      "id": "LOC-001",
      "projectId": "PRJ-001",
      "building": "Building A",
      "level": "Level 03",
      "zone": "Unit 301"
    }
  ],
  "documents": [
    {
      "id": "DOC-001",
      "projectId": "PRJ-001",
      "documentNumber": "PL-103",
      "title": "Level 03 Plumbing Layout",
      "discipline": "PLUMBING",
      "currentRevision": "C"
    }
  ]
}
```

## Assessment Endpoint

### POST /api/assessments

Evaluates a construction issue draft using
deterministic business rules and optional
AI-assisted analysis.

### Content Type

application/json

### Query Parameters

| Parameter | Accepted values | Default |
| --------- | --------------- | ------- |
| enableAI  | true, false     | false   |

Query parameter values are case-sensitive.

Unknown parameters, repeated parameters and
unsupported values are rejected.

AI execution options must not be included in
the issue draft body.

Clients cannot configure provider credentials,
models, prompts, timeouts or historical
candidate limits.

### Request Body

The request body follows the shared
IssueDraftSchema contract.

Example:

```json
{
  "projectId": "PRJ-001",
  "title": "Water leakage below bathroom sink",
  "description": "Water is dripping from the cold water pipe connection below the bathroom sink in Unit 301.",
  "discipline": "PLUMBING",
  "locationId": "LOC-001"
}
```

Structurally valid incomplete drafts are accepted
for business validation.

Structurally invalid requests are rejected before
assessment execution.

The maximum request body size is 64 KiB.

## Assessment Execution

Deterministic request:

POST /api/assessments

Hybrid request:

POST /api/assessments?enableAI=true

Explicit deterministic request:

POST /api/assessments?enableAI=false

AI analysis is disabled by default.

AI analysis requires an explicitly configured
server-side provider and eligible issue context.

## Successful Response

HTTP 200

Responses follow the shared
ValidationResultSchema contract.

Example:

```json
{
  "assessmentId": "example-assessment-id",
  "assessedAt": "2026-12-07T16:00:00.000Z",
  "status": "NO_BLOCKING_FINDINGS",
  "findings": [
    {
      "code": "MISSING_EVIDENCE",
      "source": "DETERMINISTIC",
      "severity": "INFO",
      "category": "COMPLETENESS",
      "field": "evidence",
      "message": "No evidence metadata was provided.",
      "recommendation": "Add relevant evidence if available.",
      "evidence": [],
      "relatedIssueIds": []
    }
  ],
  "aiAnalysis": {
    "status": "NOT_REQUESTED"
  }
}
```

Example messages and identifiers are illustrative.

## Assessment Status

- INCOMPLETE: At least one ERROR finding exists.
- NEEDS_REVIEW: At least one WARNING exists and
  no ERROR findings exist.
- NO_BLOCKING_FINDINGS: No ERROR or WARNING
  findings exist.

Assessment status does not represent engineering
approval or construction safety certification.

## AI Analysis Status

| Status        | Meaning                                           |
| ------------- | ------------------------------------------------- |
| NOT_REQUESTED | AI analysis was not requested.                    |
| SKIPPED       | AI analysis preconditions were not satisfied.     |
| COMPLETED     | AI output passed application validation.          |
| FAILED        | AI analysis did not produce an acceptable result. |

Failed or skipped AI analysis preserves
deterministic findings.

A completed AI response may contain zero
observations.

Clients must consider both assessment status
and AI analysis status when presenting results.

## HTTP Status Codes

| HTTP status | Meaning                                                        |
| ----------- | -------------------------------------------------------------- |
| 200         | Assessment successfully produced.                              |
| 400         | Invalid request structure, query parameters or malformed JSON. |
| 404         | Requested route or method is unavailable.                      |
| 413         | Request body exceeds the configured limit.                     |
| 415         | Unsupported request content type.                              |
| 500         | Unexpected application failure.                                |

Provider failure does not automatically produce
an HTTP error when a deterministic assessment
can still be returned.

## Error Response

Errors follow the shared ApiErrorResponseSchema.

Example:

```json
{
  "error": {
    "code": "INVALID_REQUEST",
    "message": "Invalid assessment query parameters.",
    "details": [
      {
        "path": "query.enableAI",
        "message": "Invalid query parameter value."
      }
    ]
  }
}
```

Validation messages may vary depending on
the underlying schema validation error.

## Provider Configuration

Supported AI_PROVIDER values:

- none
- gemini

The default is none.

Gemini configuration is loaded during
server initialization.

Invalid explicit provider configuration
prevents successful server startup.

Provider credentials remain server-side.

A configured provider is reused across requests.

## Security Boundaries

- AI analysis is explicitly opt-in.
- Request body size is limited.
- Query parameters and request bodies are validated.
- AI provider output is validated before acceptance.
- Raw provider error messages are not exposed.
- Historical AI context remains project-scoped.
- Provider configuration cannot be overridden by clients.

Project-scoped context is not an authorization
mechanism.

Authentication, authorization and consumption
controls are not implemented in this milestone.

The API must not be exposed publicly with
unrestricted access to paid AI execution.

## Verification

Automated integration tests use simulated
providers and Fastify injection.

Existing deterministic acceptance scenarios
remain part of regression verification.

HTTP smoke test:

- File: apps/api/scripts/api-smoke.ts
- Command: npm run api:smoke

The smoke test requires a running local API
with Gemini configured.

Only the real hybrid assessment scenario
requires an external AI request.

Live provider smoke tests are excluded
from the default CI pipeline.

## Known Limitations

- No authentication or authorization.
- No rate limiting or per-client AI quotas.
- No assessment persistence.
- No public provider usage metrics.
- No automatic provider fallback.
- HTTP client disconnection is not propagated
  to the AI provider.
- Provider availability is not part of
  the health endpoint.
- Completed AI analysis does not establish
  semantic accuracy.

Formal AI quality evaluation is deferred
to M4.8.
