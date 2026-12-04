# ConstructQA — Engineering Decision Log

This document records significant engineering decisions, their
rationale, trade-offs, and validation requirements.

## ADR-001 — TypeScript End-to-End

- Date: 2026-12-03
- Status: Accepted

### Context

ConstructQA requires a web interface, a backend API, a validation
engine, and an AI integration layer.

### Alternatives

- TypeScript for frontend and backend.
- Python backend with TypeScript frontend.

### Decision

Use TypeScript across the application.

### Rationale

- Existing familiarity with TypeScript and Playwright.
- Shared types between frontend and backend.
- Reduced context switching.
- Simplified development and maintenance.

### Trade-offs

Python offers a broader ecosystem for certain AI and ML tasks.
However, the MVP does not require custom model training.

---

## ADR-002 — Deterministic Validation Before AI

- Date: 2026-12-03
- Status: Accepted

### Context

Some construction issue quality checks can be performed without
artificial intelligence.

### Decision

Implement deterministic validation before integrating an LLM.

### Rationale

- Predictable and reproducible behavior.
- Reduced dependency on external AI services.
- Lower operational costs.
- Independent testing of business rules.
- A baseline for evaluating the additional value of AI.

### Trade-offs

Deterministic rules cannot fully interpret ambiguous natural
language or identify semantic similarities.

---

## ADR-003 — Synthetic JSON Data for the MVP

- Date: 2026-12-03
- Status: Accepted

### Context

The initial application requires construction project data,
document references, and existing issue records.

### Decision

Use synthetic JSON fixtures instead of a database for the
initial MVP.

### Rationale

- Reduced infrastructure complexity.
- Reproducible test scenarios.
- No exposure of confidential construction data.
- Faster development and evaluation.

### Trade-offs

Limited persistence and scalability. A database may be
introduced in a future version if justified.

## ADR-004 — Frontend and Backend Communication

- Status: Accepted

### Context

The frontend and backend run on different ports during
local development.

### Decision

Use the Vite development proxy to forward /api requests
to the Fastify backend.

### Rationale

- Simplifies local development.
- Avoids hardcoded backend URLs in frontend components.
- Avoids cross-origin browser requests during development.

### Trade-offs

The development proxy does not configure production routing.
Production infrastructure will require a separate decision.

### Human Decision

Pending review and approval.

### Verification

- Frontend build: Approved.
- Backend regression tests: Passed.
- Frontend smoke testing: Passed.

## ADR-005 — Automated Quality Gates and Continuous Integration

- Date: 2026-12-03
- Status: Accepted

### Context

ConstructQA is developed with substantial AI assistance.
Generated code requires consistent and reproducible
quality verification.

### Decision

Centralize ESLint and Prettier configuration at the
repository root.

Use GitHub Actions to automatically execute:

- Static code analysis.
- Formatting verification.
- Application builds.
- Automated tests.

### Rationale

- Detect defects earlier in the development lifecycle.
- Maintain consistent coding standards across workspaces.
- Reduce manual verification effort.
- Provide reproducible evidence of code quality.
- Reduce the risk of integrating defective AI-generated code.

### Trade-offs

- Additional configuration and maintenance.
- Longer feedback cycles as the test suite grows.
- Static analysis and passing tests do not guarantee
  the absence of defects.

### Human Decision

Pending review and approval.

### Verification

- ESLint: Approved.
- Prettier: Approved.
- Application builds: Approved.
- Automated tests: Approved.
- GitHub Actions execution: Approved.
- Quality gate failure detection: Approved.

## ADR-006 — Shared Domain Schemas and Runtime Validation

- Date: 2026-12-04
- Status: Accepted

### Context

ConstructQA requires consistent data contracts across
the frontend, backend, and future AI integration.

TypeScript types alone cannot validate external data
at runtime.

### Decision

Use Zod schemas as the source of truth for domain
data structures within @constructqa/shared.

Infer TypeScript types directly from these schemas.

Separate structural validation from business validation
to allow incomplete issue drafts to be assessed.

### Rationale

- Reduce duplicated data contracts.
- Validate external data at runtime.
- Support consistent frontend and backend behavior.
- Enable independent schema testing.
- Prepare for structured AI output validation.

### Trade-offs

- Additional dependency on Zod.
- Shared package must be built before dependent packages.
- Schema validation cannot guarantee business correctness.

### Domain Assumptions

- Initial scope focuses on building construction.
- Locations use a building, level, and optional zone.
- Documents have a known current revision.
- Identifiers are represented as non-empty strings.
- Discipline taxonomy is simplified for the MVP.

### Verification

- Shared package compilation: Passed.
- Schema tests: Passed.
- Global quality checks: Passed.
- CI execution: Passed.

---

## Pending Decisions

- LLM provider and model.
- Duplicate detection strategy.
- Deployment platform.
- AI usage and spending limits.
