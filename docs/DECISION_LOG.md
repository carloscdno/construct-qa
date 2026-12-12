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

## ADR-007 — Issue Draft and Historical Issue Separation

- Date: 2026-12-04
- Status: Accepted

### Context

ConstructQA must assess incomplete issue reports without
rejecting them before business validation can occur.

Historical issues serve as project context for future
duplicate detection.

### Decision

Define separate IssueDraft and ConstructionIssue schemas.

IssueDraft permits missing or blank business-required fields.

ConstructionIssue requires the minimum fields needed to
represent an existing project issue.

Document references and evidence metadata are optional.

### Rationale

- Separate structural validation from business validation.
- Support assessment of incomplete reports.
- Maintain consistent historical issue data.
- Avoid unnecessary mandatory information.

### Trade-offs

- Additional schemas to maintain.
- Business rules must explicitly check missing information.
- Evidence metadata does not verify actual file contents.

### Verification

- Schema compilation: Passed.
- Schema tests: Passed.
- Global quality checks: Passed.
- CI execution: Passed.

## ADR-008 — Explainable Findings and AI Authority Boundaries

- Date: 2026-12-04
- Status: Accepted

### Context

ConstructQA combines deterministic validation with
probabilistic AI-assisted analysis.

Assessment results must distinguish their sources and
communicate limitations.

### Decision

Use structured findings with stable codes, severity,
category, source, evidence, and recommendations.

Restrict AI findings to WARNING and INFO severity.

Derive assessment status from finding severity.

Track AI analysis status separately from assessment status.

Preserve deterministic findings when AI analysis fails.

Require related issue identifiers for potential duplicates.

Do not introduce an arbitrary numerical quality score.

### Rationale

- Maintain human control over assessment decisions.
- Prevent AI findings from overriding deterministic rules.
- Improve traceability and testability.
- Support graceful degradation.
- Avoid misleading approval or certification claims.

### Trade-offs

- Additional cross-field validation.
- Finding codes require maintenance.
- Schema validation cannot establish factual accuracy.
- Contextual verification is still required.

### Verification

- Finding schema tests: Passed.
- Assessment status tests: Passed.
- AI failure handling contract tests: Passed.
- Global quality checks: Passed.
- CI execution: Passed.

## ADR-009 — Synthetic Project Context

- Date: 2026-12-04
- Status: Accepted

### Context

ConstructQA requires realistic project context to validate
references and identify potential duplicate issues.

### Decision

Use a version-controlled JSON dataset containing two
synthetic construction projects, their locations,
documents and historical issues.

Load and validate the dataset through the shared schemas.

Verify dataset integrity using automated tests.

Scope document number uniqueness to individual projects.

Copy JSON assets into the compiled API output.

### Rationale

- Avoid confidential construction data.
- Enable reproducible validation scenarios.
- Test cross-project isolation.
- Minimize infrastructure requirements.
- Support independent data integrity verification.

### Trade-offs

- Limited dataset size and domain diversity.
- No persistent storage or runtime dataset updates.
- Manual maintenance of synthetic records.
- No document revision history.

### Verification

- Dataset schema validation: Pending.
- Data integrity tests: Pending.
- Compiled dataset loading: Pending.
- Global quality checks: Pending.
- CI execution: Pending.

## ADR-010 — Explicit Business Rules and Test-First Design

- Date: 2026-12-04
- Status: Accepted

### Context

Validation behavior must be predictable, explainable
and independently testable before AI integration.

### Decision

Define a version-controlled business rules catalog
before implementing the validation engine.

Specify rule prerequisites, finding codes, categories,
severity levels and field references.

Skip dependent checks when prerequisites are missing.

Define acceptance scenarios before implementation.

Use exact case-sensitive reference matching.

### Rationale

- Establish explicit functional requirements.
- Prevent redundant and misleading findings.
- Support requirements-to-test traceability.
- Enable test-driven implementation.
- Maintain clear AI authority boundaries.

### Trade-offs

- Rules require ongoing maintenance.
- Exact matching may reject alternative identifiers.
- Initial business assumptions require future
  validation with real users.

### Verification

- Business rules reviewed: Pending.
- Acceptance scenarios reviewed: Pending.
- Validation engine implementation: Deferred to M3.

## ADR-011 — Modular Deterministic Validation Engine

- Date: 2026-12-05
- Status: Accepted

### Context

ConstructQA requires deterministic business validation
that can be tested independently of HTTP transport
and external AI providers.

### Decision

Organize validation rules into responsibility-based
modules.

Define a common ValidationRule function contract
that receives a ValidationContext and returns
structured findings.

Provide project context through function parameters.

Use pure functions where practical.

Implement completeness rules using declarative
required-field definitions.

Apply incremental test-driven development.

### Rationale

- Separate business logic from HTTP transport.
- Enable isolated unit testing.
- Improve maintainability and reproducibility.
- Reduce duplicated validation logic.
- Preserve deterministic behavior before AI integration.

### Trade-offs

- Additional modules and shared contracts.
- Context must be provided by the caller.
- Different rule groups may require different
  implementation strategies.

### Verification

- RED phase observed: Passed.
- GREEN phase observed: Passed.
- Refactoring regression checks: Passed.
- Global quality checks: Passed.
- CI execution: Passed.

## ADR-012 — Static Type Checking of Automated Tests

- Date: 2026-12-05
- Status: Accepted

### Context

Vitest execution does not necessarily perform
complete TypeScript type checking.

Existing production build configurations exclude
automated test files.

### Decision

Introduce dedicated TypeScript configurations
for API and shared-package tests.

Run static type checking as part of local
quality checks and continuous integration.

### Rationale

- Detect incorrect test data contracts.
- Improve confidence in parameterized tests.
- Prevent unnoticed TypeScript errors in test files.

### Trade-offs

- Additional configuration files.
- Slightly longer quality-check execution.
- Existing test code may require corrections.

### Verification

- API test type checking: Passed.
- Shared test type checking: Passed.
- Local quality checks: Passed.
- CI execution: Passed.

## ADR-013 — Contextual Reference Validation

- Date: 2026-12-05
- Status: Accepted

### Context

ConstructQA must distinguish missing references,
unknown references and inconsistent relationships
between existing construction entities.

Project and location existence checks are independent,
while relationship validation requires both entities
to exist.

### Decision

Implement BR-006, BR-007 and BR-008 in a dedicated
reference validation module.

Resolve project and location identifiers against the
supplied dataset.

Evaluate project and location existence independently.

Evaluate location ownership only when both referenced
entities exist.

Use exact, case-sensitive identifier matching after
schema normalization.

Introduce a shared factory function for constructing
deterministic findings.

Apply decision table testing to reference validation.

### Rationale

- Prevent misleading and redundant findings.
- Preserve independent rule execution.
- Improve contextual accuracy.
- Maintain reproducible validation behavior.
- Reduce duplicated finding construction.
- Provide traceability between business rules and tests.

### Trade-offs

- Linear dataset searches are sufficient for the
  current synthetic dataset but may require optimization
  for larger datasets.
- Reference validation depends on dataset integrity.
- The finding factory provides compile-time contracts
  but does not perform runtime schema validation.

### Verification

- RED phase observed: Passed.
- GREEN phase observed: Passed.
- Refactoring regression checks: Passed.
- Decision table scenarios: Passed.
- Static type checking: Passed.
- Global quality checks: Passed.
- CI execution: Passed.

## ADR-014 — Project-Scoped Document Validation

- Date: 2026-12-05
- Status: Accepted

### Context

Construction issue reports may reference project
documents with incomplete information, unknown
document numbers or inconsistent revision details.

Document numbers are unique within individual
projects rather than globally.

Cross-disciplinary document references may be
legitimate and should not automatically be treated
as defects.

### Decision

Implement BR-009 through BR-013 in a dedicated
document validation module.

Evaluate document completeness independently of
project existence.

Resolve documents using the combination of
projectId and documentNumber.

Skip document consistency checks when the
referenced document cannot be resolved.

Compare revisions using exact matching after
schema normalization.

Report revision differences without inferring
revision chronology or document obsolescence.

Treat discipline differences as informational
findings.

Reuse the deterministic finding factory.

Separate completeness, document resolution and
consistency checks into private helper functions.

### Rationale

- Preserve project-level data isolation.
- Prevent misleading and redundant findings.
- Support legitimate cross-disciplinary references.
- Avoid unsupported claims about document history.
- Improve readability and maintainability.
- Maintain testable deterministic behavior.

### Trade-offs

- No historical document revision tracking.
- Exact matching may reject alternative reference
  formats.
- The current dataset cannot establish which
  revision was applicable when an issue occurred.
- Document lookup uses linear searches.

### Verification

- RED phase observed: Passed.
- GREEN phase observed: Passed.
- Refactoring regression checks: Passed.
- Project isolation scenarios: Passed.
- Finding contract validation: Passed.
- Static type checking: Passed.
- Global quality checks: Passed.
- CI execution: Passed.

## ADR-015 — Evidence Metadata Validation

- Date: 2026-12-05
- Status: Accepted

### Context

Construction issue reports may benefit from
supporting evidence such as photographs, videos
and documents.

However, the current ConstructQA MVP only accepts
evidence metadata and does not inspect actual
file contents.

Evidence is optional and its absence must not
prevent issue assessment.

### Decision

Implement BR-014 in a dedicated evidence
validation module.

Generate an informational MISSING_EVIDENCE
finding when the evidence metadata array is empty.

Accept all structurally valid evidence metadata
types without imposing additional business rules.

Evaluate evidence independently of project
existence and other validation modules.

Reuse the deterministic finding factory.

Do not infer file existence, authenticity,
technical relevance or evidence sufficiency
from metadata.

### Rationale

- Preserve the optional nature of evidence.
- Encourage better issue traceability.
- Avoid unsupported claims about file contents.
- Maintain separation between structural and
  business validation.
- Prevent unnecessary blocking findings.

