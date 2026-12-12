# 11: Analysis: results.json, statistics and GATE.md generator

Ticket: T-MET-5
Type: implementation
Status: done
Blocked by: 08
Wave: W2 (complete)
Owning repo: roadmap
Spec: spec-methodology.md §6.6–6.9 (MET-STA, MET-OUT, MET-COH)
Requirements: MET-STA-01…05, MET-OUT-01…06, MET-COH-01, TOK-GOV-02, TOK-GOV-03, TOK-ACC-04, TOK-GOV-06
Authorisation: authorised by the owner (`/implement` of tickets 11–13, 2026-12-12)
Result: `agentkit analyse` implemented (`agentkit/src/analyse/`): MET-STA-02…05 statistics, a seeded paired bootstrap, every hard, performance and contention gate, and the KEEP/REJECT/DEFER/CONDITIONAL/INCONCLUSIVE (and PENDING) outcome engine, writing `results.json` (schema version 2) and a GATE.md in the AI GATE layout. Refuses mixed cohorts, runs without a PF record of their boot, unnamed manifests and manifests with a rejected mechanism. 25 analyse tests pass on synthetic data, one or more per outcome class. `TO/thresholds.json` holds the spec's values, marked provisional.
Graph: [ticket-graph.md](../ticket-graph.md)

## Objective

Turn run records into `results.json` and a GATE.md with the outcome rules applied mechanically.

## Deliverables

- `agentkit analyse <experiment>`: raw values, median, IQR, min/max, failures (MET-STA-02); paired bootstrap 90% interval (MET-STA-03); exact correctness counts (MET-STA-04); depth buckets (MET-STA-05).
- Outcome engine for KEEP/REJECT/DEFER/CONDITIONAL/INCONCLUSIVE (MET-OUT-01…05) reading thresholds from `TO/thresholds.json`; negative results in equal detail (MET-OUT-06).
- Cohort labels; refusal to pool cohorts (MET-COH-01); refusal to analyse a run without a PF record of the same boot (TOK-ACC-04).
- Named control manifests only (TOK-GOV-02); a REJECT/DEFER/INCONCLUSIVE mechanism cannot appear in a later manifest without a new experiment (TOK-GOV-03).

## Dependencies and blocking conditions

- 08 T-MET-2 Collectors: OpenCode DB and export, ledger, resource sampler (`08-collectors.md`)
- Blocking condition: implementation authorisation from the owner (not given as of 2026-12-12).

## Allowed mutation scope

- `agentkit/src/analyse/**`, tests
- `TO/thresholds.json` (provisional values from the specs, marked provisional)
- Commits on a roadmap feature branch (never `main`, never pushed). No `graphify-out/` in any commit.

## Non-goals

- Calibrating thresholds (T-MET-7).
- Any experiment run.

## Acceptance tests

- Synthetic datasets with known answers for each outcome class.
- Bootstrap is seeded and reproducible.
- Mixed-cohort input is refused.
- A manifest including a rejected mechanism is refused.

## Benchmark requirements

None. No model session and no GPU measurement; correctness is shown by the acceptance tests.

## Resource constraints

CPU only. The llama services are neither used nor restarted and the GPU is not touched. No network beyond loopback. RAM within the AI admission policy (≥ 25 GiB free). No package installs: a new dependency needs TOK-SEC-05 admission and owner approval first.

## Evidence destination

Synthetic test data only.

## Rollback

`git revert` the ticket's commits. The change is additive, so nothing outside the allowed scope needs restoring.

## Definition of done

- Tests pass for every outcome class.
- GATE.md template matches the AI GATE layout (verdict, criterion/evidence table, caveats, files).

## Upstream reuse implications

Generic agentkit component in incubation (TOK-UPS-01). It moves upstream only after generic qualification, cross-project qualification (X1) and all nine ADR 0006 extraction-gate conditions (TOK-UPS-04).

## Implementation notes (2026-12-12)

- Outside the stated mutation scope, all additive: `agentkit/schema/thresholds.schema.json` (the thresholds contract); results schema version 2 (`control`, `treatment`, `mechanisms`, `decided_at`, verdict `UNAVAILABLE`); arm schema version 2 (`mechanisms`, so a manifest lists its mechanisms explicitly, TOK-GOV-02); the runner writes `boot_id` to `raw/runner.json` so analysis can check TOK-ACC-04's same-boot condition; the `analyse` command in `cli.ts`. Version 1 schemas are in `schema/history/`.
- Judgement calls, documented in `agentkit/src/analyse/README.md`: a hard gate fails "reproducibly" from 2 failing treatment runs (`reject_min_failing_runs`); one failing run gives INCONCLUSIVE. The performance effect is the median over tasks of each task's failure-aware relative change, and the bootstrap resamples runs within each arm and task. CONDITIONAL is found mechanically by task class (with `--tasks-dir`). G-H9 and G-H10 need `--attest`. PENDING (already in the results schema) covers a win whose hard gates are not all shown yet.
- G-C3 is always UNAVAILABLE: the run record has no primary step latency metric.
- Deferred: TOK-GOV-03's runner half (refusing such a manifest before a run starts). Analysis refuses it afterwards.

## Review fixes (2026-12-12)

- **INCONCLUSIVE only after promotion-level repetitions.** It is final, and TOK-GOV-03 bars the mechanism afterwards; MET-OUT-05 allows it only after promotion-level repetitions. These states were INCONCLUSIVE and are now PENDING:
  - too few runs for screening;
  - a hard gate failing in fewer than `reject_min_failing_runs` runs;
  - a win at screening level only;
  - no difference below `promotion_min_runs`.
- **CONDITIONAL** now also needs `promotion_min_runs`.
- **Malformed JSON.** A malformed thresholds file or run record is now a refusal (exit 3), not a crash.
- **The KEEP reason** mentions the rollback only when G-H9 applies.
- **Open, needing an owner:**
  - TOK-GOV-03's runner half: the runner should refuse a manifest that names a barred mechanism before any GPU time is spent. No ticket owns it yet.
  - MET-OUT-01's "on the qualification suite": the experiment has no field naming the suite.
  - G-H6's 96 GiB RSS-plus-caps limit and VRAM reserve.
  - Depth buckets (MET-STA-05) for rate metrics other than M21.
