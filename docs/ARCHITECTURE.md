# ConstructQA — Architecture Overview

- **Status:** Experimental Portfolio MVP (M7)
- **Architectural Decisions:** Recorded in [DECISION_LOG.md](DECISION_LOG.md) (`ADR-001`–`ADR-040`)

## 1. System Principles

1. **Deterministic first, AI advisory second:** Exact business rules always execute first and cannot be overridden by LLM output.
2. **Single source of truth for contracts:** All domain entities, API requests, API errors, and validation outputs are validated with strict Zod schemas exported from `@constructqa/shared`.
3. **Fail-safe degradation:** Missing AI configuration, access restrictions, budget exhaustion, timeouts, or grounding rejections return `AI SKIPPED` or `AI FAILED` while preserving deterministic findings.
4. **No premature infrastructure:** Synthetic JSON reference data and bounded in-memory safeguards keep the MVP reproducible, fast, and portable without requiring a database or Redis.
5. **Human review mandatory:** ConstructQA never approves, closes, merges, or certifies construction issues.

---

## 2. Monorepo Structure & Dependency Graph

```mermaid
flowchart LR
  shared["@constructqa/shared\n(Zod Schemas & Types)"]
  api["@constructqa/api\n(Fastify, Rules, AI Pipeline, Safeguards)"]
  web["@constructqa/web\n(React Technical Editorial UI)"]
  e2e["@constructqa/e2e\n(Playwright API, UI, axe-core)"]

  shared --> api
  shared --> web
  shared --> e2e
  web -. "/api/* (same-origin prod / Vite proxy dev)" .-> api
  e2e -. "HTTP & Browser E2E (AI_PROVIDER=none)" .-> web
  e2e -. "Black-box HTTP" .-> api
```

| Workspace         | Responsibility                                                                                                                                                        | Key Boundaries                                                                                                                |
| ----------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| `packages/shared` | Strict Zod schemas (`IssueDraft`, `ProjectContext`, `ValidationResult`, `AIResponse`, `ApiErrorResponse`, `AssessmentQuery`)                                          | Pure runtime/type contracts (`zod` declared in `dependencies`); no framework or I/O code                                      |
| `apps/api`        | Fastify HTTP server, synthetic dataset loader (`projects.json`), deterministic validation engine, hybrid AI pipeline, safeguards, optional same-origin static serving | No database/Redis; server-side credentials only; `64 KiB` body limit                                                          |
| `apps/web`        | Technical Editorial single-page Issue Inspector (`Describe` / `Inspect` / `Review`), Vitest + React Testing Library suite                                             | Local bundled fonts only (no CDN requests); draft in `sessionStorage`; optional demo access code in React memory only         |
| `e2e`             | Isolated Playwright TypeScript test workspace (`tests/api`, `tests/ui`, POM, fixtures)                                                                                | Forces `AI_PROVIDER=none` and `reuseExistingServer: false` for API server; separates real-stack tests from `page.route` mocks |

---

## 3. Hybrid Assessment Pipeline

```mermaid
flowchart TD
  req["POST /api/assessments?enableAI=false|true"]
  rl["General per-IP rate limiter\n(60 req / 60s, bounded Map)"]
  rl429["HTTP 429 RATE_LIMITED\n+ Retry-After"]
  parse["Content-Type, Query & Body\nZod Validation (400 / 413 / 415)"]
  det["Deterministic Engine\n14 rules (BR-001..BR-014)"]
  opt{"enableAI === true?"}
  retDet["HTTP 200\naiAnalysis: NOT_REQUESTED"]
  ctx["buildAIContext\nBlocking check + project-scoped\nlocation, document & history"]
  skipElig["HTTP 200\naiAnalysis: SKIPPED\n(deterministic preserved)"]
  prov{"AI provider\nconfigured?"}
  guard["AISafeguardController.admitRequest\nAtomic check & reservation:\nDemo code -> IP limit -> Concurrency\n-> Global calls & soft token budget"]
  skipGuard["HTTP 200\naiAnalysis: SKIPPED\n(actionable reason,\ndeterministic preserved)"]
  call["AccountedAIProvider -> GeminiProvider\nPrompt v1.3.1, Structured JSON,\nAbortSignal + physical slot tracking"]
  val["validateAIOutput\nZod Schema + Literal Grounding\n(all-or-nothing)"]
  failAI["HTTP 200\naiAnalysis: FAILED\n(degraded, deterministic preserved)"]
  okAI["HTTP 200\naiAnalysis: COMPLETED\nDeterministic + AI WARNING findings"]

  req --> rl
  rl -- "exceeded / capacity full" --> rl429
  rl -- "allowed" --> parse
  parse --> det
  det --> opt
  opt -- "no" --> retDet
  opt -- "yes" --> ctx
  ctx -- "blocking ERRORs" --> skipElig
  ctx -- "READY" --> prov
  prov -- "AI_PROVIDER=none" --> skipElig
  prov -- "configured" --> guard
  guard -- "denied" --> skipGuard
  guard -- "admitted + lease reserved" --> call
  call -- "provider error / timeout / cancel" --> failAI
  call -- "raw output" --> val
  val -- "INVALID" --> failAI
  val -- "VALID" --> okAI
```

### Key Pipeline Guarantees