### Trade-offs

- Evidence content cannot be verified.
- Metadata may reference nonexistent files.
- Evidence relevance and sufficiency require
  human review.
- No file upload or storage functionality
  is included in the current MVP.

### Verification

- RED phase observed: Passed.
- GREEN phase observed: Passed.
- Refactoring review: Completed.
  No code changes were necessary.
- Evidence boundary scenarios: Passed.
- Assessment status verification: Passed.
- Global quality checks: Passed.
- CI execution: Passed.

## ADR-016 — Deterministic Assessment Orchestration

- Date: 2026-12-05
- Status: Accepted

### Context

The fourteen deterministic business rules are
implemented across four independent validation
modules.

ConstructQA requires a single assessment entry
point that consolidates rule findings and produces
a complete ValidationResult.

The engine must remain independent of HTTP
transport and AI providers.

### Decision

Implement assessIssue as the public entry point
of the deterministic validation engine.

Maintain a private, ordered collection of
ValidationRule functions.

Execute all rule modules sequentially and
consolidate their findings using flatMap.

Do not stop evaluation when a business ERROR
finding is generated.

Preserve rule-specific guard clauses and
dependency checks.

Derive the assessment status using the existing
shared deriveAssessmentStatus function.

Generate assessment identifiers using the native
Node.js randomUUID function.

Generate timestamps in UTC ISO 8601 format.

Allow identifier and clock functions to be
injected for reproducible testing.

Set AI analysis status to NOT_REQUESTED.

Validate the completed assessment using
ValidationResultSchema.

Propagate internal execution and contract errors
to the calling layer.

Do not persist assessments or introduce dynamic
rule registration.

### Rationale

- Separate orchestration from business logic.
- Preserve deterministic rule behavior.
- Provide complete and actionable assessments.
- Support reproducible automated tests.
- Prevent invalid assessment results.
- Keep the engine independent of Fastify.
- Prepare for future AI integration.

### Trade-offs

- The engine expects structurally validated input.
- Rule execution is synchronous and sequential.
- Assessments are not persisted.
- Metadata differs between independent executions.
- Unexpected internal failures abort the assessment.
- Finding order follows module execution order.

### Verification

- RED phase observed: Passed.
- GREEN phase observed: Passed.
- Refactoring regression checks: Passed.
- Integrated rule scenarios: Passed.
- Assessment status precedence: Approved.
- Identifier and timestamp generation: Approved.
- Assessment isolation: Passed.
- Result contract validation: Passed.
- Global quality checks: Passed.
- CI execution: Passed.

## ADR-017 — REST Assessment API and Error Handling

- Date: 2026-12-05
- Status: Accepted

### Context

The deterministic assessment engine is implemented
and independently tested.

ConstructQA requires an HTTP interface that allows
external clients to submit issue drafts and receive
structured assessment results.

The API must distinguish structural request errors,
business findings and unexpected internal failures.

### Decision

Expose the deterministic engine through:

POST /api/assessments

Validate incoming request bodies using
IssueDraftSchema.safeParse before invoking the engine.

Return HTTP 200 for successfully executed assessments,
regardless of the resulting business assessment status.

Return HTTP 400 for structurally invalid requests.

Use a shared Zod schema for API error responses.

Provide stable machine-readable error codes and
field-level validation details.

Handle known Fastify transport errors through a
centralized error handler.

Return generic HTTP 500 responses for unexpected
internal failures without exposing exception details.

Enable server-side logging in the running application.

Load the synthetic dataset once per application
instance.

Allow dataset and assessment engine dependencies
to be injected for testing.

Limit request bodies to 64 KiB.

Use fastify.inject for automated HTTP integration
testing.

Do not introduce assessment persistence,
authentication or external AI dependencies.

### Rationale

- Maintain separation between HTTP and business logic.
- Establish predictable API contracts.
- Prevent invalid requests from reaching the engine.
- Avoid exposing internal exception information.
- Support reproducible error handling tests.
- Reduce repeated dataset loading.
- Prepare for future frontend integration.

### Trade-offs

- Assessments are not persisted.
- No authentication or authorization is implemented.
- The dataset remains static during application runtime.
- The body size limit restricts future payload expansion.
- Error handling depends on known Fastify error codes.
- No OpenAPI specification is generated yet.
- Rate limiting and production logging policies
  remain outside this increment.

### Verification

- API error contract RED phase: Passed.
- API error contract GREEN phase: Passed.
- HTTP integration RED phase: Passed.
- HTTP integration GREEN phase: Passed.
- Refactoring regression checks: Passed.
- Request validation: Passed.
- HTTP error handling: Passed.
- Engine failure isolation: Passed.
- Manual API testing: Passed.
- Compiled application verification: Passed.
- Global quality checks: Passed.
- CI execution: Passed.

## ADR-018 — Acceptance Testing and Coverage Quality Gates

- Date: 2026-12-05
- Status: Accepted

### Context

The deterministic validation engine and its REST
interface have been implemented.

Before introducing AI capabilities, ConstructQA
requires objective evidence that deterministic
behavior satisfies the documented business rules.

### Decision

Automate the 24 predefined acceptance scenarios
through the REST assessment endpoint.

Use data-driven testing with explicit expected
assessment statuses and finding codes.

Compare complete finding collections independently
of execution order.

Maintain traceability between business rules,
implementation modules and acceptance scenarios.

Perform controlled defect verification to assess
the ability of acceptance tests to detect regressions.

Introduce Vitest V8 code coverage for the API
and shared packages.

Establish coverage thresholds after reviewing
the initial coverage baseline.

Integrate coverage enforcement into local quality
checks and GitHub Actions.

Publish coverage reports as CI artifacts.

Produce a formal M3 quality assessment report and
a Go/No-Go recommendation for AI integration.

### Rationale

- Verify behavior against documented requirements.
- Improve requirements traceability.
- Detect unexpected findings and missing findings.
- Establish measurable regression quality gates.
- Identify untested execution paths.
- Preserve a stable deterministic baseline before
  introducing probabilistic AI behavior.

### Trade-offs

- Some acceptance scenarios overlap with lower-level
  automated tests.
- Coverage instrumentation increases execution time.
- Coverage percentages do not guarantee test quality.
- Controlled defect verification is limited in scope.
- Synthetic data does not establish real-world
  product validity.

### Verification

- Acceptance test execution: Pending.
- Requirements traceability review: Pending.
- Controlled defect verification: Pending.
- Coverage baseline: Pending.
- Coverage thresholds: Pending.
- Local quality checks: Pending.
- CI execution: Pending.
- Quality assessment report: Pending.
- M3 Go/No-Go decision: Pending.

## ADR-019 — AI Architecture and Structured Output Contracts

- Date: 2026-12-06
- Status: Accepted

### Context

ConstructQA has completed its deterministic validation
engine and established a verified quality baseline.

The next milestone introduces AI-assisted semantic
analysis, structured information extraction and
potential duplicate detection.

AI-generated content must not compromise deterministic
business rules or application-controlled decisions.

### Decision

Introduce a provider-independent AI integration layer.

Define separate schemas for AI observations, extracted
issue details and complete AI responses.

Restrict AI observations to the following codes:

- AMBIGUOUS_DESCRIPTION
- INCONSISTENT_DESCRIPTION
- POTENTIAL_DUPLICATE

Keep finding source, severity, category and field
mapping under application control.

Require supporting evidence for AI observations.

Require related issue identifiers for duplicate
observations and prohibit them for other observations.

Represent unknown extracted details explicitly as null.

Reject unexpected properties through strict runtime
validation.

Treat external provider output as unknown until
validated.

Define an AIProvider interface that supports
cancellation and optional token usage metadata.

Keep existing deterministic assessment behavior
unchanged during this increment.

### Rationale

- Separate probabilistic analysis from business rules.
- Prevent unauthorized AI-generated finding metadata.
- Reduce coupling to external AI providers.
- Enable reproducible automated testing.
- Support future evidence grounding and evaluation.
- Preserve deterministic assessment reliability.

### Trade-offs

- Additional schemas and mapping logic are required.
- Strict validation may reject partially useful output.
- Output length limits are initially provisional.
- Schema validation does not establish factual accuracy.
- Provider-specific capabilities require adapters.

### Verification

- AI contract tests: Passed.
- Static type checking: Passed.
- Existing regression tests: Passed.
- Coverage thresholds: Passed.
- Local quality gates: Passed.
- CI execution: Passed.

## ADR-020 — Deterministic AI Context Construction

- Date: 2026-12-06
- Status: Accepted

### Context

ConstructQA has established structured AI response
contracts and a provider-independent interface.

Before invoking an external AI provider, the
application must determine whether sufficient
information is available and restrict the historical
records included in the analysis context.

### Decision

Introduce a deterministic Context Builder that returns
either READY with an AIAnalysisContext or SKIPPED
with an explicit reason.

Reuse existing completeness and reference validation
rules to determine AI analysis eligibility.

Skip AI analysis when required issue information is
missing or project and location references are invalid.

Allow semantic analysis when non-blocking document
or evidence findings are present.

Restrict historical issue candidates to the selected
project.

Rank historical candidates using:

- Matching location: 2 points.
- Matching discipline: 1 point.
- Most recent creation timestamp as a tie-breaker.
- Issue identifier as the final tie-breaker.

Use a default candidate limit of 10 and an allowed
range between 0 and 20.

Apply candidate limits after project filtering and
ranking.

Retain historical issues regardless of their status.

Explicitly project only the fields defined by
AIHistoricalIssue.

Do not introduce embeddings or vector databases
during this increment.

### Rationale

- Preserve project-level data isolation.
- Reduce unnecessary information sent to AI providers.
- Maintain reproducible candidate selection.
- Reuse established deterministic business rules.
- Enable independent testing of context construction.
- Avoid premature architectural complexity.

### Trade-offs

