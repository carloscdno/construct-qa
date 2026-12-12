# ConstructQA — M6 Quality Report

- **Date:** 2026-12-12
- **Milestone:** M6 — Quality & Evaluation
- **Scope:** Risk-based QA strategy, frontend unit/component suite (`apps/web`), Playwright E2E workspace (`e2e/`), CI/CD PR + nightly cross-browser pipeline, controlled resolution of exploratory defects (`DEF-001` / `DEF-002`, GitHub Issue `#2`), and owner manual exploratory sessions (`EC-01`–`EC-06`).
- **Recommendation:** **GO for M7 (Release & Portfolio)** as an experimental portfolio MVP.
- **Production readiness:** Not established (public deployment still requires M7 AI access/cost safeguards).

---

## 1. Executive Summary

Milestone M6 established multi-layer, risk-based automated and manual verification across the full ConstructQA stack (`@constructqa/shared`, `@constructqa/api`, `@constructqa/web`, and `@constructqa/e2e`).

Key outcomes:

- **1,301 unit, contract, component, and API integration tests** pass locally and in CI with strict TypeScript checks, zero ESLint warnings, Prettier compliance, and workspace coverage thresholds enforced across all three application packages.
- **23 deterministic Playwright E2E smoke tests** (11 black-box HTTP API + 12 Chromium UI/resilience/`axe-core` WCAG 2.2 AA/responsive) run on every push/PR in GitHub Actions with `AI_PROVIDER=none`, and **47 cross-browser E2E tests** (`api`, `chromium`, `firefox`, `webkit`) passed in GitHub Actions via the nightly cross-browser workflow.
- **Two real exploratory AI defects (`DEF-001`, `DEF-002`, consolidated in GitHub Issue `#2`)** were resolved through a single controlled architectural improvement (`ADR-038`, prompt `v1.3.0` refined to `v1.3.1` after owner live testing caught an ambiguity-suppression regression), covered by backend regression tests, verified live against Gemini by the project owner, and closed in GitHub with evidence.
- **All six manual exploratory charters (`EC-01`–`EC-06`)** were executed by the project owner across Chrome and Firefox. Core behavior passed, one cross-browser manual accessibility observation (Firefox `Tab` behavior on `Skip to main content`) was documented honestly, and three UX enhancements were explicitly triaged as post-MVP backlog items without weakening approved M3 deterministic contracts.

---

## 2. Automated Verification Evidence

### 2.1 Unit, Contract, Component & Integration Suites (`npm run check`)

Executed locally by the project owner and enforced in GitHub Actions (`Continuous Integration / Quality Checks`):

| Workspace             | Test Files | Tests Passed | Statements | Branches | Functions |   Lines | Thresholds Met    |
| --------------------- | ---------: | -----------: | ---------: | -------: | --------: | ------: | ----------------- |
| `@constructqa/shared` |         11 |          164 |    100.00% |  100.00% |   100.00% | 100.00% | Yes (90/85/90/90) |
| `@constructqa/api`    |         37 |        1,108 |     99.16% |   97.16% |   100.00% |  99.14% | Yes (90/85/90/90) |
| `@constructqa/web`    |          5 |           29 |     93.90% |   86.84% |    96.26% |  94.09% | Yes (80/75/80/80) |
| **Total**             |     **53** |    **1,301** |          — |        — |         — |       — | **PASS**          |

Additional static quality gates verified in the same run:

- `eslint . --max-warnings 0`: **PASS** (0 errors, 0 warnings across `shared`, `api`, `web`, and `e2e`).
- `prettier --check .`: **PASS**.
- Strict production builds (`@constructqa/shared`, `@constructqa/api`, `@constructqa/web`): **PASS**.
- Strict TypeScript test/config typecheck (`@constructqa/api`, `@constructqa/web`, `@constructqa/shared`, `@constructqa/e2e`): **PASS**.

### 2.2 Playwright E2E, Accessibility & Responsive Suites (`@constructqa/e2e`)

All Playwright runs enforce `AI_PROVIDER=none` and `reuseExistingServer: false` for the Fastify server so external LLM quota is never consumed in automated testing.

