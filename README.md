![ConstructQA — Better construction workflows start with reliable information](docs/assets/constructqa-banner.svg)

# ConstructQA

**Better construction workflows start with reliable information.**

ConstructQA is an experimental portfolio MVP that reviews construction issue reports before submission, combining deterministic validation rules with optional, grounded AI-assisted semantic analysis while retaining human control over all decisions.

> **Scope notice:** ConstructQA is an advisory information-quality assistant built on synthetic building construction data. It does **not** inspect physical images or BIM models, provide structural safety advice, certify regulatory compliance, or autonomously approve, merge, or close construction issues. (At least for this MVP)

---

## What It Does (Issue Inspector)

1. **Describe:** Enter a construction issue draft against synthetic project reference data (`PRJ-001`, `PRJ-002`, project-scoped locations, optional drawing/document references, and metadata-only evidence items). Incomplete drafts are intentionally permitted so omissions are surfaced individually.
2. **Inspect:**
   - **Deterministic validation (always runs first):** 14 exact business rules (`BR-001`–`BR-014`) check mandatory fields, project/location references, document scope, current revision, cross-discipline references, and missing evidence metadata.
   - **Optional AI-assisted semantic review (disabled by default):** Extracts verbatim `affectedComponent`, `observedCondition`, and `reportedLocation` spans from issue text, flags `AMBIGUOUS_DESCRIPTION` and `INCONSISTENT_DESCRIPTION` (including text-vs-location and text-vs-discipline/document mismatches), and surfaces `POTENTIAL_DUPLICATE` warnings linked only to authorized same-project historical issue IDs.
   - **Strict degradation:** AI findings are capped at `WARNING`, validated against strict Zod schemas and literal case-sensitive grounding, and never override deterministic findings. When AI is disabled, skipped, restricted, or fails, deterministic results are always preserved.
3. **Review & Revise:** Annotated technical report with submitted snapshot, separated `Deterministic rule` vs. `AI advisory` findings, verbatim evidence excerpts, stale-result detection on edits, in-flight cancellation, and tab-scoped draft persistence.

---

## Technology Stack & Monorepo Layout

- **Runtime & Language:** Node.js 24 LTS, TypeScript (`strict`, `noUncheckedIndexedAccess`), npm workspaces
- **Shared Contracts:** Zod (`packages/shared`)
- **Backend API:** Fastify 5 + `@fastify/static` + Google Gemini SDK (`apps/api`)
- **Frontend:** React 19, Vite, custom Technical Editorial CSS with locally bundled fonts (`apps/web`)
- **Quality & CI:** Vitest, React Testing Library, Playwright TypeScript, `@axe-core/playwright`, ESLint (`--max-warnings 0`), Prettier, GitHub Actions

```text
constructqa/
├── packages/shared/   # Shared Zod domain, API error, context, and validation schemas
├── apps/api/          # Fastify API, 14 deterministic rules, AI pipeline, safeguards, static hosting
├── apps/web/          # React Technical Editorial Issue Inspector UI + Vitest/RTL suite
├── e2e/               # Isolated Playwright workspace (black-box API, UI, resilience, axe-core, responsive)
├── docs/              # Brief, ADRs (ADR-001..ADR-040), API contract, M3/M4/M6 quality & QA reports
├── Dockerfile         # Portable non-root multi-stage Node 24 single-service image
└── .github/workflows/ # Deterministic PR smoke + nightly cross-browser E2E workflows
```

---

## Quick Start (Local Development)

### Prerequisites

- Node.js `24.x` (see `.nvmrc`) and npm

### 1. Install dependencies

```bash
npm ci
```

### 2. Run in deterministic mode (default — zero external API calls)

Start API (`http://127.0.0.1:3000`) and Web (`http://127.0.0.1:5173`) together:

```bash
npm run dev
```

Or run them in separate terminals (recommended when testing API outage and recovery):

```bash
# Terminal 1
npm run dev -w @constructqa/api

# Terminal 2
npm run dev -w @constructqa/web
```

### 3. Optional: enable live Gemini locally

Copy `apps/api/.env.example` to `apps/api/.env` (gitignored) and configure your own server-side credentials:

```env
AI_PROVIDER=gemini
GEMINI_API_KEY=<your-server-side-key>
```

Never expose `GEMINI_API_KEY` or `AI_DEMO_ACCESS_CODE` in client code, browser storage, or version control.

### 4. Run as a single-service production container (Docker)

The multi-stage `Dockerfile` packages both Fastify and the compiled React bundle under the same origin as non-root user `node`, with fail-safe defaults (`AI_PROVIDER=none`, `AI_REQUIRE_DEMO_CODE=true`, `TRUST_PROXY=false`):

