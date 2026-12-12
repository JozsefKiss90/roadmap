# 44: Freeze SEL-final and run E11 (integrated) on JQS-Q plus N08

Ticket: T-TOK-E11
Type: qualification
Status: needs-triage
Blocked by: 42, 43, 16
Wave: W6 (provisional)
Owning repo: roadmap
Spec: spec-methodology.md MET-PRO-20; spec.md TOK-ACC-01…03; JQS-10
Requirements: MET-PRO-20, TOK-ACC-01…03, JQS-10
Experiments: E11
Authorisation: implementation not authorised (2026-12-12)
Graph: [ticket-graph.md](../ticket-graph.md)

> Provisional: assumptions depend on earlier outcomes (SEL-k contents, E0 timing, threshold freeze) and are refined before the ticket is promoted to complete.

## Objective

Compare SEL-final with CFG-E0 on JQS-Q plus the end-to-end task N08 and report interactions; confirm every experiment and profile has an outcome.

## Deliverables

- SEL-final manifest.
- E11 GATE with interaction analysis and N08 reported separately from the stage-wise N01–N03.
- Programme acceptance checklist TOK-ACC-01…05.

## Dependencies and blocking conditions

- 42 T-RES-4 Qualify E10 (Profile J), all four modes (`42-qualify-e10.md`)
- 43 T-OCO-12 Run E9b: end-to-end Jarvis with the E9a winner (`43-run-e9b.md`)
- 16 T-JQS-6 N08 end-to-end novel asset task for E11 (`16-end-to-end-task-n08.md`)
- Blocking condition: implementation authorisation from the owner (not given as of 2026-12-12).

## Allowed mutation scope

- Scope refined at promotion to complete; provisional: `agentkit/**`, `TO/**` as named in the deliverables
- Commits on a roadmap feature branch (never `main`, never pushed). No `graphify-out/` in any commit.

## Non-goals

- Changing Jarvis source or approved asset states outside benchmark clones.
- Global configuration changes.

## Acceptance tests

- Each GATE cites the frozen threshold hash and a same-boot PF.
- Every arm's manifest names its control (TOK-GOV-02).

## Benchmark requirements

JQS-S ≥ 3 runs per arm, then JQS-Q ≥ 5 runs per arm for KEEP/CONDITIONAL candidates (provisional; set from E0 timing).

## Resource constraints

GPU-exclusive window: the roadmap runner holds the AI GPU lock (INF-38) for every measured run. No other browser, GPU or CPU-heavy job runs (MET-PRO-06). RAM within the AI policy: RSS + every `--cache-ram` cap ≤ 96 GiB and ≥ 25 GiB free (TOK-NFR-03). Timeout 1.5× the task envelope, with process-group cancellation (TOK-SEC-07). The llama service is checked healthy before and after.

## Evidence destination

Raw: `TO/runs/<run-id>/raw/` (gitignored). Committed: per run `manifest.json` and `run.json`; per experiment `TO/experiments/E11/GATE.md` and `results.json` (TOK-EVD-02), each citing the threshold hash (MET-STA-07). Archive class `integrated/` under `~/evidence-archive/token-optimisation/` (TOK-EVD-07).

## Rollback

Experiment arms are isolated profile directories (`TO/profiles/<arm>/`); deleting them restores the control (OCO-NFR-01). Nothing is adopted into the repo config by this ticket; adoption is T-OCO-9.

## Definition of done

- A GATE file with an outcome per experiment.
- A correctly executed experiment that ends in REJECT, DEFER or INCONCLUSIVE satisfies this definition of done (TOK-GOV-06).

## Upstream reuse implications

KEEPs become adoption candidates (T-OCO-9) and, for generic components, extraction candidates (T-TOK-X1).
