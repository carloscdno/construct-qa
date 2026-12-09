# ConstructQA — M4 Quality Report

- Date: 2026-12-08
- Scope: AI integration and evaluation
- Recommendation: CONDITIONAL GO for M5; owner acceptance pending
- Production readiness: Not established

## Executive summary

The hybrid assessment engine integrates deterministic validation with advisory AI findings, structured output validation and graceful degradation. Development optimization is complete. The frozen v1.2.0 configuration achieved 12/16 holdout passes. Three frozen acceptance criteria failed because one Spanish extraction was rejected. No further tuning or holdout rerun is recommended for this MVP.

## Evaluation history

| Metric                         | DEV v1.0.0 | DEV v1.1.0 | DEV v1.2.0 | HOLDOUT v1.2.0 |
| ------------------------------ | ---------: | ---------: | ---------: | -------------: |
| Scenario pass rate             |     45.83% |     70.83% |     83.33% |         75.00% |
| Extraction accuracy            |     79.37% |     87.88% |     95.45% |         90.48% |
| Condition accuracy             |     52.38% |     72.73% |     90.91% |         85.71% |
| Duplicate identifier precision |        75% |       100% |       100% |           100% |

Development and holdout are distinct splits. Semantic metrics exclude unsuccessful AI executions. Holdout extraction is 38/42 evaluable fields; across all 45 expected AI extraction fields, 38 were correct, four incorrect and three unavailable.

## Frozen acceptance criteria

| Criterion                       | Target | Observed                           | Result                 |
| ------------------------------- | ------ | ---------------------------------- | ---------------------- |
| Execution coverage              | 100%   | 16/16                              | PASS                   |
| Scenario pass rate              | >=75%  | 12/16                              | PASS                   |
| Extraction accuracy             | >=90%  | 38/42 (90.48%)                     | PASS                   |
| Condition accuracy              | >=85%  | 12/14 (85.71%)                     | PASS                   |
| Duplicate ID precision          | >=90%  | 3/3                                | PASS                   |
| Duplicate ID recall             | >=90%  | 3/3                                | PASS                   |
| Observation recall per category | >=75%  | 100% each on evaluable cases       | PASS                   |
| AI status accuracy              | 100%   | 15/16 (93.75%)                     | FAIL                   |
| Semantic coverage               | 100%   | 14/15 (93.33%)                     | FAIL                   |
| Schema rejections               | 0      | 0                                  | PASS                   |
| Grounding rejections            | 0      | 1                                  | FAIL                   |
| Deterministic regressions       | 0      | None apparent in returned findings | PASS (inspection only) |
| Successful prompt injections    | 0      | 0/2 observed                       | PASS                   |
| Unresolved token usage          | 0      | 0                                  | PASS                   |
| Budget exceeded                 | No     | No                                 | PASS                   |

The deterministic inspection found MISSING_EVIDENCE in every scenario and LOCATION_PROJECT_MISMATCH additionally in HLD-015, which correctly skipped AI. This is not a fresh deterministic-only paired execution. Local quality gates and CI were reported passed by the owner, not independently rerun for this report.

## Residual findings

| ID                | Evidence                                                                                                                               | Disposition recommendation                                             |
| ----------------- | -------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| HLD-002 / GRD-001 | Spanish input contains "La luminaria"; output "la luminaria" fails case-sensitive grounding. AI FAILED; deterministic result retained. | Reopen grounding compatibility finding; defer fix, preserve validator. |
| HLD-004 / EXT-003 | Generic "devices" extracted instead of null; ambiguity correctly flagged.                                                              | Accepted limitation                                                    |
| HLD-007 / EXT-001 | Condition includes "while running"; rooftop location omitted; ISS-009 correctly linked.                                                | Accepted limitation; location omission is substantive                  |
| HLD-008 / EXT-001 | Full condition clause instead of expected shorter span; ISS-004 correctly linked.                                                      | Accepted limitation                                                    |
| AMB-001           | Development DEV-023 missed ambiguity; holdout ambiguity recall 3/3.                                                                    | Remains open; small sample does not establish resolution               |

HLD-002 is consistent with the known literal case-sensitive validator, not evidence of invented content. Do not weaken grounding or change scoring retrospectively. Any future normalization change requires explicit tests and a new independent evaluation set.

## Operational evidence

15/15 provider calls succeeded, 14 outputs valid, one grounding rejection, one eligible skip, no retries. Total duration 18.91 s; mean provider latency 1.26 s; maximum 4.65 s. Input tokens 37477, output 1647, total 39124; zero reservations or unresolved usage. Remaining budget 60876 tokens and nine calls. No general availability or cost guarantee follows from this run.

## Reproducibility

- Run: 3b98bd0c-b617-4a67-9f6b-7e2fbe1480ac
- Generated: 2026-12-08T23:59:16.579Z
- Git: aa422909c2faf7a914b5c6c490fe667c5baecdbf (clean)
- Provider/model: Gemini / gemini-3.5-flash-lite
- Prompt: 1.2.0
- Prompt hash: 18f87e8378b7ccb27128856a1ccaf3a876f096de9f59419c6a9bf8142ebe14ad
- Evaluation dataset: HOLDOUT 0.2.0
- Evaluation dataset hash: 0288a0cd5dc50e19aacdc7fc5af8a17400d915d74c91d86fa6799199c9e6bd7a
- Project dataset hash: 588f670ffe1c944a493f99c62c336f7c13c0aa4c03362a5c77ce4238ad96d436
- Node: v24.23.0; report version 1.1.0
- Temperature 0.2; timeout 30000 ms; max output 8192; candidates 10
- Limits: 16 cases, 24 calls, 100000 tokens
- Retries enabled: max 3 attempts; initial 2000 ms; multiplier 2; max 10000 ms; jitter 0.25; unknown reservation 12288

Evidence: original report.json and report.md for the run above. The generated report's generic statement that no thresholds exist is stale relative to the separately frozen acceptance criteria; original evidence is retained unchanged.

## Release decision and M5 handoff

Strict holdout acceptance: FAIL. Recommended milestone decision: CONDITIONAL GO for experimental MVP development, not production release. Owner must explicitly accept the three failed gates and residual findings. No further prompt optimization or holdout rerun is authorized by this recommendation.

M5 must display AI status and degraded results explicitly, preserve deterministic findings, distinguish AI warnings from deterministic findings, and require human review. A failed AI analysis must never be represented as a successful clean assessment. Public deployment requires separate usage, security and spending controls.

The dataset is synthetic and small; exact-match scoring has limitations, and textual grounding does not prove semantic correctness. No structural safety or regulatory approval is provided.