- **Strict context isolation:** `buildAIContext` selects historical candidates strictly within `draft.projectId`, ranks deterministically (`+2` same location, `+1` same discipline, newest `createdAt`, then `id`), caps at 10 candidates by default, and passes immutable allowlisted copies of resolved `location` and `referencedDocument` metadata (`ADR-038`).
- **Grounded AI validation:** `validateGrounding` enforces literal case-sensitive substring matching:
  - `extractedDetails` must come strictly from `title` or `description` (never from structured metadata or historical issues).
  - `AMBIGUOUS_DESCRIPTION` evidence must come from `title`, `description`, or `locationDetails`.
  - `INCONSISTENT_DESCRIPTION` requires at least one verbatim text excerpt (`title`, `description`, or `locationDetails`) and may additionally cite exact resolved `location`, `discipline`, or `referencedDocument` values (`ADR-038`).
  - `POTENTIAL_DUPLICATE` must reference only allowlisted historical IDs and include verbatim evidence from both the current issue and every referenced historical issue.

---

## 4. Public Demo Safeguards & Concurrency Model (`ADR-040`)

To guarantee that no unrestricted paid AI endpoint can be exposed publicly while keeping deterministic inspection accessible without user accounts:

1. **General abuse protection:** Bounded `InMemoryRateLimiter` (`API_RATE_LIMIT_MAX=60` / `60s`, `RATE_LIMIT_MAX_ENTRIES=10000`). Expired entries are pruned; when full with active keys, new keys fail closed (`429 RATE_LIMITED`) without evicting active rate-limited IPs.
2. **Server-side demo access code:** Optional header `x-constructqa-demo-code` validated via constant-time `crypto.timingSafeEqual` on SHA-256 digests, redacted from Fastify logs, and fail-closed when `AI_REQUIRE_DEMO_CODE=true` without a configured code.
3. **Atomic admission & reservation:** `AISafeguardController.admitRequest` executes all checks (demo code, per-IP AI rate limit, physical concurrency, global call limit, and soft token budget) and commits the initial `PhysicalCallLease` synchronously before any `await`, eliminating concurrent burst race conditions.
4. **Estimated reservation vs. measured consumption vs. soft token limit:**
   - Before dispatch, `AI_UNKNOWN_USAGE_RESERVATION` (`15,000` tokens by default) is reserved against `AI_GLOBAL_TOKEN_LIMIT` (`200,000`).
   - Upon physical completion with `usage`, the reservation reconciles against actual `inputTokens + outputTokens`.
   - On provider failure, client cancellation after dispatch, or missing usage metadata, the reservation is retained (never automatically refunded), and the physical concurrency slot (`AI_MAX_CONCURRENT_CALLS=5`) is held until the underlying provider promise physically settles.
   - Normal HTTP request completion uses `reply.raw.on("close")` guarded by `!reply.raw.writableEnded`, ensuring normal `200 OK` responses never trigger spurious cancellation.
5. **Trusted proxy discipline:** `TRUST_PROXY` defaults to `false` (ignoring spoofed `X-Forwarded-For` headers) and should only be enabled (e.g., `TRUST_PROXY=1`) after verifying the target hosting provider's exact proxy hop count.

---

## 5. Frontend Architecture (`apps/web`)

- **Visual direction:** Technical Editorial (warm paper `#F2F0E9`, surface `#FAF9F5`, carbon `#242923`, vermilion accent `#C24D28`, muted slate `#666B61`, locally bundled `Instrument Sans Variable` and `IBM Plex Mono`, square geometry, zero decorative gradients).
- **State management:** Local React state + `AbortController` with monotonic request IDs to prevent out-of-order overwrites.
- **Draft vs. secret boundary:** Form fields and confirmed evidence metadata persist in tab-scoped `sessionStorage` (`draft-storage.ts`, validated against `@constructqa/shared` schemas on load). The optional `Demo access code` input is intentionally isolated in React memory (`useState`), never written to browser storage, and cleared on `Reset draft`.
- **Stale-result protection:** Any edit after an inspection immediately displays a stale-result banner and clears automatically if reverted to the exact assessed snapshot.

---

## 6. Portable Single-Service Deployment (`Dockerfile`)

- Multi-stage `node:24-alpine` build: compiles `packages/shared`, `apps/api`, and `apps/web` in the `builder` stage, then installs production-only dependencies for `@constructqa/shared` and `@constructqa/api` in the `runtime` stage and copies only compiled `dist/` outputs.
- Runs as non-root `USER node`, exposes configurable `HOST` (`0.0.0.0` in Docker) and `PORT` (`3000`), and defaults to `AI_PROVIDER=none`, `AI_REQUIRE_DEMO_CODE=true`, and `TRUST_PROXY=false`.
- Same-origin serving via `@fastify/static`:
  - `/api/*` serves JSON endpoints; unknown `/api/*` paths always return structured JSON `404 NOT_FOUND`.
  - Missing static assets (`/assets/*` or file extensions) return `404` plain text rather than falling back to `index.html`.
  - Non-asset `GET`/`HEAD` navigation routes fall back to `index.html`.

### Operational Trade-offs & Residual Risks

- **Per-instance memory counters:** Rate limits, global call limits, and soft token budgets reset on process restart and do not synchronize across horizontal replicas. External billing and quota limits in Google Cloud / AI Studio remain mandatory for real spending protection.
- **Synthetic dataset only:** `apps/api/src/data/projects.json` is loaded into memory at startup; no user accounts or persistent issue database exist in this MVP.