- Candidate ranking is heuristic rather than semantic.
- Relevant duplicates may be excluded by the limit.
- Candidate count does not guarantee a token budget.
- Project filtering is not user authorization.
- Eligibility checks may be repeated until hybrid
  engine orchestration is implemented.

### Verification

- Context Builder tests: Passed.
- Project isolation: Passed.
- Candidate ranking: Passed.
- Candidate limits: Passed.
- Data projection: Passed.
- Controlled defect verification: Passed.
- Regression tests: Passed.
- Coverage thresholds: Passed.
- Local quality gates: Passed.
- CI execution: Passed.

## ADR-021 — Versioned Prompt Construction and Instruction Boundaries

- Date: 2026-12-06
- Status: Accepted

### Context

ConstructQA has implemented structured AI response
contracts and deterministic analysis context
construction.

The application requires explicit, reproducible
instructions for semantic issue analysis before
integrating an external AI provider.

Issue descriptions and historical records may
contain misleading or malicious instructions.

### Decision

Introduce a versioned system prompt for construction
issue analysis.

Define provider-independent prompt message contracts.

Separate application-controlled instructions from
untrusted analysis context.

Serialize the analysis context as JSON in a separate
user message.

Explicitly project authorized context and historical
issue fields before serialization.

Define semantic criteria for:

- AMBIGUOUS_DESCRIPTION
- INCONSISTENT_DESCRIPTION
- POTENTIAL_DUPLICATE

Require verbatim supporting evidence for observations.

Require current-issue extraction to use explicitly
reported information from the title and description.

Represent unidentified extracted details as null.

Restrict duplicate references to supplied historical
issue identifiers.

Prohibit engineering certification, autonomous
approval, unauthorized finding metadata, and
unsupported technical conclusions.

Allow empty observation arrays when no supported
semantic concerns are identified.

Use an independent prompt version starting at 1.0.0.

Write generated messages and recommendations in English
while preserving the original language of evidence
and extracted text.

### Rationale

- Maintain explicit AI responsibility boundaries.
- Reduce accidental exposure of unrelated information.
- Improve reproducibility of AI evaluation.
- Support deterministic evidence validation.
- Mitigate instruction contamination risks.
- Preserve human authority over final decisions.

### Trade-offs

- Literal extraction limits semantic normalization.
- Explicit field projection duplicates some context
  construction responsibilities.
- Prompt instructions do not guarantee model compliance.
- Text-based prompt tests may be sensitive to wording.
- Longer instructions increase input token consumption.
- Prompt injection remains a residual risk.

### Verification

- Prompt construction tests: Passed.
- Context serialization: Passed.
- Instruction and data separation: Passed.
- Unauthorized property exclusion: Verified.
- Prompt requirement checks: Passed.
- Controlled defect verification: Passed.
- Regression tests: Passed.
- Coverage thresholds: Verified and updated.
- Local quality gates: Passed.
- CI execution: Passed.

### Coverage Review

The uncovered defensive branch in apps/api/src/ai/context.ts was reviewed.

Under the current validation rules, missing required fields are detected by completeness validation before reaching the secondary guard clause.

The guard clause is intentionally retained to provide runtime protection and TypeScript type narrowing.

No artificial mocks, coverage exclusions, or non-null assertions were introduced solely to increase coverage.

The remaining coverage gap is accepted because the corresponding business validation scenarios are already covered and the configured coverage thresholds are satisfied.

Actual model compliance and semantic accuracy will
be evaluated in subsequent increments.

## ADR-022 — Gemini Provider Integration

- Date: 2026-12-06
- Status: Accepted

### Context

ConstructQA has implemented deterministic validation,
structured AI contracts, deterministic context
construction, and versioned prompt construction.

The application requires an external AI provider
to perform semantic construction issue analysis.

The project owner selected Google Gemini instead
of the initially proposed OpenAI integration.

### Decision

Introduce a Gemini adapter implementing the existing
provider-independent AIProvider interface.

Use the official Google Gen AI TypeScript SDK and
Gemini Developer API.

Use generateContent for independent analysis requests.

Use a configurable Gemini Flash-Lite model as the
initial evaluation baseline, subject to availability.

Translate application-controlled system messages
into Gemini systemInstruction parameters.

Send serialized analysis context through contents.

Request structured JSON output using a dedicated
transport JSON Schema.

Preserve the shared Zod schema as the application-level
validation contract.

Keep external provider output typed as unknown until
application validation is performed.

Load credentials and model configuration through
validated server-side environment variables.

Configure an initial timeout of 30 seconds,
a maximum output limit of 8192 tokens,
a temperature of 0.2, and one SDK attempt.

Implement local timeout enforcement and request
cancellation using AbortController and Promise.race.

Do not enable external tools.

Normalize provider errors and blocked or incomplete
generations into application-specific error codes.

Expose response model metadata and token usage,
including reported thinking tokens.

Use an injected Gemini client interface for
automated adapter tests.

Keep live provider requests outside automated CI.

Introduce a manually executed AI smoke test using
synthetic construction issue data.

### Rationale

- Preserve provider independence.
- Restrict generated response structure.
- Maintain explicit instruction boundaries.
- Support predictable failure handling.
- Avoid external costs during automated testing.
- Enable future latency, cost, and quality evaluation.
- Support provider replacement without modifying
  deterministic business validation.

### Trade-offs

- Transport and application schemas require
  synchronization.
- Model quality has not yet been formally evaluated.
- Provider availability, pricing, and data policies
  may change.
- Client-level mocks do not verify final HTTP requests.
- Local cancellation does not guarantee remote
  processing termination.
- Structured Outputs does not guarantee semantic
  correctness.
- Thinking token aggregation limits cost granularity.
- Grounding validation remains pending.
- Global request budgets and rate limiting remain pending.

### Verification

- Configuration tests: Passed.
- Provider adapter tests: Passed.
- Structured output request verification: Verified.
- Error normalization: Verified.
- Timeout and cancellation: Passed.
- Credential isolation: Verified.
- Controlled defect verification: Verified.
- Live smoke test: Passed.
- Installed SDK version: Installed.
- Actual model version: Verified.
- Input and output token consumption: Verified.
- Observed latency: Verified.
- Regression tests: Passed.
- Coverage thresholds: Passed.
- Local quality gates: Passed.
- CI execution: Passed.

Semantic accuracy and grounding will be verified
in subsequent increments.

## ADR-023 — Deterministic AI Output Validation

- Date: 2026-12-07
- Status: Accepted

### Context

ConstructQA integrates Gemini through a
provider-independent AIProvider interface.

Structured Outputs restrict response structure
but do not guarantee application contract compliance,
evidence provenance or semantic correctness.

AI responses must be validated before incorporation
into construction issue assessments.

### Decision

Introduce a provider-independent AI output
validation layer.

Perform application schema validation using
AIResponseSchema before grounding validation.

Validate extracted details against the current
issue title and description.

Validate observation evidence against authorized
current and historical issue sources.

Restrict related issue IDs to the historical
candidates supplied to the AI provider.

Require duplicate observations to contain evidence
from the current issue and every referenced
historical candidate.

Use case-sensitive literal substring matching
after schema normalization.

Reject the entire AI response when schema or
grounding violations are detected.

Map validated observations to application-controlled
findings using explicit category mappings,
WARNING severity and AI source.

Keep AI output violations separate from provider
errors and construction issue findings.

Integrate the validator with the manually executed
AI smoke test.

Defer hybrid assessment orchestration to M4.6.

### Rationale

- Prevent acceptance of structurally invalid output.
- Detect unsupported evidence and historical references.
- Preserve deterministic application authority.
- Avoid additional LLM calls for provenance checks.
- Maintain reproducible validation behavior.
- Simplify failure handling for the initial MVP.
- Preserve provider independence.

### Trade-offs

- Strict matching may reject useful paraphrases.
- Entire-response rejection may discard valid observations.
- Literal provenance does not guarantee semantic truth.
- Generic evidence may match unrelated issues.
- Flat evidence arrays do not provide explicit attribution.
- Semantic quality requires separate evaluation.

### Verification

- Grounding tests: Passed.
- Finding mapping tests: Passed.
- Output validator tests: Passed.
- Schema rejection: Passed.
- Historical reference restrictions: Verified.
- Evidence provenance: Verified.
- Application-controlled severity: Verified.
- Entire-response rejection: Passed.
- Controlled defects: Passed.
- Live provider smoke test: Passed.
- Regression tests: Passed.
- Coverage thresholds: Passed.
- Local quality gates: Passed.
- CI execution: Passed.

Semantic evaluation remains pending until M4.8.

## ADR-024 — Hybrid Assessment Orchestration

- Date: 2026-12-07
- Status: Accepted
- Milestone: M4.6

### Context

ConstructQA has independent components for deterministic
validation, AI context construction, prompt generation,
Gemini integration and AI output validation.

These components must be orchestrated without making
deterministic assessment availability dependent on an
external AI provider.

The application must preserve deterministic findings
when AI analysis is unavailable, unsuccessful,
cancelled or not requested.

The application must also maintain authority over
finding severity, assessment status and the acceptance
of AI-generated information.

### Decision

Introduce an asynchronous hybrid assessment engine
that composes the existing deterministic engine.

Retain the existing synchronous deterministic engine
as an independent application component.

Execute deterministic validation before optional
AI analysis.

Disable AI analysis by default to prevent unintended
external requests and API costs.

Use dependency injection for AI providers to maintain
provider independence and support reproducible testing.

Use the existing AI Context Builder to determine
analysis eligibility and construct authorized context.

Skip AI analysis when required issue information
is incomplete, project or location references are
invalid, or no provider is configured.

Validate provider output against the same context
supplied to the provider.

Reject the entire AI response when schema or
grounding validation fails.

Preserve deterministic findings when AI analysis
is skipped, cancelled, rejected or unsuccessful.

Append validated AI findings after deterministic
findings.

Derive the final assessment status from consolidated
findings using the existing shared
deriveAssessmentStatus function.

