# ConstructQA — Risk-Based Test Strategy

- **Version:** 1.0.0
- **Milestone:** M6 — Quality & Evaluation
- **Status:** Active
- **Scope:** Experimental portfolio MVP (`@constructqa/shared`, `@constructqa/api`, `@constructqa/web`, and planned `e2e/` workspace)

## 1. Purpose and QA Philosophy

ConstructQA is an experimental AI-assisted quality assurance assistant for construction issue reports. It is not a structural engineering certification system, regulatory compliance tool, or autonomous approval engine.

Testing follows a **risk-based strategy** rather than test-count vanity metrics:

- Prioritize failures that could mislead a human reviewer, hide deterministic errors, conflate failed AI analysis with a clean assessment, leak secrets, or break core submission and revision workflows.
- Place each check at the lowest stable layer where the risk can be observed accurately.
- Keep deterministic regression fast, reproducible, and independent of external LLM availability or cost.
- Treat exploratory manual testing by the project owner as a first-class verification activity, not an afterthought.

## 2. Test Layers and Responsibility Split

| Layer                                              | Workspace / Location                                | Tooling                                       | Current Status                                                      | Primary Risks Covered                                                                                                                                                                                                           |
| -------------------------------------------------- | --------------------------------------------------- | --------------------------------------------- | ------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Contract & schema unit tests                       | `packages/shared/tests`                             | Vitest                                        | Implemented (11 files, 164 tests, 100% coverage)                    | Strict Zod contracts (`IssueDraft`, `ValidationResult`, `ProjectContext`, `AIResponse`, `ApiErrorResponse`), boundary values, normalization                                                                                     |
| Domain, AI pipeline & HTTP integration tests       | `apps/api/tests`                                    | Vitest + Fastify `inject`                     | Implemented (37 files, 1,108 tests, 99.16% stmts / 97.16% branches) | 14 deterministic business rules (BR-001 to BR-014), AI context selection & structured metadata resolution, grounding & output validation, hybrid degradation, HTTP 200/400/413/415/500 contracts, `/api/health`, `/api/context` |
| Frontend unit & component tests                    | `apps/web/tests`                                    | Vitest + React Testing Library + `jsdom`      | Implemented (5 files, 29 tests, 93.90% stmts / 86.84% branches)     | Draft serialization/comparison, `sessionStorage` persistence, empty-draft guard, confirm-to-add evidence flow, report rendering, degraded AI states, cancellation, stale-result banner                                          |
| Black-box HTTP API tests                           | `e2e/tests/api`                                     | Playwright `APIRequestContext`                | Implemented (2 specs, 11 tests)                                     | End-to-end HTTP contracts over real network socket against live Fastify server (`AI_PROVIDER=none`)                                                                                                                             |
| Critical UI E2E flows (real stack)                 | `e2e/tests/ui/inspection-flow.spec.ts`              | Playwright (`chromium`, `firefox`, `webkit`)  | Implemented (2 tests × 3 engines)                                   | Real frontend + Fastify backend (`AI_PROVIDER=none`): context loading, incomplete vs valid submission, edit & re-inspect, evidence confirmation, stale detection, reload persistence                                            |
| UI AI & resilience scenarios (route mocks)         | `e2e/tests/ui/ai-and-resilience.spec.ts`            | Playwright `page.route`                       | Implemented (5 tests × 3 engines)                                   | Deterministic browser verification of `AI COMPLETED`, `AI FAILED` degradation, `AI SKIPPED`, in-flight cancel, API outage, and recovery without external LLM calls                                                              |
| Automated accessibility & responsive checks        | `e2e/tests/ui/accessibility-and-responsive.spec.ts` | `@axe-core/playwright` + Playwright viewports | Implemented (5 tests × 3 engines)                                   | WCAG 2.2 AA automated rule checks (0 violations), keyboard skip-link check, and zero horizontal overflow at `320`, `768`, and `1440` CSS px                                                                                     |
| Manual exploratory & accessibility sessions        | `docs/qa/EXPLORATORY_CHARTERS.md`                   | Human owner in Chrome & Firefox + DevTools    | Completed for M6 (`EC-01`–`EC-06`)                                  | Semantic judgment, AI warning usefulness, visual hierarchy, real screen/keyboard ergonomics, zoom/reflow, unexpected edge cases                                                                                                 |
| Offline/frozen AI evaluation & budgeted live smoke | `apps/api/scripts`                                  | Custom CLI (`evaluate.ts`, `api-smoke.ts`)    | Completed in M4 (frozen `v1.2.0`); live smoke manual only           | Measured LLM extraction, duplicate detection, grounding behavior, latency, and token budget                                                                                                                                     |

