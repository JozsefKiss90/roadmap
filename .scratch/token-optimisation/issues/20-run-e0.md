# 20: Run E0 (baseline) on JQS-Q and JQS-E2E

Ticket: T-OCO-3
Type: qualification
Status: needs-triage
Blocked by: 19, 54, 56
Wave: W3 (draft)
Owning repo: roadmap
Spec: spec-opencode.md OCO-10, OCO-ACC-01; spec-methodology.md §6.1
Requirements: OCO-10, OCO-17, OCO-ACC-01, MET-PRO-12, MET-PRO-16, JQS-13
Experiments: E0
Authorisation: implementation not authorised (2026-12-12)
Graph: [ticket-graph.md](../ticket-graph.md)

> Draft: refined after T-TOK-DRY (machine-time forecast, task trims).

## Objective

Establish the baseline distribution: per-task acceptance, wall-clock, tokens and depth-bucketed rates for CFG-E0, 5 runs per task.

## Deliverables

- CFG-E0 manifest frozen.
- 5 runs × (JQS-Q + N08), interleaved where applicable, cold and warm as specified.
- E0 GATE.md (baseline, no decision) and results.json.
- OCO-ACC-01 check: ticket-06 task behaviour reproduced.

## Dependencies and blocking conditions

- 19 T-TOK-DRY Screening-suite dry run with a passing PF (W2 exit gate) (`19-screening-dry-run.md`)
- 54 T-OCO-13 Run E0-S (screening baseline) on JQS-S (`54-run-e0-s.md`)
- Blocking condition: A passing PF in the same boot as the runs (MET-PRO-10, TOK-SEC-13).
- Blocking condition: GPU-exclusive window; no AI E9a ticket running (INF-38).
- Blocking condition: implementation authorisation from the owner (not given as of 2026-12-12).

## Allowed mutation scope

- `TO/runs/**`, `TO/experiments/E0/`
- Commits on a roadmap feature branch (never `main`, never pushed). No `graphify-out/` in any commit.

## Non-goals

- Any treatment.
- Changing thresholds (T-MET-7).

## Acceptance tests

- Every run has a PF of the same boot.
- No run contaminated (canary, prompt scan).
- Results reproducible from raw (MET-NFR-02).

## Benchmark requirements

JQS-Q (H01–H10, N01–N07, C01, C02) + N08, 5 repetitions each. Machine time per the dry-run forecast; trim per K-4 if over one day, recorded.

## Resource constraints

GPU-exclusive window: the roadmap runner holds the AI GPU lock (INF-38) for every measured run. No other browser, GPU or CPU-heavy job runs (MET-PRO-06). RAM within the AI policy: RSS + every `--cache-ram` cap ≤ 96 GiB and ≥ 25 GiB free (TOK-NFR-03). Timeout 1.5× the task envelope, with process-group cancellation (TOK-SEC-07). The llama service is checked healthy before and after.

## Evidence destination

Raw: `TO/runs/<run-id>/raw/` (gitignored). Committed: per run `manifest.json` and `run.json`; per experiment `TO/experiments/E0/GATE.md` and `results.json` (TOK-EVD-02), each citing the threshold hash (MET-STA-07). Archive class `qualification/` under `~/evidence-archive/token-optimisation/` (TOK-EVD-07).

## Rollback

Records only; nothing to roll back.

## Definition of done

- E0 GATE and results committed.
- OCO-ACC-01 holds.

## Upstream reuse implications

None.

## Comments

- 2026-12-13, sequence revision 1 (PROPOSED, the ticket 19 review; `sequence-revision-1.md`): E0 follows E0-S (ticket 54) and its review. The K-4 trim is decided there (OD-5): untrimmed, one repetition of JQS-Q and N08 is up to 29.6 h and five are up to 148 h. The definition gains a machine-time budget and stopping rules (MET-PRO-14) and has no control arm (MET-PRO-15). CFG-E0 is unchanged.

- 2026-12-13, owner review of sequence revision 1 (`sequence-revision-1.md` §9): OD-5: the trim of E0 is decided after the E0-S review, or after a stopping rule establishes a floor case. The original 100-run design (20 tasks × 5 repetitions) is not run (OCO-17). After a severe floor in E0-S, E0 does not follow automatically: the CFG-MVE path (ticket 58) comes first. The other 17 tasks need their independent gate checks before E0 (ticket 56, JQS-13).