| Suite / Pipeline                          | Scope                                                                                                                                                     | Execution Environment                                | Observed Result                                                            |
| ----------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------- | -------------------------------------------------------------------------- |
| PR Smoke (`ci.yml` / `e2e-smoke`)         | 11 black-box HTTP API tests + 12 Chromium UI tests (real-stack flow, route-mocked AI/resilience, `axe-core` WCAG 2.2 AA, responsive `320`/`768`/`1440px`) | Local WSL + GitHub Actions `ubuntu-latest`           | **23 passed** (0 `axe-core` WCAG 2.2 AA violations; 0 horizontal overflow) |
| Nightly Cross-Browser (`nightly-e2e.yml`) | 11 black-box HTTP API tests + 12 UI/a11y/responsive tests × 3 engines (`chromium`, `firefox`, `webkit`)                                                   | GitHub Actions `ubuntu-latest` (`workflow_dispatch`) | **47 passed** (full cross-browser pass confirmed by owner)                 |

**Explicit separation of real-stack vs. mocked UI tests:**

- `e2e/tests/api/*.spec.ts` and `e2e/tests/ui/inspection-flow.spec.ts` exercise the live frontend against the compiled Fastify server over real HTTP (`AI_PROVIDER=none`).
- `e2e/tests/ui/ai-and-resilience.spec.ts` intentionally uses Playwright `page.route` interception to verify `AI COMPLETED`, `AI FAILED` degraded warnings, `AI SKIPPED`, in-flight cancellation, and API outage recovery deterministically without calling Gemini.

---

## 3. Exploratory Defect Lifecycle & AI Refinement (GitHub Issue `#2`)

