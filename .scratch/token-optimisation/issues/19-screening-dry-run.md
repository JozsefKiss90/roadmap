# 19: Screening-suite dry run with a passing PF (W2 exit gate)

Ticket: T-TOK-DRY
Type: qualification
Status: ready-for-human
Blocked by: 10, 18, 14, 15, 16, 17, 08, 11, 12, 09
Wave: W2 (complete)
Owning repo: roadmap
Spec: spec-methodology.md MET-ACC-01…03; spec-jarvis-suite.md JQS-ACC-01, 03
Requirements: MET-ACC-01, MET-ACC-02, JQS-ACC-01, JQS-ACC-03
Experiments: PF (dry run)
Authorisation: authorised by the owner (`/implement` of ticket 19, 2026-12-13), with the GPU window and AI ticket 11 (token-ledger `--json`, AI `b016f60`) the same day
Result: dry run done, NOT A DECISION: `TO/experiments/dry-run/GATE.md`. PF `pf-dry-2026-12-13-2` PASS in the same boot; the runner canary and the H01, H08, N02 and N07 canaries PASS; 4 complete, valid `run.json` (MET-ACC-01). Reconciliation works and is within 2 % on N07 (0 %). It is FLAGGED on H01, H08 and N02 (generated 11–16 %): in each, one request is missing from the OpenCode DB; those runs both compacted and timed out, and the cause is not established. E0 forecast: about 152 h at 5 repetitions, over K-4's one day. Awaiting the owner's review.
Graph: [ticket-graph.md](../ticket-graph.md)

## Objective

Prove the whole instrument works before E0: one E0-profile run of each JQS-S task end to end, producing complete run records, analysis and a dry GATE.

## Deliverables

- A fresh PF record in the same boot.
- One run each of H01, H08, N02, N07 with the E0 profile; complete `run.json` with explicit `unavailable_reason`s (MET-ACC-01).
- Canary run (MET-ACC-02) and per-task canaries (JQS-ACC-03).
- Ledger and DB reconciliation on a real run (MET-ACC-03).
- A dry `GATE.md` marked NOT A DECISION.

## Dependencies and blocking conditions

- 10 T-TOK-PF Security and isolation preflight PF: implementation and first record (`10-security-preflight.md`)
- 18 T-OCO-1 Profile mechanism and the E0 profile; answer the OCO-06 questions (`18-profiles-and-e0-profile.md`)
- 14 T-JQS-2 H tasks H01–H10: bases, evaluators, contamination strip, validity (`14-historical-tasks-h01-h10.md`)
- 15 T-JQS-3 N tasks N01–N07: owner briefs, acceptance first, frozen fixtures (`15-novel-tasks-n01-n07.md`)
- 16 T-JQS-6 N08 end-to-end novel asset task for E11 (`16-end-to-end-task-n08.md`)
- 17 T-JQS-4 C tasks C01–C03: pin, held-out evaluators, fixtures (C04 deferred) (`17-cross-project-tasks-c01-c03.md`)
- 08 T-MET-2 Collectors: OpenCode DB and export, ledger, resource sampler (`08-collectors.md`)
- 11 T-MET-5 Analysis: results.json, statistics and GATE.md generator (`11-analysis-and-gate-generator.md`)
- 12 T-MET-6 Verify the C-17 measurement unknowns (qualification) (`12-verify-c17-unknowns.md`)
- 09 T-TOK-EVD Evidence manifests, retention, archive, recovery and trace-check (`09-evidence-archive-and-trace-check.md`)
- Blocking condition: implementation authorisation from the owner (given 2026-12-13).

## Allowed mutation scope

- `TO/runs/**` (manifests and records only)
- `TO/experiments/dry-run/`
- Commits on a roadmap feature branch (never `main`, never pushed). No `graphify-out/` in any commit.

## Non-goals

- Any outcome decision.
- Calibration (T-JQS-5).

## Acceptance tests

- Every record validates.
- Canary fails closed.
- Reconciliation within 2%.

## Benchmark requirements

4 runs (1 per JQS-S task), not a measurement; timing recorded only as a forecast for K-4.

## Resource constraints

GPU-exclusive window: the roadmap runner holds the AI GPU lock (INF-38) for every measured run. No other browser, GPU or CPU-heavy job runs (MET-PRO-06). RAM within the AI policy: RSS + every `--cache-ram` cap ≤ 96 GiB and ≥ 25 GiB free (TOK-NFR-03). Timeout 1.5× the task envelope, with process-group cancellation (TOK-SEC-07). The llama service is checked healthy before and after.

## Evidence destination

Raw: `TO/runs/<run-id>/raw/` (gitignored). Committed: per run `manifest.json` and `run.json`; per experiment `TO/experiments/dry-run/GATE.md` and `results.json` (TOK-EVD-02), each citing the threshold hash (MET-STA-07). Archive class `screening/` under `~/evidence-archive/token-optimisation/` (TOK-EVD-07).

## Rollback

Delete the dry-run records; nothing else changes.

## Definition of done

- PF passing in the same boot.
- MET-ACC-01…03 and JQS-ACC-01/03 hold.
- Machine-time forecast for E0 recorded.

## Upstream reuse implications

None.

## Comments

- 2026-12-13, departures from the allowed mutation scope (recorded after the review):
  - The experiment definition, its runner config and the placeholder arm are at `TO/experiments/dry-run.json`, `TO/experiments/dry-run.runner.json` and `TO/experiments/manifests/dry-none.json`, not under `TO/experiments/dry-run/`. The evidence allow-list (`TO/evidence.json`) admits only those paths.
  - A local branch, `token-optimisation/ref-N07` (never pushed), holds N07's canary reference.
  - AI ticket 11 was done in `~/AI` (`b016f60`, review fixes `c1884b9`) on the owner's authorisation.
  - MET-PRO-06 was not fully held (the owner's Firefox was open).
- 2026-12-13, the owner's review amendments. First-pass diagnostics are in `dry-run-diagnostics.md`, reproducible with `dry-run-diagnostics.py`. The dry-run records, `GATE.md` and `results.json` are unchanged.
  - The cause the Result line calls "not established" is now explained: the three unattributed requests are background compaction summaries that were never applied (`dry-run-diagnostics.md` §2). With them classified, the residual is 0 generated tokens and 36, 65 and 34 input tokens.
  - Decode is 90.6 % of execution time, and summaries 24.8 %. H01, H08 and N02 changed no file.
  - The corrective increment is tickets 49–53, and E0-S is ticket 54. The proposed order of work, budgets and stopping rules are in `sequence-revision-1.md`. E0-S does not run until the increment has passed review.

- 2026-12-13, owner review of sequence revision 1 (`sequence-revision-1.md` §9): the review's direction and the corrective increment (tickets 49–53, with ticket 56 added for the evaluator's G-H3, G-H4 and G-H5) are approved, CPU only. The dry-run evidence stays as it is. E0-S (ticket 54) is not authorised and waits for the increment's review gate.
