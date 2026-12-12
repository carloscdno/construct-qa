# ConstructQA — Portfolio Case Study

**Role:** Project Owner, Civil Engineer & QA Engineer (4+ years manual web/mobile/API/backend QA, SQL/MongoDB, Playwright TypeScript)  
**Working Principle:** _Build with AI. Validate with evidence. Take ownership of the outcome._

---

## 1. Why I Built ConstructQA

In building construction workflows, field issue reports frequently suffer from missing location context, outdated drawing revisions, vague defect descriptions, or duplicate entries across units and disciplines. These information-quality gaps create avoidable rework and coordination friction.

I built **ConstructQA** as an independent portfolio MVP to demonstrate how a QA Engineer with a civil engineering background can design, govern, test, and ship an AI-assisted quality workflow responsibly without exaggerating AI reliability or turning an experimental tool into a fake "autonomous certification" product.

---

## 2. Transparent AI-Assisted Delivery & Human Ownership

AI coding assistants were used throughout delivery to accelerate implementation and test scaffolding, while I retained strict human authority over:

- Product scope, architectural boundaries, and every design trade-off (`ADR-001`–`ADR-040`).
- Plan approval, code review, Git staging/commits/pushes, and milestone acceptance.
- All live Gemini executions, exploratory testing sessions, defect triage, and release risk acceptance.

Every major decision and trade-off is recorded in [DECISION_LOG.md](DECISION_LOG.md) rather than hidden behind polished marketing claims.

---

## 3. Architectural Bet: Deterministic Core + Grounded Advisory AI

A common failure mode in AI prototypes is asking an LLM to enforce exact business rules it can hallucinate around. ConstructQA deliberately splits responsibilities:

1. **Deterministic validation engine:** 14 exact, testable business rules (`BR-001`–`BR-014`) handle required fields, project/location references, document numbers/revisions, cross-discipline checks, and missing evidence. This layer is fast, deterministic, and independent of any external model.
2. **Optional grounded AI analysis:** Only runs when opted in (`enableAI=true`) and deterministic prerequisites pass. It focuses strictly on semantic tasks rules cannot do well: extracting verbatim component/condition/location spans, flagging ambiguous or contradictory descriptions, and suggesting potential duplicates within the same project.
3. **All-or-nothing output validation:** Every AI response must pass strict Zod schema checks and literal case-sensitive grounding (`grounding.ts`). AI findings can never emit `ERROR` or overwrite deterministic results. If AI fails or is skipped, the UI explicitly displays the degraded/skipped status and preserves deterministic findings.

---

## 4. Honest AI Evaluation Governance (Why We Accepted a Holdout FAIL)

Rather than tuning prompts blindly against ad-hoc examples, I established a structured offline evaluation harness with separate `DEVELOPMENT` (24 cases) and `HOLDOUT` (16 cases) datasets (`0.2.0`), token/call budgets, and frozen acceptance gates before running the independent holdout:

| Metric                          | DEV `v1.0.0` | DEV `v1.1.0` | DEV `v1.2.0` | Frozen HOLDOUT `v1.2.0` |
| ------------------------------- | -----------: | -----------: | -----------: | ----------------------: |
| Scenario pass rate              |       45.83% |       70.83% |       83.33% |          75.00% (12/16) |
| Extraction accuracy             |       79.37% |       87.88% |       95.45% |          90.48% (38/42) |
| Condition accuracy              |       52.38% |       72.73% |       90.91% |          85.71% (12/14) |
| Duplicate ID precision / recall |      75% / — |     100% / — |     100% / — |       100% / 100% (3/3) |

**The hard QA decision:** On the frozen holdout, **strict acceptance failed** on three linked criteria (`AI status accuracy` 93.75% vs 100%, `semantic coverage` 93.33% vs 100%, `grounding rejections` 1 vs 0) because one Spanish case (`HLD-002 / GRD-001`) returned `"la luminaria"` instead of `"La luminaria"`, which our strict case-sensitive grounding validator rejected.

Instead of weakening the validator or rerunning the holdout to chase a green score, I decided to:

- Keep the holdout result recorded transparently as **Strict Acceptance: FAIL / Conditional GO for Experimental MVP** ([QUALITY_REPORT_M4.md](QUALITY_REPORT_M4.md)).
- Preserve the literal grounding validator and ensured the frontend surfaces degraded `FAILED` AI states unmistakably so users never mistake a failed AI pass for a clean report.

---

## 5. What Real QA Caught That Automated Tests Missed

A central goal of this project was proving that risk-based automation and human exploratory QA complement each other rather than replace one another. Four real catches illustrate this clearly:

### Catch 1 — Cross-field AI semantic blind spots (`DEF-001` & `DEF-002`, which I conflated in GitHub Issue `#2`)

During manual testing with live Gemini, I tested two realistic site-engineer mistakes:

- Writing `"Crack on a wall of unit 907"` while `LOC-002` (`Building A · Level 03 · Unit 302`) was selected (`DEF-001`).
- Reporting `"Light fixtures are not turning on"` under `PLUMBING` with plumbing layout `PL-103` (`DEF-002`).

Both passed without an inconsistency warning even though unit and API tests were green. Root-cause inspection showed `AIAnalysisContext` only passed opaque `locationId` and omitted resolved `location` and `referencedDocument` metadata, while prompt `v1.2.0` and `grounding.ts` only inspected free-text fields.