Expose validated extracted details inside aiAnalysis
only when AI analysis is completed.

Keep extracted details optional in the shared
response contract for backward compatibility.

The hybrid engine must provide validated extracted
details for every completed AI analysis.

Do not use extracted details to overwrite the
original issue draft.

Preserve the original assessment identifier
and timestamp throughout orchestration.

Forward cancellation signals to the AI provider
and discard responses received after cancellation.

Retain the existing deterministic API endpoint
until hybrid API integration is implemented in M4.7.

### AI Analysis States

The hybrid engine supports four AI analysis states.

#### NOT_REQUESTED

AI analysis was not explicitly enabled.

The deterministic assessment is returned unchanged.

#### SKIPPED

AI analysis was requested but required preconditions
were not satisfied.

The provider is not invoked.

The deterministic assessment remains available
with an explanatory reason.

#### COMPLETED

The provider returned a response that passed
application schema and grounding validation.

Validated extracted details and accepted AI findings
are included in the assessment result.

A completed response may contain zero observations.

#### FAILED

AI analysis was requested but could not produce
an acceptable result because of provider rejection,
cancellation or invalid output.

No AI findings or extracted details are accepted.

The deterministic assessment remains available
with an explanatory reason.

### Error Handling Strategy

Restrict provider exception handling to the
provider invocation boundary.

Convert provider exceptions into safe AI analysis
failure results without exposing raw provider
error messages.

Use generic failure reasons to avoid exposing
credentials, infrastructure details or other
potentially sensitive information.

Unexpected application exceptions outside the
provider invocation boundary must propagate.

Do not silently classify deterministic engine,
context construction, output validation or result
consolidation defects as provider failures.

Do not introduce additional provider retries
or independent network timeout handling in
the hybrid engine.

Timeout handling remains the responsibility
of the provider implementation.

### Rationale

- Preserve deterministic assessment availability.
- Maintain separation of responsibilities.
- Maintain provider independence.
- Keep AI analysis explicitly optional.
- Prevent unintended external requests and costs.
- Prevent unvalidated AI output from affecting results.
- Preserve deterministic finding authority.
- Maintain application-controlled assessment status.
- Support reproducible integration tests.
- Separate provider failures from application defects.
- Maintain backward compatibility with existing
  deterministic assessments.
- Support graceful degradation when external
  AI services are unavailable.

### Alternatives Considered

#### Replace the Deterministic Engine

Modify the existing deterministic engine to execute
AI analysis directly.

Rejected because this would introduce asynchronous
behavior and external provider dependencies into
an otherwise independent application component.

#### Always Execute AI Analysis

Automatically invoke the AI provider for every
assessment.

Rejected because this would introduce unnecessary
external requests, latency, costs and availability
dependencies.

#### Partial Acceptance of AI Responses

Accept individually valid observations from an
otherwise invalid AI response.

Rejected for the current MVP because partial
acceptance would introduce additional complexity
and make response integrity more difficult
to evaluate.

#### Duplicate Eligibility Optimization

Reuse deterministic findings to avoid executing
eligibility rules more than once.

Deferred because the current dataset is small
and no measured performance issue justifies
additional coupling or refactoring.

### Testing Strategy

Use simulated AI providers to verify hybrid
assessment orchestration without requiring
external API requests.

Automated tests cover:

- Deterministic-only assessments.
- AI execution eligibility.
- Missing provider configuration.
- Historical candidate limits.
- Provider context isolation.
- Cancellation signal forwarding.
- Successful AI analysis.
- Completed analysis without observations.
- Validated extracted details.
- Finding consolidation.
- Assessment status recalculation.
- Provider failure degradation.
- Invalid AI output rejection.
- Raw provider error message protection.
- Cancellation behavior.
- Application error propagation.
- Assessment metadata preservation.
- Input immutability.
- Assessment isolation.
- Final response schema compliance.

Extend shared contract tests to verify that
extracted details are accepted only for completed
AI analysis.

Use controlled defects to verify that automated
tests detect violations of critical orchestration
rules.

### Smoke Test Strategy

Maintain separate smoke tests for provider-level
integration and hybrid assessment orchestration.

Provider-level smoke test:

- File: apps/api/scripts/ai-smoke.ts
- Command: npm run ai:smoke

Hybrid assessment smoke test:

- File: apps/api/scripts/hybrid-smoke.ts
- Command: npm run hybrid:smoke

Use native Node.js assertions to verify hybrid
smoke test outcomes without introducing additional
dependencies.

Execute the following scenarios:

| ID     | Scenario                      | Expected AI status |
| ------ | ----------------------------- | ------------------ |
| HS-001 | Real Gemini integration       | COMPLETED          |
| HS-002 | Deterministic-only assessment | NOT_REQUESTED      |
| HS-003 | Incomplete issue assessment   | SKIPPED            |
| HS-004 | Simulated provider failure    | FAILED             |

Execute one real Gemini request and simulate
the remaining scenarios locally.

Use a deterministic assessment as the baseline
for finding preservation checks.

Verify that the provider is not invoked when
AI analysis is disabled or the issue is ineligible.

Validate every final assessment against the
shared ValidationResultSchema.

After successful initialization, attempt all
four scenarios even if an individual scenario
fails.

Return a non-zero process exit code when any
smoke test scenario fails.

Keep live provider verification outside the
default CI pipeline to avoid external service
dependencies, credential requirements and
uncontrolled API costs.

Include TypeScript smoke test scripts in the
existing API type-checking configuration.

Smoke test success demonstrates integration
functionality, not AI semantic accuracy.

### Trade-offs

- Some deterministic eligibility rules execute twice.
- Generic failure reasons reduce public diagnostic detail.
- Strict rejection may discard otherwise useful AI findings.
- Provider cancellation remains cooperative.
- Extracted details remain optional in the shared
  response contract for backward compatibility.
- Assessment timestamps represent initial assessment
  creation rather than AI analysis completion.
- The public assessment result does not expose
  detailed token usage or latency measurements.
- No automatic provider fallback is implemented.
- Valid Gemini configuration is required to initialize
  the hybrid smoke test, including its simulated scenarios.

Repeated eligibility checks will be reconsidered
when performance measurements justify optimization.

### Consequences

ConstructQA can execute deterministic assessments
independently of AI provider availability.

AI analysis becomes an optional enhancement rather
than a mandatory assessment dependency.

Validated AI findings can increase the assessment
review requirements but cannot override deterministic
findings or assign ERROR severity.

A failed or skipped AI analysis does not invalidate
the deterministic assessment.

The assessment result explicitly communicates
whether AI analysis was requested, skipped,
completed or unsuccessful.

A NO_BLOCKING_FINDINGS assessment does not represent
engineering approval or construction safety
certification.

Completed AI analysis does not establish semantic
accuracy.

The hybrid engine is available at the application
layer, while HTTP integration remains deferred
to M4.7.

Formal AI quality evaluation remains deferred
to M4.8.

### Related Documentation

- docs/PROJECT_BRIEF.md
- docs/BUSINESS_RULES.md
- docs/AI_OUTPUT_VALIDATION_RULES.md
- docs/HYBRID_ASSESSMENT_RULES.md

### Verification

- Shared contract tests: Passed.
- Hybrid engine tests: Passed.
- Deterministic-only behavior: Verified.
- AI eligibility checks: Verified.
- Missing provider configuration: Verified.
- Provider context isolation: Verified.
- Historical candidate limits: Verified.
- Successful AI analysis: Passed.
- Extracted details validation: Passed.
- Finding consolidation: Passed.
- Assessment status recalculation: Passed.
- Provider failure degradation: Verified.
- Invalid AI output rejection: Verified.
- Raw provider error message protection: Verified.
- Cancellation behavior: Verified.
- Application error propagation: Verified.
- Assessment metadata preservation: Verified.
- Input immutability: Passed.
- Assessment isolation: Passed.
- Controlled defects: Passed.
- HS-001 — Real Gemini integration: Passed.
- HS-002 — Deterministic-only assessment: Passed.
- HS-003 — Incomplete issue assessment: Passed.
- HS-004 — Graceful degradation: Passed.
- Smoke test type checking: Passed.
- Full regression tests: Passed.
- Total automated tests: Passed.
- Coverage thresholds: Passed.
- Local quality gates: Passed.
- CI execution: Passed.

## ADR-025 — Optional AI Assessment API Integration

- Date: 2026-12-07
- Status: Accepted
- Milestone: M4.7

### Context

ConstructQA exposes deterministic construction
issue assessments through POST /api/assessments.

The hybrid assessment engine introduced in M4.6
supports optional AI analysis, validated AI findings
and graceful degradation.

The API must expose hybrid assessment functionality
without breaking existing request bodies or
deterministic assessment behavior.

### Decision

Retain POST /api/assessments as the assessment
endpoint.

Introduce enableAI as an optional query parameter.

Accept only the literal values true and false.

Disable AI analysis by default.

Reject unknown query parameters, repeated parameters
and unsupported values.

Keep the existing IssueDraftSchema request body
unchanged.

Keep AI execution options separate from construction
issue domain data.

Use the existing deterministic engine for requests
that do not enable AI.

Use the hybrid assessment engine for requests
that explicitly enable AI.

Preserve existing deterministic engine dependency
injection for backward compatibility.

Inject the hybrid engine and AI provider through
the application factory.

Keep provider initialization outside the application
factory to preserve deterministic testing.

Introduce AI_PROVIDER as a server-side configuration
option.

Support none and gemini as provider values.

Default to none when no provider is configured.

Initialize the selected provider once during
server startup and reuse it across requests.

Reject invalid explicit provider configuration
during server initialization.

Load local environment files when available without
requiring them for deterministic execution.

Preserve the existing request body size limit,
error response contract and health endpoint.

Return HTTP 200 when an assessment is successfully
produced, including assessments with failed or
skipped AI analysis.

Return HTTP 500 for unexpected application errors.

