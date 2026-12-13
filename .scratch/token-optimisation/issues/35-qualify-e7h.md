# 35: Qualify E7h (Profile H)

Ticket: T-DET-10
Type: qualification
Status: needs-triage
Blocked by: 32, 28, 26
Wave: W5 (provisional)
Owning repo: roadmap
Spec: spec-deterministic.md DET-H-30
Requirements: DET-H-30, DET-H-31
Experiments: E7h · Profiles: H
Authorisation: implementation not authorised (2026-12-12)
Graph: [ticket-graph.md](../ticket-graph.md)

> Provisional: assumptions depend on earlier outcomes (SEL-k contents, E0 timing, threshold freeze) and are refined before the ticket is promoted to complete.

## Objective

Test structured patch ops on op-expressible tasks (H01, H02, H09, N02, part of N03) against SEL-4.

## Deliverables

- E7h GATE.

## Dependencies and blocking conditions

- 32 T-DET-7 Profile H: Jarvis patch-op catalogue (`32-jarvis-patch-ops.md`)
- 28 T-DET-3 Profile G: Jarvis check catalogue and parsers (`28-jarvis-check-catalogue.md`)
- 26 T-OCO-7 Admission and E5 (Serena) → SEL-4 (`26-run-e5.md`)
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

Raw: `TO/runs/<run-id>/raw/` (gitignored). Committed: per run `manifest.json` and `run.json`; per experiment `TO/experiments/E7h/GATE.md` and `results.json` (TOK-EVD-02), each citing the threshold hash (MET-STA-07). Archive class `screening/` under `~/evidence-archive/token-optimisation/` (TOK-EVD-07).

## Rollback

Experiment arms are isolated profile directories (`TO/profiles/<arm>/`); deleting them restores the control (OCO-NFR-01). Nothing is adopted into the repo config by this ticket; adoption is T-OCO-9.

## Definition of done

- A GATE file with an outcome per experiment.
- A correctly executed experiment that ends in REJECT, DEFER or INCONCLUSIVE satisfies this definition of done (TOK-GOV-06).

## Upstream reuse implications

KEEPs become adoption candidates (T-OCO-9) and, for generic components, extraction candidates (T-TOK-X1).

## Comments

- 2026-12-13, sequence revision 1 (PROPOSED, the ticket 19 review; `sequence-revision-1.md`): E7h reports N02 apart from the other op-expressible tasks (DET-H-31). In the dry run N02 used 30 minutes and 40,290 generated tokens without one edit. If the owner approves TOK-GOV-10, E5 (ticket 26) is deferred and SEL-4 is SEL-2 carried forward; the `Blocked by` line is updated then.

- 2026-12-13, owner review of sequence revision 1 (`sequence-revision-1.md` §9): N02 is confirmed as the representative workload for deterministic structured-operation qualification (DET-H-31). The targeted run on N02 belongs to this ticket, not to ticket 55.