| Defect ID | GitHub Issue                                              | Discovery                                                                                 | Root Cause                                                                                                                                      | Resolution                                                                                                          | Verification                                                                              | Final Status          |
| --------- | --------------------------------------------------------- | ----------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- | --------------------- |
| `DEF-001` | [#2](https://github.com/carloscdno/construct-qa/issues/2) | M5.4 owner live testing (`unit 907` vs. `LOC-002 / Unit 302`)                             | `AIAnalysisContext` omitted resolved location metadata; prompt `v1.2.0` and `grounding.ts` did not cover structured location mismatches         | Enriched `AIAnalysisContext`, allowlisted serializer, prompt `v1.3.0` → `v1.3.1`, scoped `grounding.ts` (`ADR-038`) | Backend regression tests (`1,108` API tests) + owner live Gemini verification in `v1.3.1` | **Verified & Closed** |
| `DEF-002` | [#2](https://github.com/carloscdno/construct-qa/issues/2) | M5.5 owner live testing (`Light fixtures are not turning on` under `PLUMBING` + `PL-103`) | `AIAnalysisContext` omitted resolved document metadata; prompt `v1.2.0` and `grounding.ts` did not cover text-vs-discipline/document mismatches | Resolved via same cohesive improvement (`ADR-038`, prompt `v1.3.0` → `v1.3.1`)                                      | Backend regression tests + owner live Gemini verification in `v1.3.1`                     | **Verified & Closed** |

**Value of live exploratory regression testing:** During live verification of `v1.3.0`, the owner observed that while cross-field inconsistencies were now detected, `AMBIGUOUS_DESCRIPTION` was no longer reported on `"there's a crack on a wall"`. Root-cause analysis identified single-finding suppression and overly specific prompt examples. Prompt `v1.3.1` replaced illustrative examples with neutral out-of-dataset examples and reinforced independent multi-category evaluation; owner re-testing confirmed `DEF-001` (both inconsistency and ambiguity), `DEF-002` (trade/document mismatch), and a short clear control draft (`"The electrical outlet is loose."`) all behaved as expected.

**Frozen M4 benchmark integrity:** M4 evaluation datasets (`0.2.0`), scoring logic, and `v1.2.0` holdout reports (`docs/QUALITY_REPORT_M4.md`) were intentionally preserved untouched. No holdout rerun was performed to alter historical benchmark scores.

---

## 4. Manual Exploratory Sessions Summary (`EC-01`–`EC-06`)

Executed by the project owner in **Chrome** and **Firefox** (`2026-12-11` / `2026-12-12`). Full records are preserved in [EXPLORATORY_CHARTERS.md](file:///home/cdno/workspace/constructqa/docs/qa/EXPLORATORY_CHARTERS.md).

| Charter | Area                                                         | Browsers                      | Outcome                            | Key Observations & Disposition                                                                                                                                                                                                                                                                                                   |
| ------- | ------------------------------------------------------------ | ----------------------------- | ---------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `EC-01` | Issue entry, incomplete drafts & evidence composer           | Chrome, Firefox               | **PASS (with UX notes)**           | Empty-draft guard, incomplete draft findings, confirm-to-add evidence, and reset worked as expected. Owner logged 2 post-MVP UX backlog items: duplicate evidence `fileName` warning and bulk "Clear all" evidence button.                                                                                                       |
| `EC-02` | Project context, locations & document references             | Chrome, Firefox               | **PASS (with UX note)**            | Project switching, per-project `PL-103` revisions, and document warnings worked as expected. Lowercase `pl-103` triggered `UNKNOWN_DOCUMENT` per approved M3 case-sensitive policy (`BUSINESS_RULES.md` Section 6); owner chose to preserve M3 contract and record case-insensitive document matching as a post-MVP enhancement. |
| `EC-03` | Assessment lifecycle, stale state, cancellation & resilience | Chrome, Firefox               | **PASS**                           | Stale banner & revert clearing, `Edit draft`, offline detection/recovery, `sessionStorage` reload persistence, and cancellation worked as expected.                                                                                                                                                                              |
| `EC-04` | AI interpretation, cross-field mismatches & trust            | Chrome, Firefox (live Gemini) | **PASS (after `v1.3.1`)**          | Verified deterministic-only (`NO_BLOCKING_FINDINGS`) vs. AI-enabled (`POTENTIAL_DUPLICATE` linking `ISS-002`) separation; caught `v1.3.0` ambiguity suppression; confirmed `v1.3.1` fix across `DEF-001`, `DEF-002`, and clear short-draft control; closed GitHub Issue `#2`.                                                    |
| `EC-05` | Accessibility: keyboard-only, focus visibility & 200% zoom   | Chrome, Firefox               | **PASS with 1 cross-browser note** | Keyboard flow, focus visibility, and 200% zoom passed overall. Owner observed `Skip to main content` appeared on initial `Tab` in Chrome but not in Firefox after a clean reload (recorded as post-MVP cross-browser accessibility follow-up `OBS-A11Y-01`).                                                                     |
| `EC-06` | Responsive layout (`320`/`768`/`1440px`) & visual check      | Chrome, Firefox               | **PASS**                           | Zero horizontal overflow, clean wrapping, and local font loading verified.                                                                                                                                                                                                                                                       |

---

## 5. Residual Risks, Limitations & Post-MVP Backlog

### Accepted Residual Risks for MVP

- **Probabilistic AI behavior (`R-03`, `R-09`):** Prompt `v1.3.1` improved cross-field mismatch detection in owner live tests, but LLM semantic analysis remains advisory and probabilistic; `v1.3.1` does not claim refreshed M4 holdout benchmark numbers.
- **Case-sensitive literal grounding (`HLD-002 / GRD-001`):** Preserved intentionally so grounding is never weakened silently.
- **Accessibility scope (`R-10`):** Zero automated `axe-core` WCAG 2.2 AA violations and manual keyboard/zoom review do not constitute formal WCAG certification.
- **Public deployment safeguards (`R-12`):** Public hosting with Gemini enabled remains blocked until M7 implements access control, rate limiting, and spending limits.

### Post-MVP UX & Accessibility Backlog (Owner-Triaged in M6)

1. **Duplicate evidence `fileName` warning** in the evidence composer (`EC-01`).
2. **Bulk "Clear all" action** for attached evidence metadata (`EC-01`).
3. **Case-insensitive document number / revision lookup** (requires updating `BUSINESS_RULES.md`, deterministic tests, and an ADR; intentionally deferred to preserve M3 contract — `EC-02`).
4. **Firefox desktop `Skip to main content` initial-Tab focus investigation** (`OBS-A11Y-01` — `EC-05`; evaluate browser focus settings vs. `position: fixed` / `:focus-visible` behavior).

---

## 6. Milestone Decision

- **M6 Exit Criteria:** Satisfied (strategy, risk matrix, automated frontend suite, Playwright workspace, PR smoke + nightly cross-browser CI, controlled defect resolution with live verification, and completed owner exploratory sessions).
- **Recommendation:** **Proceed to M7 — Release & Portfolio** (public demo safeguards, architecture/README polish, demo walkthrough, and case study).