Do not expose raw provider error messages,
credentials or provider configuration.

Do not allow clients to override models, prompts,
timeouts or historical candidate limits.

### Rationale

- Maintain backward compatibility.
- Separate domain data from execution options.
- Prevent unintended AI requests and costs.
- Preserve deterministic assessment availability.
- Maintain application-controlled assessment authority.
- Support dependency injection and reproducible tests.
- Keep external provider configuration server-side.
- Maintain consistent HTTP response semantics.
- Avoid duplicating hybrid orchestration logic
  inside HTTP routes.

### Alternatives Considered

#### Extend the Issue Draft Body

Add AI execution options directly to the
construction issue draft.

Rejected because execution configuration does not
belong to the construction issue domain model.

#### Introduce a Request Envelope

Replace the current request body with separate
draft and options objects.

Rejected because it would introduce an unnecessary
breaking change to the existing API contract.

#### Introduce a Separate Hybrid Endpoint

Create a dedicated endpoint for AI-assisted
assessments.

Rejected because deterministic and hybrid
assessments represent the same application
operation with different execution options.

#### Always Enable AI

Execute AI analysis for every eligible request.

Rejected because it would introduce unnecessary
external dependencies, latency and API costs.

#### Return HTTP Errors for Provider Failures

Return HTTP 500 or HTTP 503 whenever AI analysis
fails.

Rejected because the application can still return
a valid deterministic assessment.

### Provider Initialization

The application factory accepts an optional
AIProvider dependency.

The server entry point is responsible for
constructing the configured provider.

Provider configuration is validated during startup.

Missing optional provider configuration does not
prevent deterministic API execution.

Invalid explicit Gemini configuration prevents
successful server startup.

Provider initialization does not establish
remote provider availability.

### Testing Strategy

Extend the shared schema tests to verify query
parameter validation and default behavior.

Test provider factory configuration without
executing external requests.

Use Fastify injection with simulated providers
to verify HTTP integration.

Verify:

- Backward compatibility.
- Explicit AI opt-in.
- Query parameter validation.
- Request body validation.
- AI execution eligibility.
- Successful hybrid assessments.
- Finding consolidation.
- Historical project isolation.
- Provider failure degradation.
- Invalid AI output rejection.
- Application error propagation.
- Assessment isolation.
- Health endpoint independence.

Retain all existing deterministic acceptance
scenarios as regression tests.

Use controlled defects to verify detection
of critical API contract violations.

### HTTP Smoke Test Strategy

Introduce an HTTP smoke test that communicates
with a running local API using native fetch.

Smoke test file:

apps/api/scripts/api-smoke.ts

Execution command:

npm run api:smoke

Verify the following scenarios:

| ID     | Scenario                 | Expected result         |
| ------ | ------------------------ | ----------------------- |
| AS-001 | Deterministic assessment | HTTP 200, NOT_REQUESTED |
| AS-002 | Real hybrid assessment   | HTTP 200, COMPLETED     |
| AS-003 | Explicitly disabled AI   | HTTP 200, NOT_REQUESTED |
| AS-004 | Ineligible issue         | HTTP 200, SKIPPED       |
| AS-005 | Invalid query parameter  | HTTP 400                |
| AS-006 | Invalid request body     | HTTP 400                |

Only AS-002 requires a real Gemini request.

Validate successful and error responses using
the shared response schemas.

Keep live provider smoke tests outside
the default CI pipeline.

### Security Boundaries

Provider credentials remain server-side.

AI execution requires explicit client opt-in
and configured provider availability.

Client opt-in is not an authorization mechanism.

Project-scoped context is not an access control
mechanism.

Authentication, authorization, rate limiting
and AI consumption quotas are outside the
scope of this milestone.

Unrestricted public access to paid AI execution
is not approved.

### Trade-offs

- Separate deterministic and hybrid execution
  paths preserve existing dependency injection
  but introduce a small routing branch.
- Strict query validation rejects unsupported
  client options rather than ignoring them.
- Provider failures return HTTP 200, requiring
  clients to inspect AI analysis status.
- Invalid explicit provider configuration
  prevents server startup.
- The health endpoint does not report
  provider availability.
- HTTP client disconnection is not propagated
  to the provider.
- AI usage metrics are not exposed through
  the public response contract.

### Consequences

Existing deterministic API clients remain
compatible without request body changes.

Clients can explicitly request hybrid
assessments through a query parameter.

Deterministic assessment availability is
preserved when AI analysis fails.

The API exposes validated extracted details
and consolidated findings through the existing
shared response contract.

AI provider configuration remains independent
of request handling.

Formal AI quality evaluation remains pending
until M4.8.

Frontend integration remains deferred
to M5.

### Related Documentation

- docs/PROJECT_BRIEF.md
- docs/BUSINESS_RULES.md
- docs/AI_OUTPUT_VALIDATION_RULES.md
- docs/HYBRID_ASSESSMENT_RULES.md
- docs/API_CONTRACT.md
- docs/TRACEABILITY_MATRIX.md

### Verification

- Shared query contract tests: Passed.
- Provider factory tests: Passed.
- HTTP hybrid integration tests: Passed.
- Backward compatibility: Verified.
- Deterministic acceptance scenarios: Passed.
- Query parameter validation: Passed.
- Request body validation: Passed.
- AI opt-in behavior: Verified.
- AI eligibility: Verified.
- Finding consolidation: Verified.
- Provider failure degradation: Verified.
- Invalid AI output rejection: Verified.
- Application error propagation: Verified.
- Health endpoint independence: Verified.
- Controlled defects: Passed.
- AS-001 — Deterministic assessment: Passed.
- AS-002 — Real hybrid assessment: Passed.
- AS-003 — Explicitly disabled AI: Passed.
- AS-004 — Ineligible issue: Passed.
- AS-005 — Invalid query parameter: Passed.
- AS-006 — Invalid request body: Passed.
- Provider-disabled manual verification: Verified.
- Full regression tests: Passed.
- Total automated tests: Passed.
- Coverage thresholds: Passed.
- Local quality gates: Passed.
- CI execution: Passed.

## ADR-026 — Deterministic AI Evaluation

- Status: Accepted
- Milestone: M4.8

### Context

Schema compliance and textual grounding do not establish
semantic correctness.

### Decision

Use 40 synthetic, human-reviewed scenarios, split into
24 development and 16 holdout cases. Evaluate extraction,
classification and duplicate identifiers deterministically.

Reuse the hybrid assessment engine through an
instrumented provider. Execute scenarios sequentially
with explicit execution and token limits.

Persist evaluation results as JSON and Markdown with
reproducibility metadata. Require explicit authorization
for live and holdout executions.

### Rationale & Trade-offs

This approach is reproducible and avoids LLM-as-judge
bias. Exact matching may reject valid extraction variants,
and synthetic data limits generalizability.

### Verification

- Evaluation infrastructure: Passed.
- Pre-baseline coverage hardening: Passed.
- Initial live pilot: Completed.
- Runtime verification pilot: Completed.
- Runtime deviation ENV-001: Closed.
- Pilot extraction failures: Registered for analysis.
- Development baseline: Completed (24/24; 11 passed).
- Holdout evaluation: Pending.

## ADR-027 — Preserve Provider Error Diagnostics

**Date:** 2026-12-08

**Status:** Accepted

### Context

Two development baseline executions were interrupted
by provider failures reported as generic PROVIDER_ERROR
instances.

Google AI Studio provided evidence consistent with
HTTP 503 responses.

### Decision

Preserve validated HTTP status metadata throughout
provider normalization, telemetry, and evaluation
reporting.

Classify HTTP 503 as SERVICE_UNAVAILABLE.

### Rationale & Trade-offs

Structured diagnostics improve failure investigation
without exposing raw provider messages or stack traces.

The change improves observability but does not provide
automatic recovery.

### Verification

- Provider and telemetry tests: Passed.
- Report diagnostics tests: Passed.
- Integration tests: Passed.
- Controlled defect verification: Passed.
- Local quality gates: Passed.
- CI verification: Passed.

---

## ADR-028 — Controlled Evaluation Retries and Budget Protection

- Date: 2026-12-08
- Status: Accepted
- Milestone: M4.8.6b

### Context

Two development runs stopped after provider failures with unknown token usage.
Observability was improved in ADR-027, but recovery remained unavailable.

### Decision

Use opt-in, bounded retries only for normalized HTTP 503 failures in the
evaluation runner. Authorize and instrument each attempt independently.
Reserve estimated usage for eligible failures and stop on unresolved usage.
Keep semantic scoring unchanged and report recovery separately.

### Rationale & Trade-offs

This enables controlled recovery without hiding failures or treating missing
usage as zero. Reservations can reduce execution capacity and do not guarantee
an actual spending ceiling. Backoff increases elapsed time. Live recovery
and provider availability remain uncertain.

### Verification

- API tests: 1074 passed, including 10 retry integration tests.
- API coverage: 99.23% statements, 97.80% branches, 100% functions, 99.22% lines.
- Evidence commit: `5aa22d7`.
- Runtime deviation ENV-002: Closed for live evaluation; Node.js 24 recorded in both subsequent reports. Historical quality log remains Node.js 22 evidence.
- Complete development baseline: Passed operationally; no provider errors.
- Live recovery: Verified in DEV-007 during v1.1.0 regression; one HTTP 503 recovered on attempt two. OPR-001 closed for recoverable interruption scope.

See [Retry and Budget Policy](RETRY_AND_BUDGET_POLICY.md).

---

## ADR-029 — Evidence-Based Prompt Optimization

- Date: 2026-12-08
- Status: Accepted
- Milestone: M4.8.6c.4

### Context

Development run `8c2cadff-1e88-4750-8cf0-d0f989c0676c` completed 24/24 scenarios, with 11 passes, 79.37% extraction accuracy and one grounding rejection.

### Decision

Introduce prompt version 1.1.0 to improve extraction granularity, component specificity, null handling, source boundaries, duplicate detection, temporal reasoning, independent classification and prompt injection resistance.

