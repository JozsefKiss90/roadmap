# 38: Qualify E7i (Profile I)

Ticket: T-RES-2
Type: qualification
Status: needs-triage
Blocked by: 37, 28, 30, 36
Also blocked by: AI ticket 17
Wave: W5 (provisional)
Owning repo: roadmap
Spec: spec-resources.md RES-I-30
Requirements: RES-I-30
Experiments: E7i · Profiles: I
Authorisation: implementation not authorised (2026-12-12)
Graph: [ticket-graph.md](../ticket-graph.md)

> Provisional: assumptions depend on earlier outcomes (SEL-k contents, E0 timing, threshold freeze) and are refined before the ticket is promoted to complete.

## Objective

Test parallel F/G preparation for the next tasks of JQS-SEQ against SEL-5, interactive profile (G-C1).

## Deliverables

- E7i GATE.

## Dependencies and blocking conditions

- 37 T-RES-1 Profile I: generic bounded batch runner (`37-agentkit-batch.md`)
- 28 T-DET-3 Profile G: Jarvis check catalogue and parsers (`28-jarvis-check-catalogue.md`)
- 30 T-DET-5 Profile F: Jarvis context adapter (`30-jarvis-context-adapter.md`)
- 36 T-DET-11 DET selection: freeze SEL-5 (`36-freeze-sel-5.md`)
- AI ticket 17 (AI-17) Thread-pinning test profile (for RES-I-12) (`~/AI/.scratch/local-model-setup/issues/17-thread-pinning-test.md`)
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

Raw: `TO/runs/<run-id>/raw/` (gitignored). Committed: per run `manifest.json` and `run.json`; per experiment `TO/experiments/E7i/GATE.md` and `results.json` (TOK-EVD-02), each citing the threshold hash (MET-STA-07). Archive class `screening/` under `~/evidence-archive/token-optimisation/` (TOK-EVD-07).

## Rollback

Experiment arms are isolated profile directories (`TO/profiles/<arm>/`); deleting them restores the control (OCO-NFR-01). Nothing is adopted into the repo config by this ticket; adoption is T-OCO-9.

## Definition of done

- A GATE file with an outcome per experiment.
- A correctly executed experiment that ends in REJECT, DEFER or INCONCLUSIVE satisfies this definition of done (TOK-GOV-06).

## Upstream reuse implications

KEEPs become adoption candidates (T-OCO-9) and, for generic components, extraction candidates (T-TOK-X1).
