# ConstructQA — Portfolio Case Study

**Role:** Project Owner, Civil Engineer & QA Engineer (4+ years manual web/mobile/API/backend QA, SQL/MongoDB, Playwright TypeScript)  
**Working Principle:** _Build with AI. Validate with evidence. Take ownership of the outcome._

---

## 1. Why I Built ConstructQA

On construction sites, field issue reports often arrive incomplete: missing unit or floor references, outdated drawing revisions, vague defect notes, or duplicates logged by different teams. Those gaps turn into avoidable rework and slow down coordination.

I built **ConstructQA** as an independent portfolio MVP to show how a QA Engineer with a civil engineering background can design, test, and ship an AI-assisted quality workflow—without overselling AI accuracy or pretending an experimental tool can replace human sign-off.

---

## 2. How I Used AI (and Where I Kept Ownership)

I used AI coding assistants to speed up implementation and test scaffolding, while keeping direct ownership over every engineering and quality decision:

- **Product & architecture:** Scope boundaries and all 40 design trade-offs ([DECISION_LOG.md](DECISION_LOG.md)).
- **Code & release control:** Plan approval, code review, Git commits/pushes, and milestone sign-off.
- **Validation:** Every live Gemini test run, exploratory QA session, defect triage, and release-risk decision.

---

## 3. Architecture: Deterministic Core + Advisory AI

LLMs are bad at enforcing strict business rules—they drift and hallucinate. To avoid that, ConstructQA separates hard validation from semantic review:

1. **Deterministic engine first:** 14 exact business rules (`BR-001`–`BR-014`) validate required fields, project/location references, drawing numbers and revisions, cross-discipline checks, and missing evidence. It runs fast, predictably, and with zero external model dependency.
2. **Optional, grounded AI layer:** Runs only when opted in (`enableAI=true`) and after deterministic checks pass. It handles the fuzzy work rules cannot: extracting verbatim component/condition/location spans, flagging ambiguous or contradictory text, and spotting potential duplicates within the same project.
3. **Strict output contract:** Every AI response must pass Zod schema validation and literal, case-sensitive text grounding (`grounding.ts`). AI output can never emit `ERROR` or override deterministic rules. If AI fails or is skipped, the UI flags the degraded state clearly and keeps the deterministic report intact.

---

## 4. Honest AI Evaluation: Why I Accepted a Holdout Fail

Instead of tweaking prompts against hand-picked examples, I built an offline evaluation harness with separate `DEVELOPMENT` (24 cases) and `HOLDOUT` (16 cases) datasets (`v0.2.0`), token/call budgets, and frozen acceptance gates before running the holdout:

| Metric                          | DEV `v1.0.0` | DEV `v1.1.0` | DEV `v1.2.0` | Frozen HOLDOUT `v1.2.0` |
| ------------------------------- | -----------: | -----------: | -----------: | ----------------------: |
| Scenario pass rate              |       45.83% |       70.83% |       83.33% |          75.00% (12/16) |
| Extraction accuracy             |       79.37% |       87.88% |       95.45% |          90.48% (38/42) |
| Condition accuracy              |       52.38% |       72.73% |       90.91% |          85.71% (12/14) |
| Duplicate ID precision / recall |      75% / — |     100% / — |     100% / — |       100% / 100% (3/3) |

**The QA call:** The frozen holdout **failed strict acceptance** on three linked gates (`AI status accuracy`: 93.75% vs. 100%, `semantic coverage`: 93.33% vs. 100%, `grounding rejections`: 1 vs. 0). The cause was a single Spanish test case (`HLD-002 / GRD-001`) where the model returned `"la luminaria"` instead of `"La luminaria"`, triggering a case-sensitive grounding rejection.

I could have loosened the validator or rerun the holdout to force a green scorecard. Instead, I chose to:

- Record the result transparently as **Strict Acceptance: FAIL / Conditional GO for Experimental MVP** ([QUALITY_REPORT_M4.md](QUALITY_REPORT_M4.md)).
- Keep the literal grounding check intact and make `FAILED` AI states unmistakable in the UI, so no user mistakes a failed AI pass for a clean review.

---

## 5. What Manual QA Caught That Automated Tests Missed

Automated tests gave me speed and regression coverage, but four real bugs only surfaced during hands-on testing and production smoke checks.

### 1. Cross-field semantic blind spots (`DEF-001` & `DEF-002`)

While testing live against Gemini, I entered two realistic site-engineer mistakes:

- Writing _"Crack on a wall of unit 907"_ while `LOC-002` (`Building A · Level 03 · Unit 302`) was selected.
- Reporting _"Light fixtures are not turning on"_ under `PLUMBING` with plumbing drawing `PL-103`.

Unit and API suites were green, yet both reports passed with zero inconsistency warnings.

