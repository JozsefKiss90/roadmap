# 52: Baseline analysis, machine-time budgets and stopping rules

Ticket: T-MET-10
Type: implementation
Status: ready-for-agent
Blocked by: 51
Wave: W2c (corrective increment)
Owning repo: roadmap
Spec: spec-methodology.md MET-PRO-14, MET-PRO-15, MET-STA-08, MET-STA-09, MET-OUT-07; sequence-revision-1.md §7, §8
Requirements: MET-PRO-14, MET-PRO-15, MET-PRO-16, MET-PRO-17, MET-PRO-18, MET-STA-08, MET-STA-09, MET-OUT-07, MET-STA-02
Authorisation: authorised by the owner's review of 2026-12-13, CPU only (`sequence-revision-1.md` §9). No model run, no GPU use
Graph: [ticket-graph.md](../ticket-graph.md)

> Corrective increment: the dry run needed a placeholder control, reported agreement from one repetition, and had no budget or stopping rule.

## Objective

Let an experiment be a baseline without a placeholder arm, bound its machine time, stop it by rule, and report what compression experiments must show.

## Deliverables

- **Experiment schema (add-only):** `control_manifest: null` for a baseline; `machine_time_budget` (`agent_cap_seconds` for M04, `window_seconds` for the whole window, `evaluation_allowance_seconds` per run); `stopping_rules` (the rule IDs of `sequence-revision-1.md` §8); `gate_applicability` per task (MET-PRO-16).
- **Scheduler (run boundary).** It applies SR-6 before each run, evaluates SR-1b to SR-5 and SR-7 from the finished run records, and writes each stop and each run not executed to `stops.jsonl`. It never cancels a run in flight.
- **SR-4 as revised.** After the first complete repetition with no task accepted: at least half of the tasks timed out without modifying a file → `pause` for the owner's review; every task timed out without modifying a file → `stop`, a severe floor. Otherwise it continues.
- **SR-6 as revised.** Two limits: the window limit against window time (setup, preflight, canaries, execution, evaluation, capture and cleanup), and the M04 cap against agent execution time. The stop log says which one stopped the run.
- **Budget accounting (MET-PRO-18).** The scheduler's window log times each phase. The GATE reports agent execution time, GPU reservation time, window time and operator time apart, and never labels an M04 cap as the machine-time budget.
- **Safety supervision in flight (MET-PRO-17, SR-1).** The runner's watchdog ends a run at once, fail closed, on a contamination marker in the agent's output, on free RAM under the floor, or on a failed health check, and marks the run with the rule. The sandbox already refuses a connection or a write outside the policy. The experiment definition names the supervising component of each condition, and a test shows each termination.
- **Baseline mode in `analyse` (MET-PRO-15):** the arm's distribution per MET-STA-02, no comparative statistic, no outcome, and a GATE headed BASELINE, NOT A DECISION.
- **Agreement (MET-STA-09):** "not assessed" below three repetitions, and G-H8 reported accordingly.
- **The cache and context block (MET-STA-08)** for experiments whose mechanism changes the prompt or the context, and the MET-OUT-07 rule evaluated from it.
- **GATE generator:** machine time used against the cap, the stop log, and the runs not executed with the rule that stopped them.
- Fixtures, tests and README updates.

## Dependencies and blocking conditions

- 51 T-MET-9 Run-record corrections: time decomposition, provenance, tool-failure classes (`51-run-record-corrections.md`)

## Allowed mutation scope

- `agentkit/src/analyse/**`, `agentkit/src/run/**`, `agentkit/src/cli.ts`, `agentkit/schema/**`, `agentkit/test/**`
- Commits on a roadmap feature branch (never `main`, never pushed). No `graphify-out/` in any commit.

## Non-goals

- Reissuing the dry run's `GATE.md` or `results.json`: they stay as historical evidence.
- Changing a gate threshold: MET-OUT-07's value is provisional and is calibrated under MET-STA-06.

## Acceptance tests

- A one-arm baseline fixture is analysed with no placeholder arm.
- The dry-run records, analysed in baseline mode in a scratch directory, report agreement as not assessed.
- A budget fixture stops before the run that would pass the cap, and lists the runs not executed.
- SR-4 fixtures: every task timed out with no file changed → stop (severe floor); half of the tasks so, and no acceptance → pause; the dry run's own pattern (three of four timed out with no file changed, one exited normally and changed a file) → pause; one task accepted → continue.
- SR-6 fixtures: a run that fits the M04 cap but not the window is stopped by the window limit, and the reverse by the cap; a window whose setup and evaluation time alone pass the limit runs nothing.
- The GATE of a budget fixture shows the four times apart.
- Safety fixtures: a run whose agent prints a contamination marker, and a run whose health check fails mid-run, are each terminated before their timeout, marked with SR-1, and their process group is gone.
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

- MET-PRO-14, MET-PRO-15, MET-PRO-17, MET-PRO-18, MET-STA-08, MET-STA-09 and MET-OUT-07 hold on the fixtures.

## Upstream reuse implications

Generic: budgets, stopping rules and baseline mode leave with agentkit's runner and analysis.

## Comments

- 2026-12-13, owner review of sequence revision 1 (`sequence-revision-1.md` §9): authorised, CPU only. Amended as the review's §6 asks: SR-4's two triggers (pause at half, stop at all); SR-1 in flight and fail closed, with its supervising component named and tested; SR-6 with agent execution time, GPU reservation time, window time and operator time apart, and a 4 h window that includes setup, preflight, canaries, execution, evaluation, capture and cleanup.
