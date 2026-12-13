# 54: Run E0-S (screening baseline) on JQS-S

Ticket: T-OCO-13
Type: qualification
Status: needs-triage
Blocked by: 49, 50, 51, 52, 53
Also blocked by: AI ticket 19 (or the stand-in lock recorded as a deviation)
Wave: W2c (corrective increment, exit gate)
Owning repo: roadmap
Spec: spec-opencode.md OCO-16, OCO-10; sequence-revision-1.md §5, §7, §8
Requirements: OCO-16, OCO-10, MET-PRO-12, MET-PRO-14, MET-PRO-15, MET-STA-01, JQS-ACC-02
Experiments: E0-S
Authorisation: implementation not authorised (2026-12-13); awaits the owner's review of `sequence-revision-1.md`
Graph: [ticket-graph.md](../ticket-graph.md)

> Does not run until the corrective increment has passed review (`sequence-revision-1.md` §4).

## Objective

Establish the baseline on the four screening tasks with the corrected instrument: acceptance, cost, variance and the time decomposition for CFG-E0, 3 runs per task. It decides how E0 is trimmed.

## Deliverables

- `TO/experiments/E0-S.json`: no control (MET-PRO-15); task set H01, H08, N02, N07; 3 repetitions; cache mode `session_switch`, as in the dry run; cap 39,600 s; window 14,400 s; stopping rules SR-1 to SR-4, SR-6 and SR-7.
- A fresh PF in the same boot, the runner canary and the four task canaries.
- 12 runs in three windows, one repetition each. The task order rotates between repetitions, so drift does not fall on the same task.
- The E0-S `GATE.md` (BASELINE, NOT A DECISION) and `results.json`: per task, acceptance counts, M04, M06, M07, M28, summaries written and applied, peak context and M17 by class.
- A floor verdict per task from three runs (preliminary JQS-ACC-02).
- Decode and prefill rates per depth bucket, as a preliminary reference.
- A revised E0 forecast and a K-4 trim recommendation for the owner (OD-5).

## Dependencies and blocking conditions

- 49 T-TOK-DIAG Dry-run diagnostic investigation (`49-dry-run-diagnostics.md`)
- 50 T-MET-8 Request lifecycle, reconciliation classes and sampling per request (`50-request-lifecycle-and-reconciliation.md`)
- 51 T-MET-9 Run-record corrections: time decomposition, provenance, tool-failure classes (`51-run-record-corrections.md`)
- 52 T-MET-10 Baseline analysis, budgets and stopping rules (`52-baseline-analysis-budgets-and-stop-rules.md`)
- 53 T-JQS-7 Evaluator log completeness (`53-evaluator-log-completeness.md`)
- Blocking condition: the corrective increment has passed its review gate.
- Blocking condition: A passing PF in the same boot as the runs (MET-PRO-10, TOK-SEC-13).
- Blocking condition: GPU-exclusive window through AI ticket 19's lock (INF-38). If that ticket is not done, the stand-in lock is used and recorded as a deviation in the GATE.
- Blocking condition: implementation authorisation from the owner (not given as of 2026-12-13).

## Allowed mutation scope

- `TO/runs/**` (manifests and records only), `TO/experiments/E0-S.json`, `TO/experiments/E0-S/`
- Commits on a roadmap feature branch (never `main`, never pushed). No `graphify-out/` in any commit.

## Non-goals

- Any treatment, and any change to CFG-E0.
- Any outcome decision.
- E0 on JQS-Q (ticket 20) and calibration (ticket 21).

## Acceptance tests

- Every run has a PF of the same boot.
- Every record validates and rebuilds byte-identical from raw.
- The unexplained reconciliation residual is within 2% on every run (MET-RUN-08).
- No canary or contamination failure.
- The GATE lists machine time against the cap, every stop with its rule, and every run not executed.

## Benchmark requirements

12 runs: JQS-S × 3 repetitions. Worst case 35,100 s (9.75 h), the sum of the timeouts. Cap 39,600 s (11 h) of agent wall clock. No browser is open during a window (MET-PRO-06), which the dry run did not hold.

## Resource constraints

GPU-exclusive window: the roadmap runner holds the AI GPU lock (INF-38) for every measured run. No other browser, GPU or CPU-heavy job runs (MET-PRO-06). RAM within the AI policy: RSS + every `--cache-ram` cap ≤ 96 GiB and ≥ 25 GiB free (TOK-NFR-03). Timeout 1.5× the task envelope, with process-group cancellation (TOK-SEC-07). The llama service is checked healthy before and after.

## Evidence destination

Raw: `TO/runs/<run-id>/raw/` (gitignored). Committed: per run `manifest.json` and `run.json`; `TO/experiments/E0-S/GATE.md` and `results.json` (TOK-EVD-02). Archive class `screening/` under `~/evidence-archive/token-optimisation/` (TOK-EVD-07).

## Rollback

Records only; nothing to roll back.

## Definition of done

- The E0-S GATE and results are committed, with the floor verdicts and the E0 forecast.
- A run stopped correctly by a rule, with the stop recorded, also satisfies this definition of done.

## Upstream reuse implications

None.