Preserve the model configuration, datasets, scoring rules and validation architecture.

### Rationale & Trade-offs

A controlled prompt-only change enables direct comparison against the established baseline.

Additional instructions and synthetic examples may improve semantic accuracy but increase input token consumption and introduce overfitting risks.

Prompt instructions alone do not guarantee semantic correctness or resistance to prompt injection.

### Verification

- Prompt version 1.1.0 implemented.
- Existing prompt builder tests preserved.
- Fourteen additional contract tests passed.
- Five controlled defects detected.
- Local quality gates passed.
- Development semantic regression: Completed; 17/24 passed, 58/66 fields correct, zero grounding rejections. Three quantitative objectives unmet.
- CI verification: Passed.
- Configuration freeze and holdout: Pending.

---

## ADR-030 — Final Targeted Prompt Refinement

- Date: 2026-12-08
- Status: Accepted
- Milestone: M4.8.6c.7

### Context

Prompt version 1.1.0 improved the development scenario pass rate from 45.83% to 70.83% and extraction accuracy from 79.37% to 87.88%.

Four semantic findings remain open: EXT-001, EXT-002, EXT-003 and CON-001.

### Decision

Introduce prompt version 1.2.0 as the final planned development optimization.

Refine extraction granularity, condition null handling, contradictory claim extraction, component qualifiers and temporal reasoning.

Preserve duplicate detection, prompt injection instructions, model configuration, datasets, evaluation criteria and validation architecture.

### Rationale & Trade-offs

A targeted refinement reduces the risk of disturbing previously successful behavior.

Exact-match scoring limitations remain documented. Additional prompt instructions may increase token consumption and introduce unintended semantic regressions.

Further optimization requires explicit justification rather than pursuing perfect synthetic benchmark performance.

### Verification

- Prompt version 1.2.0: Implemented.
- Targeted contract tests: 53 passed.
- Additional contract tests: 8.
- Controlled defect verification: 4/4 passed.
- Obsolete prompt version references: Reviewed.
- Local quality gates: Passed.
- CI verification: Pending.
- Final development regression: Completed; 20/24 passed, 63/66 fields correct, all numeric development targets met. Two scenario regressions and one missed ambiguity remain.
- Configuration freeze: Pending.
- Holdout evaluation: Pending.

Contract verification does not establish semantic correctness. Remaining findings must be evaluated using live regression evidence.

---

## ADR-031 — Select and Freeze AI Evaluation Configuration

- Date: 2026-12-08
- Status: Accepted
- Milestone: M4.8.6c.9

### Context

Prompt 1.2.0 achieved 83.33% scenario pass rate, 95.45% extraction accuracy,
90.91% condition accuracy and 100% duplicate identifier precision and recall.
Four scenarios failed; ambiguity recall fell to 75%.

### Decision

Select v1.2.0 at evaluated commit `40c3cf50fea542033c656e062352a84799be1b02`.
Stop development tuning and freeze the configuration and proposed holdout gates
in AI_EVALUATION_PLAN.md before any live holdout execution.

### Rationale & Trade-offs

All numeric development objectives were met. Residual extraction and ambiguity
limitations remain; measured token usage increased 47.65% versus baseline.
Synthetic development results do not establish generalization or production readiness.

### Verification

Final development regression complete; 24 paired definitions and deterministic
finding arrays identical across three reports. No schema or grounding rejections.
Freeze documentation commit, CI, holdout preflight and live holdout pending.
The project owner approved prompt version 1.2.0,
the frozen evaluation configuration, the holdout
acceptance criteria and the documented residual
limitations.

No further development prompt optimization is
authorized before holdout evaluation.

## ADR-032 — AI Integration Acceptance and M4 Closure

- Date: 2026-12-08
- Status: Accepted
- Milestone: M4.8.7

### Context

The frozen v1.2.0 configuration achieved a 75% scenario pass rate, 90.48% extraction accuracy and 100% duplicate identifier precision and recall on the independent holdout dataset.

Three acceptance criteria failed due to a single case-sensitive grounding rejection. Deterministic findings were preserved.

### Decision

Accept the AI integration with documented limitations for the experimental MVP and close M4.

Proceed to M5 without further prompt optimization or holdout execution.

### Rationale & Trade-offs

The observed limitations do not justify delaying the web application milestone. Strict grounding and graceful degradation remain preferable to accepting unverified AI output.

This decision does not establish production readiness or full compliance with the frozen acceptance criteria.

### Verification

- Holdout execution: 16/16 scenarios.
- Scenario pass rate: 75%.
- Strict holdout acceptance: FAIL.
- Milestone decision: CONDITIONAL GO.
- Final evidence: docs/QUALITY_REPORT_M4.md.
- Production readiness: Not established.

---

## ADR-033 — Design System and Frontend Foundation

- Date: 2026-12-10
- Status: Accepted
- Milestone: M5.2

### Context

The M1 frontend remained a Vite placeholder with generic styling, unbundled typography, non-strict TypeScript configuration, and a misleading "Operational" label for backend health. Before building the Issue Inspector editor and inspection report (M5.3–M5.5), `@constructqa/web` required an intentional visual identity, centralized design tokens, accessible controls, and strict type safety.

### Decision

Adopt a Technical Editorial design system and minimal application shell in `@constructqa/web` using custom CSS tokens without introducing a UI framework, router, or global state library:

- Establish brand identity as `ConstructQA` (no trailing period) with The Reference Point SVG symbol in both the header and `public/favicon.svg`, and remove unused Vite template assets (`icons.svg`, `hero.png`).
- Bundle `Instrument Sans Variable` and `IBM Plex Mono` locally via Fontsource with `lucide-react` icons, avoiding external font network requests.
- Centralize warm-paper palette, typography scale, spacing scale, square geometry, and `:focus-visible` tokens in `src/styles/tokens.css`, `typography.css`, and `global.css`.
- Enforce WCAG 2.2 AA contrast discipline: reuse `#666B61` as `--color-border-strong` for interactive control boundaries (WCAG SC 1.4.11 >= 3:1), reserve `#B9BCB2` for decorative dividers, and restrict `#C24D28` to `#FAF9F5` surfaces, focus rings, symbol geometry, or white-text fills rather than small text on `#F2F0E9`.
- Build an honest M5.2 shell (`Brand`, `AppHeader`, `SystemStatus`, `Issue Inspector` header, `Describe / Inspect / Review` foundation outline, and governance footer: `Experimental MVP`, `Advisory assessment`, `Human review required`) preserving the abortable `/api/health` client with discreet `API checking` / `API connected` / `API unavailable` status and manual retry.
- Enable `strict`, `noUncheckedIndexedAccess`, and `forceConsistentCasingInFileNames` in `apps/web/tsconfig.app.json`.

### Rationale & Trade-offs

Custom CSS tokens and locally bundled fonts keep the bundle small, deterministic, and free of framework churn while matching the technical documentation aesthetic appropriate for construction QA. Separating API connectivity from full system health prevents misleading users when AI or downstream capabilities are unverified.

Trade-offs: custom CSS requires explicit maintenance as UI complexity grows; no formal trademark similarity check or formal accessibility certification has been performed; automated frontend component and browser E2E tests are deferred to M6; `@fontsource/ibm-plex-mono` weight imports emit additional non-Latin font subsets into `dist/assets` (loaded lazily by browsers via `unicode-range`).

### Verification

- Implementation commit: `0c4547b`.
- Local quality gates: Passed (ESLint 0 warnings, Prettier, strict workspace builds, test typecheck, API 1088 tests passing at 99.23% statements / 97.80% branches / 100% functions / 99.22% lines).
- Shared contract tests: Passed (159 tests).
- Production bundle audit (`apps/web/dist/`): Passed (bundled `.woff2` fonts present; zero external font URLs or Vite template assets).
- Owner manual browser verification on `0c4547b`: Passed (brand and favicon rendering, local fonts with zero external requests in DevTools, API connected/unavailable/retry lifecycle, responsive layout at 320/768/1440 px, and keyboard focus navigation).
- CI execution on `0c4547b`: Passed (reported by project owner).

---

## ADR-034 — Project Context Endpoint and Issue Editor

- Date: 2026-12-10
- Status: Accepted
- Milestone: M5.3

### Context

The Issue Inspector editor required synthetic project, location, and document records without duplicating the backend dataset in the frontend. The editor also needed to support incomplete issue drafts while keeping live assessment execution scoped to upcoming milestones.

### Decision

- Expose a minimal read-only `GET /api/context` endpoint returning `projects`, `locations`, and `documents` validated through a shared `ProjectContextSchema`, intentionally excluding historical issues.
- Link `@constructqa/shared` into `@constructqa/web` so the editor consumes domain types and validates drafts against `IssueDraftSchema` directly.
- Build the Issue Inspector editor with project-scoped location filtering (clearing incompatible locations on project change), a project reference panel, free-text optional document reference, optional metadata-only evidence items with required file names, and a default-off AI analysis toggle.
- Synchronize manual refresh and submission checks with backend reachability so mid-session API outages disable dependent controls while preserving the user's drafted fields.
- Block completely empty form submissions in the UI with a clear notice while still permitting partially incomplete drafts to reach inspection.

### Rationale & Trade-offs

Serving context from the API maintains a single source of truth for synthetic project data and exercises realistic loading, offline, and recovery flows. Preventing completely empty submissions avoids accidental noise in the UI without weakening backend validation rules, which continue to accept empty drafts.

Trade-offs: introduces a small read-only endpoint and API contract update; switching projects clears prior locations rather than allowing mismatched selections from the dropdown; live assessment execution and automated frontend UI tests remain deferred to M5.4–M5.5 and M6.

### Verification

- Shared context schema tests: Passed.
- API context endpoint integration tests: Passed.
- Local quality gates and workspace builds: Passed.
- Owner manual browser verification (context loading, incomplete drafts, empty-form guard, mid-session backend outage and recovery, responsive layout): Passed.
- CI execution: Passed.

