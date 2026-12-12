# ConstructQA — Exploratory Defect Log

- **Version:** 1.0.0
- **Milestone:** M6 — Quality & Evaluation
- **Policy:** Record only real, observed defects discovered during manual testing or automated execution. Mirror open defects to GitHub Issues when publishing milestones. Never fabricate defects or resolution evidence.

## Summary Table

| ID      | GitHub Issue                                              | Discovered In          | Severity | Priority | Area                   | Summary                                                                                                                                                  | Status                                  |
| ------- | --------------------------------------------------------- | ---------------------- | -------- | -------- | ---------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------- |
| DEF-001 | [#2](https://github.com/carloscdno/construct-qa/issues/2) | M5.4 Owner Exploratory | High     | P0       | AI Context & Prompting | AI does not flag location mismatch between free-text unit (`Unit 907`) and selected structured location (`LOC-002` / `Unit 302`).                        | Verified & Closed (`v1.3.1`, `ADR-038`) |
| DEF-002 | [#2](https://github.com/carloscdno/construct-qa/issues/2) | M5.5 Owner Exploratory | High     | P0       | AI Context & Prompting | AI returns zero findings when an electrical problem (`Light fixtures are not turning on`) is submitted under `PLUMBING` with plumbing document `PL-103`. | Verified & Closed (`v1.3.1`, `ADR-038`) |

> **Consolidation note:** The project owner consolidated both exploratory findings under a single GitHub Issue ([#2](https://github.com/carloscdno/construct-qa/issues/2)) because they share the same underlying architectural root cause (structured context gap between free-text report content and resolved location/discipline/document metadata in `AIAnalysisContext`, prompt `v1.2.0`, and `grounding.ts`) and will be addressed through one controlled architectural improvement and ADR. Both reproduction scenarios remain documented individually below to preserve exact exploratory traceability and regression test coverage.

---

## DEF-001 — Free-Text Location vs. Structured `locationId` Mismatch Not Flagged by AI

- **Discovered By:** Project owner during M5.4 live exploratory review
- **GitHub Issue:** [#2](https://github.com/carloscdno/construct-qa/issues/2) (consolidated with `DEF-002`)
- **Risk Reference:** `R-03` (AI Semantic Gap)
- **Status:** Verified & Closed in `v1.3.1` (`ADR-038`) — owner verified live with Gemini and closed GitHub Issue `#2` with evidence

### Reproduction Steps

1. Start API with `AI_PROVIDER=gemini` and start Web frontend.
2. Select Project: `PRJ-001` (`Riverside Residential Complex`).
3. Select Location: `LOC-002` (`Building A · Level 03 · Unit 302`).
4. Select Discipline: `ARCHITECTURAL` (or any valid discipline).
5. Enter Title: `Crack on a wall of unit 907`.
6. Enter Description: `There's a crack on a wall `.
7. Enable `AI-assisted semantic review` and click `Inspect issue`.

### Observed Behavior

- AI returned `COMPLETED` with an `AMBIGUOUS_DESCRIPTION` warning noting that the crack's size, orientation, and exact wall position were unspecified.
- No `INCONSISTENT_DESCRIPTION` warning was raised for the contradiction between `unit 907` in the title and the selected location `LOC-002` (`Building A · Level 03 · Unit 302`).

### Expected Behavior

- When the issue text explicitly names a physical unit/zone/level that contradicts the resolved metadata of the selected structured `locationId`, the hybrid assessment should surface an advisory `INCONSISTENT_DESCRIPTION` warning citing the conflicting information for human review.

### Verified Root Cause

1. **Opaque location context:** `apps/api/src/ai/context.ts` (`buildAIContext`) and `apps/api/src/ai/prompt-builder.ts` (`serializeAnalysisContext`) pass only the opaque identifier `locationId: "LOC-002"` to the LLM; the resolved location metadata (`building: "Building A"`, `level: "Level 03"`, `zone: "Unit 302"`) from `apps/api/src/data/projects.json` is never included in `AIAnalysisContext`.
2. **Prompt scope:** Frozen prompt `v1.2.0` (`apps/api/src/ai/prompts/issue-analysis.ts`) instructs `INCONSISTENT_DESCRIPTION` to compare `title`, `description`, and `locationDetails`, without comparing free text against the resolved structured location record.
3. **Grounding sources:** `apps/api/src/ai/validation/grounding.ts` (`getCurrentIssueSources`) checks verbatim evidence only against `title`, `description`, and `locationDetails`; if the model cites resolved location metadata as evidence without updating grounding sources, output validation rejects the response.

### Interim UI Mitigation Already Shipped

- In M5.4 (`AIAnalysisPanel.tsx`), a discreet `Selected: Building A · Level 03 · Unit 302` reference line was placed directly below `Reported location` so human reviewers can visually spot mismatches immediately.

### Planned Controlled Fix

- Require a dedicated ADR before editing frozen M4 AI components.
- Enrich `AIAnalysisContext` with resolved structured location metadata (`building`, `level`, `zone`), update prompt to `v1.3.0` with explicit instructions for text-vs-structured-location contradictions, extend `grounding.ts` authorized evidence sources cleanly (without weakening verbatim checks), and add deterministic unit/grounding regression tests.
- Preserve M4 `v1.2.0` evaluation reports untouched and never rerun the frozen M4 holdout to rewrite historical scores.

---

## DEF-002 — Free-Text Trade/Symptom vs. Structured Discipline & Document Reference Not Flagged

- **Discovered By:** Project owner during M5.5 live exploratory review
- **GitHub Issue:** [#2](https://github.com/carloscdno/construct-qa/issues/2) (consolidated with `DEF-001`)
- **Risk Reference:** `R-03` (AI Semantic Gap)
- **Status:** Verified & Closed in `v1.3.1` (`ADR-038`) — owner verified live with Gemini and closed GitHub Issue `#2` with evidence

### Reproduction Steps

1. Start API with `AI_PROVIDER=gemini` and start Web frontend.
2. Select Project: `PRJ-001` (`Riverside Residential Complex`).
3. Select valid Location (e.g., `LOC-001` or `LOC-002`).
4. Select Discipline: `PLUMBING`.
5. Enter Document Reference: `PL-103`, Revision `C` (`Level 03 Plumbing Layout`, discipline `PLUMBING`).
6. Enter an electrical issue title/description such as `Light fixtures are not turning on` and attach at least one evidence item (or observe AI section).
7. Enable `AI-assisted semantic review` and click `Inspect issue`.

### Observed Behavior

- Deterministic engine raised no `DOCUMENT_DISCIPLINE_MISMATCH` (`BR-013`) because `draft.discipline` (`PLUMBING`) matched `DOC-001.discipline` (`PLUMBING`).
- AI returned `COMPLETED` with zero observations, resulting in `No findings were reported for this draft.` (with the human-review disclaimer).

### Expected Behavior

- When the reported physical component and condition clearly belong to a different trade (electrical light fixtures) than the selected discipline (`PLUMBING`) and referenced plumbing layout document (`PL-103` — `Level 03 Plumbing Layout`), the AI advisory layer should flag a potential `INCONSISTENT_DESCRIPTION` warning prompting human review of the selected discipline and document reference.

### Verified Root Cause

1. **Deterministic boundary (by design):** `BR-013` (`DOCUMENT_DISCIPLINE_MISMATCH`) only compares structured `draft.discipline` against `document.discipline`; it cannot interpret free-text trade semantics.
2. **Missing document context in AI payload:** `apps/api/src/ai/context.ts` and `apps/api/src/ai/prompt-builder.ts` do not pass `documentReference` or the resolved `ProjectDocument` metadata (`documentNumber`, `title`, `discipline`, `currentRevision`) into `AIAnalysisContext`.
3. **Prompt & grounding scope:** Prompt `v1.2.0` (`apps/api/src/ai/prompts/issue-analysis.ts`) does not instruct the model to evaluate clear trade contradictions between issue text and structured `discipline` / referenced document metadata, and `grounding.ts` does not include structured `discipline` or resolved document strings in authorized evidence sources for consistency observations.

### Resolution & Verification

- Implemented via `ADR-038` (`v1.3.0`, refined to `v1.3.1` after owner live testing detected ambiguity suppression alongside inconsistency).
- Covered by deterministic unit, prompt-contract, and grounding regression tests in `apps/api/tests/ai/`.
- Verified live against Gemini by the project owner (both cross-field inconsistency and independent ambiguity confirmed, plus clean short-draft control); GitHub Issue `#2` closed with evidence.

---

## Post-MVP Exploratory Observations (Triaged, Not Blocking M6)

Recorded during owner M6 exploratory sessions (`2026-12-11` / `2026-12-12`, Chrome & Firefox) and intentionally deferred by owner decision:

- **OBS-UX-01 (`EC-01`):** Adding multiple evidence metadata items with the same `fileName` does not display a duplicate-filename warning.
- **OBS-UX-02 (`EC-01`):** No bulk "Clear all" action exists to remove all attached evidence metadata items at once.
- **OBS-UX-03 (`EC-02`):** Entering lowercase document numbers (e.g., `pl-103`) triggers `UNKNOWN_DOCUMENT` per approved M3 case-sensitive comparison policy (`docs/BUSINESS_RULES.md` Section 6); preserved for MVP to avoid breaking M3 contracts and logged as a post-MVP UX enhancement.
- **OBS-A11Y-01 (`EC-05`):** The `Skip to main content` link appeared on initial `Tab` in Chrome after a clean reload, but did not appear in desktop Firefox during M6 manual testing (automated Playwright Firefox passed). _M7.3 production re-verification (`2026-12-12`): owner re-tested in desktop Firefox against `https://construct-qa.onrender.com/` and confirmed `Skip to main content` now appears and works as expected._