**Resolution:** Rather than fragmenting fixes, I consolidated both defects under [GitHub Issue #2](https://github.com/carloscdno/construct-qa/issues/2) and addressed the shared architectural cause via `ADR-038`: enriched allowlisted `AIAnalysisContext`, prompt `v1.3.0`, scoped structured grounding requiring a mandatory textual anchor, and deterministic regression tests — while leaving M4 `v1.2.0` holdout reports untouched.

### Catch 2 — Prompt regression caught in live re-testing (`v1.3.0` → `v1.3.1`)

When live-verifying `v1.3.0`, the inconsistency warnings fired as intended, **but** `AMBIGUOUS_DESCRIPTION` stopped firing on `"there's a crack on a wall"`. Expanding `INCONSISTENT_DESCRIPTION` with defect-shaped examples had induced single-finding suppression in `gemini-3.5-flash-lite`.

**Resolution:** Prompt `v1.3.1` replaced defect-specific examples with neutral out-of-dataset examples and explicitly reinforced independent multi-category evaluation. Live re-testing confirmed `DEF-001` (emitting both inconsistency and ambiguity), `DEF-002`, and a short clear control report (`"The electrical outlet is loose."` — zero false positives), allowing GitHub Issue `#2` to be closed with evidence.

### Catch 3 — Production packaging bug invisible to local dev and CI (`zod` in `--omit=dev`)

While smoke-testing the multi-stage Docker production image, the container exited immediately with `ERR_MODULE_NOT_FOUND: Cannot find package 'zod'`. `zod` had been declared only in `apps/api` `devDependencies` rather than `packages/shared` `dependencies`; local dev and CI had masked this through workspace hoisting.

**Resolution:** Declaring `zod` in `@constructqa/shared` `dependencies` resolved container startup, and all 6 production container smoke checks (non-root `node` user, frontend serving, API health, deterministic assessment, `AI SKIPPED` fallback, JSON `404` on unknown API routes, and non-HTML `404` on missing static assets) passed.

### Catch 4 — Real-browser accessibility nuance (`OBS-A11Y-01`)

Playwright cross-browser tests (Chromium, Firefox, WebKit) and `@axe-core/playwright` WCAG 2.2 AA scans all passed with zero violations in CI. Yet during manual exploration, I observed that `Skip to main content` appeared on initial `Tab` in Chrome after a clean reload, but did not appear in desktop Firefox. Recording this honestly as a post-MVP cross-browser accessibility follow-up demonstrates why automated accessibility scans are necessary but never sufficient.

---

## 6. Risk-Based Testing & Release Safeguards

- **Layered verification without vanity metrics:**
  - `@constructqa/shared`: 11 test files, 165 tests, 100% coverage.
  - `@constructqa/api`: 41 test files (including deterministic acceptance, AI grounding, atomic concurrency, cancellation, proxy spoofing, and static-serving HTTP integration), >99% statement coverage.
  - `@constructqa/web`: 5 test files, 30 Vitest + React Testing Library tests (>94% statement coverage).
  - `@constructqa/e2e`: Isolated monorepo workspace separating real-stack E2E (`AI_PROVIDER=none`) from explicit `page.route` AI/resilience mocks; 23 tests run on every PR in CI (`api` + `chromium`), and 47 tests run cross-browser (`chromium`, `firefox`, `webkit`) in nightly CI.
- **Public demo safety (`ADR-040`):** Single-service same-origin Docker packaging, bounded fail-closed rate limiter (`429 RATE_LIMITED`), server-side demo access code (`timingSafeEqual`, redacted from logs, never stored in browser storage), atomic synchronous call/token reservations reconciled against measured usage without automatic refunds on failure/cancellation, and `AI_PROVIDER=none` fail-safe defaults.

---

## 7. Honest Trade-offs & What I Would Do Next for Production

| MVP Decision                                           | Why It Fit This Scope                                                 | What Production Would Require                                                                         |
| ------------------------------------------------------ | --------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| Synthetic JSON dataset & in-memory counters            | Zero DB/Redis setup, fast deterministic CI, portable single container | Persistent database, distributed rate/budget store (e.g., Redis) across replicas, real billing alerts |
| Case-sensitive document matching (`BUSINESS_RULES.md`) | Preserved approved M3 contracts (`OBS-UX-03` deferred intentionally)  | Case-insensitive normalization with explicit ADR and updated acceptance suite                         |
| Advisory metadata-only evidence                        | Kept scope focused on information-quality review                      | Secure object storage, virus scanning, and optional multimodal review                                 |
| Frozen `v1.2.0` holdout + live spot-check for `v1.3.1` | Preserved benchmark integrity without contaminating holdout           | Fresh independent holdout split for evaluating `v1.3.1+` statistically                                |
| No user auth or role model                             | Avoided unnecessary auth complexity for a portfolio demo              | SSO/RBAC, tenant isolation, audit logging, and human sign-off workflows                               |

---

## 8. Key Evidence Links

- [M6 Quality Report](qa/QUALITY_REPORT_M6.md)
- [M4 AI Evaluation Quality Report](QUALITY_REPORT_M4.md)
- [Risk-Based Test Strategy](qa/TEST_STRATEGY.md) & [Risk Matrix](qa/RISK_MATRIX.md)
- [Exploratory Charters (`EC-01`–`EC-06`)](qa/EXPLORATORY_CHARTERS.md) & [Defect Log](qa/DEFECT_LOG.md)
- [Decision Log (`ADR-001`–`ADR-040`)](DECISION_LOG.md)