---

## ADR-035 — Inspection Report and Annotated Findings

- Date: 2026-12-10
- Status: Accepted
- Milestone: M5.4

### Context

Users needed a clear, honest presentation of assessment results showing the exact submitted issue draft, deterministic findings, optional AI analysis status, extracted details, and human-review boundaries without fabricating inline highlights or approval claims.

### Decision

- Wire a typed frontend assessment client calling `POST /api/assessments` with explicit `enableAI` opt-in, validating responses against `ValidationResultSchema` and parsing structured API errors.
- Render the inspection report as a full-width Technical Editorial sheet below the editor, containing assessment metadata, derived status (`Incomplete`, `Needs review`, `No blocking findings` — explicitly not formal approval), severity/source summary counts, a dedicated AI analysis panel (`Not requested`, `Completed`, `Skipped`, `Failed`), a read-only submitted draft snapshot, numbered findings separating `Deterministic rule` from `AI advisory`, verbatim grounded evidence excerpts, related historical issue identifiers, recommendations, and a human-review disclaimer.
- Hide internal finding codes and raw technical field paths from user-facing annotations, displaying readable field names instead.
- Show the selected structured location as a reference line beneath AI-extracted `Reported location` to assist human cross-checking, while keeping the frozen M4 AI context untouched and deferring root-cause resolution of text-versus-location mismatch detection to M6 exploratory defect tracking.
- Refine evidence metadata entry to a confirm-to-add composer with explicit confirmation feedback, live item count, and an unconfirmed-input guard before submission.

### Rationale & Trade-offs

Connecting the real assessment endpoint in M5.4 allows live verification of deterministic and advisory AI states without fabricated placeholders. Separating deterministic findings from AI status prevents degraded AI failures from being mistaken for clean assessments.

Trade-offs: advanced application resilience states (stale-result warnings on post-inspection edits, structured error details, and explicit cancellation/retry flows) remain deferred to M5.5; automated UI component and end-to-end tests remain deferred to M6; cross-checking text against selected location metadata remains manual until the M6 defect fix.

### Verification

- Local quality gates, workspace builds, and backend regression tests: Passed.
- Owner manual browser verification (incomplete, warning, and no-blocking flows; AI skipped/completed/degraded display; confirm-to-add evidence flow; readable annotations; responsive layout): Passed.
- CI execution: Passed.

---

## ADR-036 — Application States, Stale Result Prevention, and Draft Persistence

- Date: 2026-12-10
- Status: Accepted
- Milestone: M5.5

### Context

After wiring live assessments in M5.4, editing a draft left previous findings visible without warning that results were outdated. The application also needed explicit loading and cancellation controls for slower AI requests, structured error reporting with retry recovery, smooth edit-and-reassess navigation, and protection against losing drafted input across browser reloads or development server restarts.

### Decision

- Detect stale results by comparing a canonical snapshot of the current editor state, evidence metadata, and AI opt-in setting against the last inspected submission; display a warning banner with a direct re-inspection action and switch the primary submit label to `Re-inspect issue` until the draft matches or is re-inspected.
- Add an explicit in-flight loading state distinguishing deterministic and AI-assisted runs, with cancellation via `AbortController` and monotonic request tracking to prevent out-of-order updates.
- Display typed error panels separating network outages, structured API errors (including field details when provided), and invalid responses, offering retry and dismiss actions while preserving the current draft and prior valid report.
- Add an `Edit draft` action in the report header and reduced-motion-aware focus and scroll transitions between the editor and report.
- Persist the in-progress draft and evidence composer in tab-scoped `sessionStorage`, validated safely against shared schemas and cleared on `Reset draft`.

### Rationale & Trade-offs

Explicit stale-result warnings prevent users from acting on outdated findings after modifying a report. Preserving drafts in `sessionStorage` protects user input during accidental reloads or local development restarts without leaking state across new tabs.

Trade-offs: previous inspection reports are intentionally not persisted across full page reloads so users always re-inspect against a live backend; automated component and end-to-end verification of these state transitions remains deferred to M6; two exploratory semantic gaps discovered during manual testing (text-versus-selected-location and text-versus-discipline/document mismatches) remain tracked for M6 without modifying the frozen M4 AI configuration.

### Verification

- Local quality gates, workspace builds, and backend regression tests: Passed.
- Owner manual browser verification (stale banner and revert behavior, re-inspection, cancellation, backend outage recovery, edit-and-reassess focus, and reload draft persistence): Passed.
- CI execution: Passed.

---

## ADR-037 — Responsive Hardening and M5 Closure

- Date: 2026-12-10
- Status: Accepted
- Milestone: M5.6

### Context

With the Technical Editorial design system, project context integration, Issue Inspector editor, Inspection Report, and application states implemented across M5.2–M5.5, final verification identified narrow-viewport wrapping risks on long technical identifiers, mobile input zoom behavior, high-contrast focus safeguards, and outdated frontend workspace documentation.

### Decision

- Harden responsive layouts for `320px`, `768px`, and `1440px` viewports by adding defensive text wrapping on long identifiers and report content, raising mobile form control font sizes to `16px` to prevent browser auto-zoom, expanding mobile button touch targets, and stacking action bars cleanly on narrow screens.
- Add forced-colors media query safeguards to preserve visible focus rings and control boundaries in high-contrast modes.
- Update the frontend workspace documentation to match the completed M5 structure and separate-terminal development workflow.
- Close Milestone M5 and proceed to M6 (Quality & Evaluation), where automated frontend component testing, Playwright end-to-end testing, accessibility audits, and tracked exploratory defects (including the text-versus-structured-metadata semantic gaps) will be addressed.

### Rationale & Trade-offs

Completing responsive and accessibility hardening before closing M5 ensures a solid baseline for M6 automated and exploratory QA without expanding frontend architecture or introducing new dependencies.

Trade-offs: formal WCAG certification is not claimed; cross-browser, axe-core, and automated UI regression coverage remain pending until M6; previously identified text-versus-location and text-versus-discipline/document AI context gaps remain open as tracked exploratory findings for M6 rather than reopening frozen M4 artifacts.

### Verification

- Local quality gates, strict workspace builds, shared contract tests, and backend regression tests: Passed.
- Production bundle audit (bundled local fonts, custom favicon, no external font requests or Vite template assets): Passed.
- Owner manual browser verification (responsive layouts at `320px`/`768px`/`1440px` and `200%` zoom, keyboard navigation, local font loading, and clean console): Passed.
- CI execution: Passed.

---

## ADR-038 — Structured Metadata Context Enrichment and Prompt v1.3.0 (GitHub Issue #2)

- Date: 2026-12-11
- Status: Accepted
- Milestone: M6.5

### Context

Owner exploratory testing during M5 uncovered two related AI semantic gaps consolidated under GitHub Issue #2 (`DEF-001` and `DEF-002`): free-text issue descriptions naming a conflicting physical unit (`unit 907`) against a selected structured location (`LOC-002` / `Unit 302`) and electrical symptoms (`Light fixtures are not turning on`) paired with `PLUMBING` discipline and plumbing layout `PL-103` were not flagged as inconsistencies. Root cause analysis confirmed that `AIAnalysisContext` omitted resolved location and referenced document metadata, prompt `v1.2.0` limited inconsistency checks to textual fields, and `grounding.ts` did not authorize structured metadata values as supporting evidence for inconsistencies.

### Decision

- Enrich `AIAnalysisContext` and its allowlisted prompt serializer with optional, immutable resolved metadata for the selected project location (`location`: `id`, `building`, `level`, `zone`) and matched project document (`referencedDocument`: `documentNumber`, `title`, `discipline`, `currentRevision`).
- Advance the system prompt from `v1.2.0` to `v1.3.0` (and refine to `v1.3.1` following owner live testing) to cover clear contradictions between free-text content and structured `location`, `discipline`, or `referencedDocument` metadata conservatively using neutral illustrative examples, while preserving all extraction restrictions (extraction remains strictly limited to `title` and `description`), prompt-injection safeguards, and independent multi-category ambiguity detection alongside inconsistencies.
- Extend `grounding.ts` exclusively for `INCONSISTENT_DESCRIPTION` to accept exact, case-sensitive matches against supplied structured metadata alongside a mandatory verbatim excerpt from the issue text (`title`, `description`, or `locationDetails`).
- Preserve all frozen M4 evaluation datasets, scoring logic, and `v1.2.0` holdout reports unchanged; do not rerun the frozen M4 holdout to rewrite historical acceptance scores.

### Rationale & Trade-offs

Resolving both exploratory defects through a single cohesive context, prompt, and grounding update addresses their shared architectural root cause without fragmenting prompt versions or introducing new deterministic heuristics over unstructured text.

Trade-offs: because the frozen M4 holdout remains bound to `v1.2.0`, `v1.3.0` does not claim new holdout benchmark metrics; probabilistic LLM recall on cross-field contradictions remains advisory and requires human verification.

### Verification

- Backend unit and grounding regression tests covering context resolution, strict prompt serialization, `DEF-001`/`DEF-002` evidence grounding, and rejection of metadata-only or extracted metadata outputs: Pending owner local run and CI confirmation.
- Deterministic Playwright E2E smoke suite, strict TypeScript checks, ESLint, and Prettier: Executed during M6.5.
- Live Gemini spot-check of `DEF-001` and `DEF-002`: Deferred to explicit manual verification by the project owner.

---

## ADR-039 — M6 Quality Assurance Architecture, CI Split, and Milestone Closure

- Date: 2026-12-12
- Status: Accepted
- Milestone: M6

### Context

Entering Milestone M6, `@constructqa/web` had no automated tests, root coverage gates skipped `@constructqa/shared`, end-to-end browser and black-box HTTP testing did not exist, and CI did not validate cross-browser behavior or automated accessibility checks. Manual exploratory testing also needed formal charters, risk prioritization, and defect governance without inflating test counts or spending live Gemini quota in CI.

