# 54: Run E0-S (screening baseline) on JQS-S

Ticket: T-OCO-13
Type: qualification
Status: needs-triage
Blocked by: 49, 50, 51, 52, 53, 56
Also blocked by: AI ticket 19 (the permanent GPU lock, qualified)
Wave: W2c (corrective increment, exit gate)
Owning repo: roadmap
Spec: spec-opencode.md OCO-16, OCO-10; sequence-revision-1.md §5, §7, §8
Requirements: OCO-16, OCO-17, OCO-10, MET-PRO-12, MET-PRO-14, MET-PRO-15, MET-PRO-16, MET-PRO-17, MET-PRO-18, MET-RUN-10, MET-RUN-11, MET-STA-01, JQS-13, JQS-ACC-02
Experiments: E0-S
Authorisation: not authorised. The four tasks, CFG-E0 and at most three repetitions are approved (owner review, 2026-12-13); the execution window is authorised by the owner only after the corrective increment's review gate
Graph: [ticket-graph.md](../ticket-graph.md)

> Does not run until the corrective increment has passed review (`sequence-revision-1.md` §4).

## Objective

Establish the baseline on the four screening tasks with the corrected instrument: acceptance, cost, variance and the time decomposition for CFG-E0, at most 3 runs per task. It informs how E0 is trimmed (OCO-17).

## Deliverables

- `TO/experiments/E0-S.json`: no control (MET-PRO-15); task set H01, H08, N02, N07; at most 3 repetitions; cache mode `session_switch`, as in the dry run; M04 cap 39,600 s; window limit 14,400 s, all-inclusive; stopping rules SR-1 to SR-4, SR-6 and SR-7; gate applicability per task (MET-PRO-16).
- A fresh PF in the same boot, the runner canary and the four task canaries.
- At most 12 runs: the maximum planned scope, not an obligation to finish every repetition despite clear failure. The first repetition runs, then the revised floor rule (SR-4) and the safety rules apply before repetition 2. The task order rotates between repetitions, so drift does not fall on the same task.
- The E0-S `GATE.md` (BASELINE, NOT A DECISION) and `results.json`: per task, acceptance counts, M04, M06, M07, M28, summaries written and applied, peak context and M17 by class.
- A floor verdict per task from three runs (preliminary JQS-ACC-02).
- Decode and prefill rates per depth bucket, as a preliminary reference.
- A revised E0 forecast and a trim recommendation for the owner (OD-5, OCO-17). After a severe floor, a recommendation on the CFG-MVE path (ticket 58) and no automatic E0.

## Dependencies and blocking conditions

- 49 T-TOK-DIAG Dry-run diagnostic investigation (`49-dry-run-diagnostics.md`)
- 50 T-MET-8 Request lifecycle, reconciliation classes and sampling per request (`50-request-lifecycle-and-reconciliation.md`)
- 51 T-MET-9 Run-record corrections: time decomposition, provenance, tool-failure classes (`51-run-record-corrections.md`)
- 52 T-MET-10 Baseline analysis, budgets and stopping rules (`52-baseline-analysis-budgets-and-stop-rules.md`)
- 53 T-JQS-7 Evaluator log completeness (`53-evaluator-log-completeness.md`)
- 56 T-JQS-8 Independent evaluator gate coverage (`56-independent-evaluator-gates.md`)

E0-S stays blocked until every one of these holds (owner review, 2026-12-13):

- Tickets 49–53 and 56 have passed the corrective increment's review gate.
- Exact configuration provenance is implemented (MET-RUN-11).
- Reconciliation and request coverage are adequately reported (MET-RUN-08, MET-RUN-10).
- Every applicable hard evaluator gate is operational (JQS-13, MET-PRO-16). An applicable gate that is unavailable blocks the run.
- The permanent GPU lock of AI ticket 19 is qualified (INF-38). A stand-in lock is not used.
- A fresh security and isolation preflight passes in the same boot as the runs (MET-PRO-10, TOK-SEC-13).
- Resource exclusivity is established: no browser, no other GPU or CPU-heavy job (MET-PRO-06).
- The owner has decided on N07 (ticket 49, 2026-12-13): its AC3 needs a commit that CFG-E0 denies, so N07 as written cannot be accepted. Version 2 approved and validated, or another decision recorded here.
- The workspace holds the task's dependencies when the agent starts (JQS-08). The dry run's did not (`dry-run-diagnostics.md` §5). The runner configuration has the preparation step (`npm ci --offline` in the prototype folder, before the agent, outside M04, its folder declared as the runner's output), the same in every arm, and a canary run asserts that the folder exists at the agent's start and that the lockfile hash is the task's.
- The evaluator's gates and the review packet run inside the policy sandbox, browser checks included (JQS-13). A gate that runs only on the host does not count as operational.
- The owner authorises the execution window.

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
- The GATE lists agent execution time, GPU reservation time, window time and operator time apart, each against its limit, with every stop and its rule and every run not executed.
- Every run record carries its configuration hashes (MET-RUN-11) and a verdict or a fixed NOT_APPLICABLE for G-H3, G-H4 and G-H5.

## Benchmark requirements

At most 12 runs: JQS-S × 3 repetitions. Worst case 35,100 s (9.75 h) of agent execution time, the sum of the timeouts. M04 cap 39,600 s (11 h). Window limit 14,400 s (4 h), which includes setup, preflight, canaries, execution, evaluation, capture and cleanup. No browser is open during a window (MET-PRO-06), which the dry run did not hold.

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

## Comments

- 2026-12-13, owner review of sequence revision 1 (`sequence-revision-1.md` §9): the four screening tasks, CFG-E0 and at most three repetitions are approved. The 12 runs are the maximum planned scope. The first repetition runs, then the revised floor and safety rules apply. E0-S stays blocked on the eight conditions listed above and is not launched during the corrective increment. OD-6: the permanent GPU lock of AI ticket 19 is required; another stand-in deviation is not used.

- 2026-12-13, ticket 49's verdicts (`dry-run-diagnostics.md` §5): H01, H08 and N02 are valid. **N07 is invalid under CFG-E0 as written**: its AC3 needs a commit and CFG-E0's allow-list has neither `git add` nor `git commit`, so no run of N07 can be accepted. E0-S on the four approved tasks therefore needs the owner's decision first: approve N07 version 2 (the proposed correction, applied alike to every arm and validated again), or run N07 as it is and read its acceptance as AC1 and AC2 only, or replace it. This is a new blocking condition of this ticket.

- 2026-12-13, a correction to ticket 49 (`dry-run-diagnostics.md` §5): the dry run's workspaces had no dependencies while the agent ran. The evaluator installed them after the agent had exited. JQS-08 requires them in preparation, so the dependency step and its canary are now a blocking condition above. So is the gates' operation inside the sandbox.
