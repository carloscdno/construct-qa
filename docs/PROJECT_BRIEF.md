# ConstructQA — Project Brief

**Version:** 0.1.0 (draft)  
**Status:** MVP
**Project type:** Independent portfolio project  
**Initial module:** Issue Inspector

## 1. Problem statement

Construction issue reports may contain incomplete descriptions, ambiguous locations, inconsistent references, or duplicate information. These defects can create clarification work and make coordination more difficult. This is a domain hypothesis, not a verified defect.

## 2. Objective

Build a web application that reviews construction issue reports before submission, combining deterministic validation and AI-assisted analysis. Provide actionable findings with traceable evidence and retain human control over decisions.

## 3. Target users

- Site supervisors and field engineers submitting issues.
- Project coordinators reviewing issue quality.
- Construction software teams evaluating information-quality workflows.

## 4. MVP scope

The Issue Inspector accepts a title, description, project identifier, location, discipline, and optional evidence and document-reference metadata. It compares the report against a small synthetic project dataset and returns validation findings, missing information, and potential duplicates. Users can correct and reassess a report.

Out of scope: structural safety assessment, regulatory compliance certification, image interpretation, BIM parsing, commercial platform integrations, offline synchronization, multi-tenant authentication, and autonomous issue approval. Evidence metadata is not proof of evidence content.

## 5. Functional requirements and acceptance criteria

| ID    | Requirement                   | Acceptance criterion                                                                                                               |
| ----- | ----------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| FR-01 | Submit issue details          | Valid input is accepted; malformed input returns actionable validation errors.                                                     |
| FR-02 | Check completeness            | Missing required fields are identified individually; the AI cannot override deterministic findings.                                |
| FR-03 | Check references              | Unknown project/document references and mismatched revisions are flagged against supplied records.                                 |
| FR-04 | Extract information           | The LLM returns schema-valid structured observations grounded in supplied text; unknown values remain unknown.                     |
| FR-05 | Identify potential duplicates | Candidates are limited to the same project and linked to existing issue IDs; similar wording alone does not establish duplication. |
| FR-06 | Present assessment            | Findings show category, explanation, evidence and suggested action; deterministic and AI findings are distinguishable.             |
| FR-07 | Support human review          | Users can revise and reassess; AI suggestions never automatically approve or merge issues.                                         |
| FR-08 | Handle AI failures            | Timeout, invalid output or provider failure produces a clear degraded status while preserving deterministic results.               |

## 6. Non-functional requirements

- Validate all external inputs and model outputs against explicit schemas.
- Keep API credentials server-side and outside version control.
- Use synthetic, non-confidential construction data in the public demo.
- Treat issue text as untrusted data, not model instructions.
- Provide reproducible setup, automated tests, and accessible error messages.
- Record model/configuration versions, evaluation results, latency and approximate usage cost; do not claim unmeasured performance.

## 7. Proposed technical approach

TypeScript end-to-end; React frontend; Node.js backend; Zod validation; Vitest and Playwright; GitHub Actions. Start with synthetic JSON fixtures; introduce persistence only if needed for the MVP. The LLM provider and duplicate retrieval method remain open decisions.

Pipeline: issue input → schema and deterministic rules → AI analysis of supplied context → output validation → consolidated findings → human review.

## 8. Quality and AI evaluation

Create a labeled dataset of 30–50 synthetic scenarios covering valid issues, missing fields, unknown references, conflicting revisions, duplicates, near-duplicates, misleading instructions and provider failures. Separate development examples from a held-out evaluation set. Define expected results before evaluating the model.

Measure field extraction accuracy, duplicate precision and recall, unsupported findings, schema failures, latency and cost. Report sample sizes and limitations. Test deterministic rules independently of the model. No numerical model-quality target is committed until a baseline is measured.

## 9. AI-assisted development transparency

This project is intended to demonstrate ownership and responsible AI-assisted delivery, not unaided coding or advanced ML expertise. I'll record actual AI contributions, human decisions, corrections, verification evidence and unresolved limitations.

## 10. Definition of done

- Working web demo with synthetic construction data.
- Public repository with reproducible setup and documented architecture.
- Automated unit, integration and end-to-end tests with execution evidence.
- AI evaluation report including failures and limitations.
- Engineering decision log and AI contribution log.
- Short product demonstration and case study.

## 11. Open decisions

- Exact mandatory issue fields and discipline taxonomy.
- LLM provider, model and spending limit.
- Duplicate matching strategy and persistence requirements.
- Deployment platform and public demo safeguards.

## 12. Initial milestones

M0 Project definition; M1 Setup; M2 Domain modeling; M3 Validation engine; M4 AI integration; M5 Web application; M6 Quality and evaluation; M7 Release and portfolio.
