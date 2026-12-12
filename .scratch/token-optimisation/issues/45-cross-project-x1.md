# 45: X1 cross-project validation and extraction-gate reviews

Ticket: T-TOK-X1
Type: qualification
Status: needs-triage
Blocked by: 17, 40
Wave: W6 (provisional)
Owning repo: roadmap
Spec: spec.md TOK-UPS-01…04; DET-ACC-01
Requirements: TOK-UPS-01…04, DET-ACC-01
Experiments: X1
Authorisation: implementation not authorised (2026-12-12)
Graph: [ticket-graph.md](../ticket-graph.md)

> Provisional: assumptions depend on earlier outcomes (SEL-k contents, E0 timing, threshold freeze) and are refined before the ticket is promoted to complete.

## Objective

Qualify the KEEP agentkit components on C01–C03 and review each against the nine-condition extraction gate; reconsider C04 and other consumers once a component has passed generic qualification (JQS-11).

## Deliverables

- X1 GATE.
- One extraction-gate review per candidate component; an extraction ADR only if all nine conditions hold.
- A C04 reconsideration note.

## Dependencies and blocking conditions

- 17 T-JQS-4 C tasks C01–C03: pin, held-out evaluators, fixtures (C04 deferred) (`17-cross-project-tasks-c01-c03.md`)
- 40 T-OCO-11 Freeze SEL-6 (`40-freeze-sel-6.md`)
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

Raw: `TO/runs/<run-id>/raw/` (gitignored). Committed: per run `manifest.json` and `run.json`; per experiment `TO/experiments/X1/GATE.md` and `results.json` (TOK-EVD-02), each citing the threshold hash (MET-STA-07). Archive class `cross-project/` under `~/evidence-archive/token-optimisation/` (TOK-EVD-07).

## Rollback

Experiment arms are isolated profile directories (`TO/profiles/<arm>/`); deleting them restores the control (OCO-NFR-01). Nothing is adopted into the repo config by this ticket; adoption is T-OCO-9.

## Definition of done

- A GATE file with an outcome per experiment.
- A correctly executed experiment that ends in REJECT, DEFER or INCONCLUSIVE satisfies this definition of done (TOK-GOV-06).

## Upstream reuse implications

This ticket decides which components may be extracted.
