# 52: Baseline analysis, machine-time budgets and stopping rules

Ticket: T-MET-10
Type: implementation
Status: needs-triage
Blocked by: 51
Wave: W2c (corrective increment)
Owning repo: roadmap
Spec: spec-methodology.md MET-PRO-14, MET-PRO-15, MET-STA-08, MET-STA-09, MET-OUT-07; sequence-revision-1.md §7, §8
Requirements: MET-PRO-14, MET-PRO-15, MET-STA-08, MET-STA-09, MET-OUT-07, MET-STA-02
Authorisation: implementation not authorised (2026-12-13); awaits the owner's review of `sequence-revision-1.md`
Graph: [ticket-graph.md](../ticket-graph.md)

> Corrective increment: the dry run needed a placeholder control, reported agreement from one repetition, and had no budget or stopping rule.

## Objective

Let an experiment be a baseline without a placeholder arm, bound its machine time, stop it by rule, and report what compression experiments must show.

## Deliverables

- **Experiment schema (add-only):** `control_manifest: null` for a baseline; `machine_time_budget` (`cap_seconds`, `window_seconds`); `stopping_rules` (the rule IDs of `sequence-revision-1.md` §8).
- **Scheduler.** It applies SR-6 before each run, evaluates SR-1 to SR-5 and SR-7 from the finished run records, and writes each stop and each run not executed to `stops.jsonl`. It never cancels a run in flight.
- **Baseline mode in `analyse` (MET-PRO-15):** the arm's distribution per MET-STA-02, no comparative statistic, no outcome, and a GATE headed BASELINE, NOT A DECISION.
- **Agreement (MET-STA-09):** "not assessed" below three repetitions, and G-H8 reported accordingly.
- **The cache and context block (MET-STA-08)** for experiments whose mechanism changes the prompt or the context, and the MET-OUT-07 rule evaluated from it.
- **GATE generator:** machine time used against the cap, the stop log, and the runs not executed with the rule that stopped them.
- Fixtures, tests and README updates.

## Dependencies and blocking conditions

- 51 T-MET-9 Run-record corrections: time decomposition, provenance, tool-failure classes (`51-run-record-corrections.md`)
- Blocking condition: implementation authorisation from the owner (not given as of 2026-12-13).

## Allowed mutation scope

- `agentkit/src/analyse/**`, `agentkit/src/run/schedule.ts`, `agentkit/schema/**`, `agentkit/test/**`
- Commits on a roadmap feature branch (never `main`, never pushed). No `graphify-out/` in any commit.

## Non-goals

- Reissuing the dry run's `GATE.md` or `results.json`: they stay as historical evidence.
- Changing a gate threshold: MET-OUT-07's value is provisional and is calibrated under MET-STA-06.

## Acceptance tests

- A one-arm baseline fixture is analysed with no placeholder arm.
- The dry-run records, analysed in baseline mode in a scratch directory, report agreement as not assessed.
- A budget fixture stops before the run that would pass the cap, and lists the runs not executed.
- An SR-4 fixture (a first repetition of timeouts with no file changed) stops the experiment.
- An SR-5 fixture stops one arm and lets the others continue.
- `npm run agentkit:test` passes.

## Benchmark requirements

None.

## Resource constraints

CPU only. The llama services are neither used nor restarted and the GPU is not touched. No network beyond loopback. RAM within the AI admission policy (≥ 25 GiB free). No package installs: a new dependency needs TOK-SEC-05 admission and owner approval first.

## Evidence destination

Code and tests in `agentkit/`.

## Rollback

`git revert` the ticket's commits. The change is additive, so nothing outside the allowed scope needs restoring.

## Definition of done

- MET-PRO-14, MET-PRO-15, MET-STA-08, MET-STA-09 and MET-OUT-07 hold on the fixtures.

## Upstream reuse implications

Generic: budgets, stopping rules and baseline mode leave with agentkit's runner and analysis.