- **Root cause:** `AIAnalysisContext` only sent an opaque `locationId`—dropping the resolved `location` and `referencedDocument` metadata—while prompt `v1.2.0` and `grounding.ts` only checked free-text fields.
- **Fix:** I consolidated both defects under [GitHub Issue #2](https://github.com/carloscdno/construct-qa/issues/2) and fixed the shared root cause (`ADR-038`): added allowlisted metadata to `AIAnalysisContext`, updated the prompt to `v1.3.0`, added scoped structured grounding with a mandatory text anchor, and wrote deterministic regression tests. I left the M4 `v1.2.0` holdout report untouched to preserve benchmark integrity.

### 2. Prompt regression caught in live re-testing (`v1.3.0` → `v1.3.1`)

When I live-tested `v1.3.0`, the new inconsistency warnings worked—but `AMBIGUOUS_DESCRIPTION` stopped firing on _"there's a crack on a wall."_

- **Root cause:** Adding defect-shaped examples to `INCONSISTENT_DESCRIPTION` caused `gemini-3.5-flash-lite` to suppress secondary findings once it flagged an inconsistency.
- **Fix:** In prompt `v1.3.1`, I replaced those examples with neutral out-of-dataset ones and reinforced independent multi-category evaluation. Live re-testing confirmed both warnings on `DEF-001`, the mismatch on `DEF-002`, and zero false positives on a clean control report (_"The electrical outlet is loose."_), closing Issue `#2` with evidence.

### 3. Production Docker crash masked by local dev and CI

Smoke-testing the multi-stage Docker production image failed immediately on startup: `ERR_MODULE_NOT_FOUND: Cannot find package 'zod'`.

- **Root cause:** `zod` lived in `apps/api` `devDependencies` instead of `packages/shared` `dependencies`. Workspace hoisting hid the mistake in local dev and CI, but `--omit=dev` in the production image exposed it immediately.
- **Fix:** Moved `zod` to `@constructqa/shared` `dependencies`. Re-running the container passed all 6 production smoke checks: non-root `node` user, frontend serving, API health, deterministic assessment, `AI SKIPPED` fallback, JSON `404` on unknown API routes, and non-HTML `404` on missing static assets.

### 4. Browser-specific accessibility gap (`OBS-A11Y-01`)

Playwright cross-browser tests (Chromium, Firefox, WebKit) and `@axe-core/playwright` WCAG 2.2 AA scans passed in CI with zero violations. During manual keyboard testing, however, `Skip to main content` appeared on the first `Tab` press after a clean reload in Chrome, but did not appear in desktop Firefox. I logged it honestly as a post-MVP accessibility follow-up rather than assuming a clean automated scan meant clean UX.

---

## 6. Risk-Based Testing & Public Demo Safeguards

### Test coverage by layer

- **`@constructqa/shared`:** 11 test files, 165 tests, 100% coverage.
- **`@constructqa/api`:** 41 test files (>99% statement coverage), covering deterministic rules, AI grounding, atomic concurrency, request cancellation, proxy spoofing, and static-serving HTTP integration.
- **`@constructqa/web`:** 5 test files, 30 Vitest + React Testing Library tests (>94% statement coverage).
- **`@constructqa/e2e`:** Isolated monorepo workspace separating real-stack E2E (`AI_PROVIDER=none`) from explicit `page.route` AI/resilience mocks—23 tests on every PR (`api` + `chromium`) and 47 cross-browser tests (`chromium`, `firefox`, `webkit`) nightly.

### Public demo protection (`ADR-040`)

- Single-service, same-origin Docker packaging with `AI_PROVIDER=none` as the fail-safe default.
- Bounded, fail-closed rate limiter (`429 RATE_LIMITED`).
- Server-side demo access code verified via `timingSafeEqual`, redacted from logs, and never stored in browser storage.
- Atomic, synchronous call and token reservations reconciled against actual usage—with no automatic refunds on failure or cancellation.

---

## 7. Trade-offs & Path to Production

| MVP Choice                                         | Why It Fit This Scope                                                  | What Production Would Need                                                            |
| -------------------------------------------------- | ---------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| Synthetic JSON data & in-memory counters           | Zero DB/Redis setup, fast deterministic CI, single portable container  | Persistent database, distributed rate/budget store (e.g., Redis), real billing alerts |
| Case-sensitive document matching                   | Kept approved M3 contracts stable (`OBS-UX-03` deferred intentionally) | Case-insensitive normalization backed by a new ADR and updated acceptance suite       |
| Metadata-only evidence checks                      | Kept scope focused on text and reference quality                       | Secure object storage, malware scanning, and optional multimodal review               |
| Frozen `v1.2.0` holdout + live checks for `v1.3.1` | Avoided contaminating the original holdout benchmark                   | A fresh, independent holdout split to evaluate `v1.3.1+` statistically                |
| No user auth or roles                              | Avoided unnecessary auth overhead for a portfolio demo                 | SSO/RBAC, tenant isolation, audit logs, and human sign-off workflows                  |

---

## 8. Supporting Evidence

- [M6 Quality Report](qa/QUALITY_REPORT_M6.md)
- [M4 AI Evaluation Quality Report](qa/QUALITY_REPORT_M4.md)
- [Risk-Based Test Strategy](qa/TEST_STRATEGY.md) & [Risk Matrix](qa/RISK_MATRIX.md)
- [Exploratory Charters (`EC-01`–`EC-06`)](qa/EXPLORATORY_CHARTERS.md) & [Defect Log](qa/DEFECT_LOG.md)
- [Decision Log (`ADR-001`–`ADR-040`)](DECISION_LOG.md)