## 3. What We Automate vs. What Remains Manual

### Automated (high repeatability, objective oracle)

- Schema validation and exact deterministic business rules (BR-001 through BR-014).
- Grounding rules, candidate allowlisting, and all-or-nothing AI output rejection.
- HTTP status codes, payload size limits (`413`), unsupported content types (`415`), and malformed JSON handling (`400`).
- UI state transitions: empty-draft prevention, evidence confirmation counter/limit, stale-result banner, in-flight cancellation, error recovery, and `sessionStorage` draft persistence.
- Cross-browser smoke/regression of critical flows and `axe-core` rule violations.
- Horizontal overflow checks across target responsive widths (`320`, `768`, `1440` CSS px).

### Manual (human judgment, non-deterministic or experiential oracle)

- Exploratory sessions targeting domain plausibility (for example, whether AI observations catch cross-field mismatches a civil engineer would immediately spot).
- Keyboard ergonomics beyond automated checks: focus order naturalness, focus visibility against paper/surface colors, and `200%` browser zoom readability.
- Visual alignment with the approved Technical Editorial design direction.
- Final triage of real defects, risk acceptance, and release decisions.

## 4. Test Data & Environment Isolation

- **Synthetic dataset only:** All automated and manual tests use synthetic building construction records from `apps/api/src/data/projects.json` (`PRJ-001`, `PRJ-002`, 9 locations, 8 documents, 9 historical issues). No confidential or real project data is used.
- **Controlled AI isolation:** Automated CI suites run strictly with `AI_PROVIDER=none`. Real Gemini API calls are never executed in PR or nightly CI.
- **Explicit separation of E2E vs. mocked UI tests:** Tests that hit the real Fastify server over HTTP are placed in separate spec files from tests that intercept `/api/*` via Playwright `page.route`. Reports never misrepresent mocked UI states as live backend or live LLM verification.
- **Frozen M4 evaluation integrity:** M4 evaluation datasets (`0.2.0`), scoring logic, and holdout results remain frozen. Any controlled fix to AI context or prompting requires a dedicated ADR, version increment, and explicit regression tests rather than retroactive edits to M4 metrics.

## 5. CI/CD Execution Cadence (Implemented in M6.4)

| Pipeline                                                  | Trigger                                  | Scope                                                                                                                                                      | Goal                                                                          |
| --------------------------------------------------------- | ---------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| Quality Checks + PR Smoke (`ci.yml`)                      | Push / PR to `main`, `workflow_dispatch` | ESLint (`--max-warnings 0`), Prettier, build, typecheck, Vitest coverage (`shared`, `api`, `web`), Playwright API + Chromium UI smoke (`AI_PROVIDER=none`) | Fast, deterministic feedback on every change                                  |
| Nightly Cross-Browser & Accessibility (`nightly-e2e.yml`) | Scheduled nightly + `workflow_dispatch`  | Full Playwright suite across Chromium, Firefox, WebKit + responsive + `axe-core` (`AI_PROVIDER=none`)                                                      | Catch browser-engine and layout/accessibility regressions without slowing PRs |
| Live AI Smoke (`npm run api:smoke`)                       | Explicit manual execution by owner only  | Budgeted live Gemini sanity check against local server                                                                                                     | Verify real provider integration on demand without CI token burn              |

## 6. Defect Governance & Exit Criteria for M6

- Real defects discovered during exploratory testing are recorded in `docs/qa/DEFECT_LOG.md` (and tracked in GitHub Issues when published), with exact reproduction steps, observed vs. expected behavior, root cause, and disposition.
- No defect or manual test result is ever fabricated.
- M6 closes when:
  1. Risk strategy, risk matrix, charters, and defect log are documented.
  2. Frontend Vitest + Testing Library suite and workspace coverage/typecheck gates pass.
  3. Playwright `e2e/` workspace (API, real-stack UI, mocked AI/resilience UI, `axe-core`, responsive) runs reproducibly with traces/reports.
  4. CI PR smoke and nightly cross-browser workflows are configured and verified.
  5. Controlled resolution of triaged M5 exploratory defects (if approved via ADR) is implemented and covered by automated regression tests.
  6. Owner executes exploratory charters and records actual results in `docs/qa/QUALITY_REPORT_M6.md`.
