# 25: Admission and E4 / E4c (retrieval) → SEL-3

Ticket: T-OCO-6
Type: qualification
Status: needs-triage
Blocked by: 24
Wave: W4 (provisional)
Owning repo: roadmap
Spec: spec-opencode.md OCO-30…32
Requirements: OCO-30…32
Experiments: E4, E4c
Authorisation: implementation not authorised (2026-12-12)
Graph: [ticket-graph.md](../ticket-graph.md)

> Provisional: assumptions depend on earlier outcomes (SEL-k contents, E0 timing, threshold freeze) and are refined before the ticket is promoted to complete.

## Objective

Compare xerj (lexical, built from source) and CodeGraph against graphify in SEL-2; admit at most one into SEL-3.

## Deliverables

- Admission records; E4, E4c GATEs; SEL-3 manifest.

## Dependencies and blocking conditions

- 24 T-OCO-5 Admission and E2 / E3 / E3h (E3r conditional) → SEL-2 (`24-run-e2-e3-e3h.md`)
- Blocking condition: Third-party admission record before any install (TOK-SEC-05); MCP audit (TOK-SEC-06); installs only into the arm prefix, after separate install approval.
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

Raw: `TO/runs/<run-id>/raw/` (gitignored). Committed: per run `manifest.json` and `run.json`; per experiment `TO/experiments/E4/E4c/GATE.md` and `results.json` (TOK-EVD-02), each citing the threshold hash (MET-STA-07). Archive class `screening/` under `~/evidence-archive/token-optimisation/` (TOK-EVD-07).

## Rollback

Experiment arms are isolated profile directories (`TO/profiles/<arm>/`); deleting them restores the control (OCO-NFR-01). Nothing is adopted into the repo config by this ticket; adoption is T-OCO-9.

## Definition of done

- A GATE file with an outcome per experiment.
- A correctly executed experiment that ends in REJECT, DEFER or INCONCLUSIVE satisfies this definition of done (TOK-GOV-06).

## Upstream reuse implications

KEEPs become adoption candidates (T-OCO-9) and, for generic components, extraction candidates (T-TOK-X1).

## Comments

- 2026-12-13, owner review of sequence revision 1 (`sequence-revision-1.md` §9): OD-1: E4 and E4c are DEFERRED under TOK-GOV-10, not REJECTED, so that Profiles F, G and H and the E8 workstream proceed earlier. Each keeps its control (SEL-2). If one later qualifies there, its incremental contribution to the then-current selected architecture is evaluated before adoption, where necessary.
- 2026-12-14, practical sprint 1 (practical feasibility only, not qualification; `TO/practical/RESULTS.md`): not exercised (Graphify and symbol-aware retrieval were not run in the window). The next sprint addresses this ticket, with JLCP1 as its practical control.