### Decision

- Add a Vitest and React Testing Library unit/component test suite in `@constructqa/web` with layer-appropriate coverage thresholds (`80%` statements, `75%` branches, `80%` functions, `80%` lines), and align `typecheck` and `test:coverage` scripts so all application workspaces (`shared`, `api`, `web`) are enforced together.
- Introduce Playwright TypeScript in an isolated `@constructqa/e2e` workspace inside the monorepo rather than a separate repository, explicitly separating black-box HTTP API tests and real-stack deterministic UI flows (`AI_PROVIDER=none`) from browser route-mocked AI/resilience tests, alongside `@axe-core/playwright` WCAG 2.2 AA and responsive (`320px`/`768px`/`1440px`) checks.
- Split GitHub Actions CI into fast deterministic PR/push checks (static gates, full workspace coverage, and API + Chromium E2E smoke) and a scheduled/manual nightly workflow running full cross-browser regression across Chromium, Firefox, and WebKit, with `AI_PROVIDER=none` enforced across all CI runs.
- Document risk-based test strategy, risk matrix, exploratory charters (`EC-01`–`EC-06`), defect log, and `QUALITY_REPORT_M6.md` under `docs/qa/`, preserving owner-triaged UX and cross-browser accessibility notes as post-MVP backlog items rather than reopening M3 deterministic contracts.
- Close Milestone M6 and advance to M7 (Release & Portfolio).

### Rationale & Trade-offs

Keeping `@constructqa/e2e` as a monorepo workspace preserves single-repo traceability and contract alignment with `@constructqa/shared` while keeping browser tests decoupled from fast unit runs. Separating PR smoke from nightly cross-browser regression maintains quick feedback without sacrificing multi-engine coverage or exposing Gemini quota in CI.

Trade-offs: automated `axe-core` and Playwright cross-browser checks do not guarantee formal WCAG certification or identical desktop browser focus preferences (as demonstrated by the owner's Firefox `Skip to main content` manual finding); live Gemini checks remain manual and budgeted.

### Verification

- Full local workspace quality checks (`shared`: 164 tests, `api`: 1,108 tests, `web`: 29 tests, strict builds, typecheck across all four workspaces, ESLint, Prettier): Passed.
- GitHub Actions PR smoke (`quality-checks` + 23 API/Chromium E2E tests) and manual `Nightly Cross-Browser E2E` run (47 tests across API, Chromium, Firefox, and WebKit): Passed.
- Owner exploratory charters (`EC-01`–`EC-06`) across Chrome and Firefox, including live Gemini verification of `v1.3.1` and closure of GitHub Issue `#2`: Completed.

---

## ADR-040 — Single-Service Portable Docker Packaging and Public Demo AI Safeguards

- Date: 2026-12-12
- Status: Accepted
- Milestone: M7.1

### Context

Preparing ConstructQA for a public portfolio demo requires serving both the API and compiled React application without platform-specific coupling, protecting public deterministic endpoints against basic abuse, and strictly restricting live Gemini execution so no unrestricted public AI endpoint exists. Hosting provider selection remains pending until current pricing and operational constraints are evaluated, and introducing Redis or a database is not justified for an experimental MVP.

### Decision

- Adopt single-service same-origin hosting where Fastify serves `/api/*` alongside the compiled frontend bundle (`apps/web/dist`) via `@fastify/static` when `STATIC_WEB_DIR` is configured, with configurable `HOST`, `PORT`, and fail-safe `TRUST_PROXY=false` defaults. Unknown `/api/*` routes continue returning JSON `404` responses, missing static assets return `404` rather than SPA HTML fallback, and non-asset `GET` navigation routes serve `index.html`.
- Package the application in a portable non-root multi-stage Node 24 Docker image with fail-safe production defaults (`AI_PROVIDER=none`, `AI_REQUIRE_DEMO_CODE=true`, `TRUST_PROXY=false`) and a strict `.dockerignore` excluding secrets, Git history, evaluation artifacts, test sources, and local handoff documents.
- Protect `POST /api/assessments` with a bounded in-memory per-IP rate limiter (`429 RATE_LIMITED` with `Retry-After`) that prunes expired entries and fails closed at maximum entry capacity without evicting active rate-limited keys.
- Restrict live AI analysis (`enableAI=true`) using a server-side demo access code (`x-constructqa-demo-code` verified with constant-time SHA-256 digest comparison, redacted from logs, fail-closed when required without a configured code, and entered in memory only on the frontend without browser storage persistence), combined with configurable per-IP, global call, soft token budget, and physical concurrency limits.
- Enforce atomic synchronous admission and budget reservation before dispatching physical provider calls, reconcile reservations against measured token usage upon settlement, account for every physical provider call including retries, hold physical concurrency slots until underlying provider promises settle (preventing client cancellation bypass), and retain unmeasured reservations without automatic refunds. Whenever AI access or limits block execution, preserve deterministic findings and return `AI SKIPPED` with an actionable reason.

### Rationale & Trade-offs

Single-service same-origin Docker packaging eliminates CORS complexity and keeps hosting portable across providers. Returning `AI SKIPPED` on safeguard rejections preserves full deterministic utility for public reviewers while protecting external Gemini quota. Atomic synchronous reservations prevent concurrent burst bypass without introducing distributed infrastructure.

Trade-offs: in-memory counters reset on container restart and do not coordinate across horizontal replicas, so they are operational demo safeguards rather than guaranteed persistent billing limits; external provider spending caps remain mandatory. Misconfiguring `TRUST_PROXY` relative to an unverified proxy topology can weaken per-IP enforcement, and strict fail-closed capacity limits under extreme IP flooding can temporarily affect new visitors.

### Verification

- Shared error contract tests (`RATE_LIMITED`), frontend in-memory demo code tests (verifying zero `sessionStorage` persistence), backend unit/concurrency/cancellation/proxy/static-serving integration tests, strict builds, typecheck, ESLint, Prettier, and Playwright E2E smoke: Passed.
- Production Docker build and runtime smoke verification by project owner (non-root `node` execution, frontend and asset serving, API health, deterministic assessment, AI-disabled `SKIPPED` fallback, JSON `404` on unknown API routes, and non-HTML `404` on missing static assets — also catching and fixing `zod` as a runtime dependency of `@constructqa/shared`): Passed.

---

## ADR-041 — Render Production Deployment, Demo Access UX Refinement, and Project Closure

- Date: 2026-12-12
- Status: Accepted
- Milestone: M7.3

### Context

Following M7.1 portable Docker packaging and M7.2 portfolio documentation, the project owner selected a hosting platform to publish an always-on public demo without cold starts, predictable monthly costs, zero additional paid services, and strict CI-gated deployments. Additionally, sharing restricted live Gemini access with recruiters or during interviews needed a lower-friction option than manually copying and pasting a passcode without weakening server-side protection.

### Decision

- Deploy ConstructQA on Render (Hobby workspace, single Starter instance at $7/month, 512 MB RAM, 0.5 CPU, US East region, no horizontal scaling, no database or persistent disk, managed HTTPS, health check at `/api/health`) using the existing portable `Dockerfile` without adding platform-specific manifests to the repository.
- Gate automatic production deployments on `main` via Render's native `After CI Checks Pass` setting so only CI-verified commits deploy.
- Keep `TRUST_PROXY=false` in production as the fail-safe baseline after verifying that Render connects through an internal `10.x.x.x` reverse proxy without assuming an unverified edge-plus-LB hop count, and set `NODE_OPTIONS=--max-old-space-size=384` within the 512 MB instance limit.
- Support optional one-step hydration of the demo access code from a client-only URL fragment (`#demo-code=...`, never sent over HTTP) into React memory (handling both initial mount under React `StrictMode` and same-tab `hashchange`), immediately stripping the fragment from the address bar via `history.replaceState`, hiding the manual passcode input when access is supplied by link, and never persisting the code in browser storage.
- Publish the live demo URL (`https://construct-qa.onrender.com/`) and Technical Editorial banner in the root README and close Milestone M7 (experimental portfolio MVP complete).

### Rationale & Trade-offs

Render Starter ($7/month) provides predictable fixed hosting costs and avoids free-tier cold starts when recruiters open the portfolio, while keeping the Dockerfile portable across any Docker host. Keeping `TRUST_PROXY=false` eliminates `X-Forwarded-For` spoofing risk at the trade-off of sharing per-IP rate-limit buckets across visitors behind Render's proxy (acceptable for portfolio traffic given `60 req/min` deterministic headroom and passcode-restricted live AI). URL fragment hydration improves demo/recruiter ergonomics without leaking credentials in HTTP requests or server logs, with the trade-off that any shared fragment URL acts as a bearer link and must never be posted publicly.

Trade-offs and residual risks remain explicitly documented: in-memory counters reset on deploy or container restart; external Google Cloud / AI Studio billing limits remain mandatory; ConstructQA remains an experimental advisory MVP, not a production engineering certification system.

### Verification

- Production smoke tests against `https://construct-qa.onrender.com/` (frontend loading, managed HTTPS, `/api/health`, JSON `404` on `/api/unknown`, non-HTML `404` on `/assets/missing.js`, public deterministic assessments, `AI SKIPPED` on missing/invalid demo code, live Gemini `COMPLETED` with valid code, zero credential exposure in Render logs): Passed.
- Render memory verification under 512 MB Starter limit (`NODE_OPTIONS=--max-old-space-size=384`, `AI_MAX_CONCURRENT_CALLS=5`): Observed under 10% RAM usage.
- Owner Firefox production re-verification of `OBS-A11Y-01` (`Skip to main content`): Confirmed working.
- Frontend unit/component tests (including URL fragment hydration and address-bar stripping), ESLint, Prettier, strict builds, typecheck, and Playwright E2E smoke: Passed.

---

## Pending Decisions

None for the completed experimental portfolio MVP scope.
