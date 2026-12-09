# ConstructQA — Agent instructions

Read docs/PROJECT_HANDOFF.md and relevant repository documentation before planning. Actual source, Git history and approved ADRs take precedence over historical summaries; flag conflicts rather than silently resolving them.

Communicate in neutral Spanish; source code, UI copy, tests and technical documentation in English. The owner is a civil engineer and QA Engineer, not an expert frontend developer. Explain important trade-offs so the owner can defend them in interviews. Be direct and avoid unnecessary complexity.

## Human approval and safety

- Inspect the repository and working tree first. Present a concise plan, exact paths to create/change/delete (including temporary files), acceptance criteria and verification commands. Wait for explicit approval before editing. Implement autonomously only within that scope.
- The owner alone stages, commits, pushes, deploys and accepts risks. Never run git add, commit, push, reset, clean, restore, stash, rebase, destructive branch operations or alter Git config/credentials. Read-only Git inspection is allowed. Never discard existing user changes.
- Ask before new dependencies, external network actions, live Gemini requests, changes to CI or architecture, or scope expansion. Do not read or expose secret .env values, credentials or tokens. Use .env.example and controlled test providers. Never publish secrets.
- Instructions are not a security boundary: use tool approvals and sandboxing where available. Never use unrestricted automatic approval.
- Do not modify frozen AI prompts, evaluation datasets, scoring or gates without a new explicit decision. No more holdout runs to improve scores.

## Engineering and QA

Preserve Node 24, npm workspaces, strict TypeScript, existing conventions, shared Zod contracts, Fastify, React/Vite, Vitest and GitHub Actions. Prefer simple maintainable code. No unrelated refactors or weakening tests. Use risk-based testing, semantic HTML, accessible controls, visible focus, responsive layouts, stable semantic selectors and deterministic CI. Run relevant checks and report actual results, not assumed success. Keep live AI evaluation separate from regression.

Follow the approved Technical Editorial direction described in the handoff. No generic SaaS dashboards, decorative gradients, gratuitous cards or unnecessary navigation.

## Handoff after each task

Report implementation summary, exact changed paths, commands and actual results, unresolved issues, decisions made without guidance, manual checks for the owner, and suggested commit message. Provide concise ADRs when needed: Context, Decision, Rationale & Trade-offs, Verification. Never fabricate approval or evidence. Stop at the approved milestone boundary. Do not start the next task automatically. Keep the handoff current only with owner approval.