```bash
docker build -t constructqa:local .
docker run --rm -p 3100:3000 constructqa:local
```

Open `http://127.0.0.1:3100/`. Deterministic assessments work immediately without authentication. To enable live AI in a hosted deployment, explicitly provide `AI_PROVIDER=gemini`, `GEMINI_API_KEY`, `AI_DEMO_ACCESS_CODE` (when `AI_REQUIRE_DEMO_CODE=true`), and verify `TRUST_PROXY` against your hosting reverse proxy topology.

---

## Quality Gates & Test Commands

| Command             | Scope                                                                                                                                            | External AI Calls         |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------- |
| `npm run check`     | ESLint (`--max-warnings 0`), Prettier, strict builds, typecheck (all 4 workspaces), Vitest coverage (`shared`, `api`, `web`)                     | None                      |
| `npm run e2e:smoke` | Playwright black-box HTTP API + Chromium UI (real stack + route-mocked AI/resilience + `axe-core` WCAG 2.2 AA + responsive `320`/`768`/`1440px`) | None (`AI_PROVIDER=none`) |
| `npm run e2e:all`   | Full Playwright suite across `api`, `chromium`, `firefox`, and `webkit`                                                                          | None (`AI_PROVIDER=none`) |
| `npm run api:smoke` | Explicit manual live smoke against a locally running API configured with Gemini                                                                  | Live Gemini (manual only) |

### Verification Highlights

- **Automated unit, contract, component, and API integration suites:** `@constructqa/shared` (11 files, 165 tests, 100% coverage), `@constructqa/web` (5 files, 30 tests, 94.02% statements / 87.11% branches), and `@constructqa/api` (41 test files including safeguards, concurrency, cancellation, proxy trust, and static-serving integration tests; verified in CI).
- **Automated Playwright E2E & Accessibility:** 23 deterministic PR smoke tests (`api` + `chromium`) and 47 nightly cross-browser tests (`api` + `chromium`, `firefox`, `webkit`) passing in GitHub Actions with `AI_PROVIDER=none`, zero `axe-core` WCAG 2.2 AA violations, and zero horizontal overflow at `320`, `768`, and `1440` CSS px.
- **Offline AI Evaluation (Frozen Benchmark `v1.2.0`):** Independent holdout (`0.2.0`) measured 12/16 scenario passes (75%), 90.48% extraction accuracy, 85.71% condition accuracy, and 100% duplicate ID precision/recall, with a transparently reported strict-acceptance `FAIL` due to one case-sensitive Spanish grounding rejection (`HLD-002 / GRD-001`) and `CONDITIONAL GO` for experimental MVP. Post-exploratory prompt/context refinement (`v1.3.1`, `ADR-038`) did not alter or rerun the frozen M4 holdout.

---

## Documentation Index

- **Architecture & Case Study:**
  - [Architecture Overview](docs/ARCHITECTURE.md)
  - [Portfolio Case Study](docs/CASE_STUDY.md)
  - [Project Brief](docs/PROJECT_BRIEF.md)
  - [Architectural Decision Log (`ADR-001`–`ADR-041`)](docs/DECISION_LOG.md)
- **Contracts & Domain Rules:**
  - [Business Rules Catalog (`BR-001`–`BR-014`)](docs/BUSINESS_RULES.md)
  - [API Contract & Safeguards](docs/API_CONTRACT.md)
  - [Hybrid Assessment Rules](docs/HYBRID_ASSESSMENT_RULES.md)
  - [AI Output Validation Rules](docs/AI_OUTPUT_VALIDATION_RULES.md)
- **Quality & AI Evaluation Evidence:**
  - [M6 Quality Report](docs/qa/QUALITY_REPORT_M6.md)
  - [Risk-Based Test Strategy](docs/qa/TEST_STRATEGY.md)
  - [Risk Matrix](docs/qa/RISK_MATRIX.md)
  - [Exploratory Test Charters (`EC-01`–`EC-06`)](docs/qa/EXPLORATORY_CHARTERS.md)
  - [Exploratory Defect Log](docs/qa/DEFECT_LOG.md)
  - [M4 AI Evaluation Quality Report](docs/QUALITY_REPORT_M4.md)
  - [M3 Validation Engine Quality Report](docs/QUALITY_REPORT_M3.md)

---

## Demo

- **Public Demo:** [https://construct-qa.onrender.com/](https://construct-qa.onrender.com/) (always-on single-service Docker deployment on Render Starter; deterministic inspection is publicly accessible without login, while live Gemini analysis is protected by a server-side demo access code and atomic safeguards)
