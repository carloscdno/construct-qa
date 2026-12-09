# ConstructQA — Agent Instructions

## Project Overview

ConstructQA is an AI-assisted quality assurance platform for construction workflows.

The project is an experimental portfolio MVP, not a production-ready engineering certification system.

The project owner retains responsibility for technical decisions, quality assessment, risk acceptance and release approval.

## Technology Stack

- Node.js 24 LTS
- TypeScript
- npm workspaces
- React and Vite
- Fastify
- Zod
- Vitest
- Playwright
- GitHub Actions
- Google Gemini

Preserve the existing architecture unless the project owner explicitly approves a change.

## Working Agreement

Before implementation:

1. Inspect the relevant repository files and documentation.
2. Identify existing functionality and constraints.
3. Present a concise implementation plan.
4. Identify exact files to create, modify or delete.
5. Define acceptance criteria and verification steps.
6. Wait for explicit human approval.

After approval, implement the agreed scope autonomously.

Do not introduce unrelated changes or expand the milestone without approval.

## Git and Repository Safety

The project owner exclusively controls commits and pushes.

Never execute:

- git add
- git commit
- git push
- git reset
- git clean
- git rebase
- git stash
- git restore
- Destructive branch operations

Do not modify Git configuration or credentials.

Do not overwrite or discard existing user changes.

Read-only Git inspection is permitted.

## Engineering Standards

- Preserve TypeScript strictness.
- Follow existing repository conventions.
- Prefer simple, maintainable solutions.
- Avoid unnecessary abstractions and dependencies.
- Use shared contracts where appropriate.
- Preserve existing deterministic behavior.
- Never weaken validation rules or tests to make checks pass.
- Do not modify frozen AI evaluation datasets, prompts or acceptance criteria without explicit approval.

## Quality Assurance

Use risk-based testing.

Add or update automated tests when behavior changes.

Execute relevant tests and existing quality gates.

Do not claim verification unless it was actually performed.

Distinguish automated verification from manual verification.

Report failures, limitations, assumptions and unverified behavior.

Do not execute live AI evaluations or consume external API resources without approval.

## Frontend Design

Follow the approved Technical Editorial visual direction.

- Brand: ConstructQA, without a trailing period.
- Logo: The Reference Point.
- Primary typography: Instrument Sans.
- Technical typography: IBM Plex Mono.
- Main background: #F2F0E9.
- Working surfaces: #FAF9F5.
- Primary foreground: #242923.
- Brand accent: #C24D28.
- Positive states: #536B59.
- Secondary text: #666B61.
- Grid lines: #B9BCB2.

Use locally bundled fonts, custom CSS and centralized design tokens.

Avoid generic SaaS dashboard aesthetics, decorative gradients, excessive cards and unnecessary navigation.

Prioritize accessibility, semantic HTML, responsive behavior and testability.

## Documentation

Read the existing project brief, decision log, business rules and quality reports before making relevant changes.

Keep architectural decision records concise.

Clearly distinguish AI contributions, human decisions and observed verification evidence.

Never fabricate human approval or test results.

## Completion and Handoff

At the end of each task, report:

1. Implementation summary.
2. Exact files created, modified or deleted.
3. Tests and commands executed.
4. Actual verification results.
5. Risks, assumptions and remaining limitations.
6. Manual verification required from the project owner.
7. Suggested commit message.

Stop after completing the approved task.

Do not commit, push, deploy or automatically begin the next milestone.
