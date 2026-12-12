# 43: Run E9b: end-to-end Jarvis with the E9a winner

Ticket: T-OCO-12
Type: qualification
Status: needs-triage
Blocked by: 40
Also blocked by: AI ticket 15
Wave: W6 (provisional)
Owning repo: roadmap
Spec: AI SPEC INF-40; spec.md §9 (E9b)
Requirements: INF-40
Experiments: E9b
Authorisation: implementation not authorised (2026-12-12)
Graph: [ticket-graph.md](../ticket-graph.md)

> Provisional: assumptions depend on earlier outcomes (SEL-k contents, E0 timing, threshold freeze) and are refined before the ticket is promoted to complete.

## Objective

Run JQS-Q with SEL-6 against the AI test profile handed over by AI ticket 15, versus SEL-6 on the production profile.

## Deliverables

- E9b GATE; the test profile hash recorded.

## Dependencies and blocking conditions

- AI ticket 15 (AI-15) Speculative test-profile handoff for E9b (`~/AI/.scratch/local-model-setup/issues/15-spec-profile-handoff-e9b.md`)
- 40 T-OCO-11 Freeze SEL-6 (`40-freeze-sel-6.md`)
- Blocking condition: implementation authorisation from the owner (not given as of 2026-12-12).

## Allowed mutation scope

- Scope refined at promotion to complete; provisional: `agentkit/**`, `TO/**` as named in the deliverables
- Commits on a roadmap feature branch (never `main`, never pushed). No `graphify-out/` in any commit.

## Non-goals

- Changing Jarvis source or approved asset states outside benchmark clones.
- Global configuration changes.
- Adopting the profile in production (a separate AI ticket after KEEP).

## Acceptance tests

- Each GATE cites the frozen threshold hash and a same-boot PF.
- Every arm's manifest names its control (TOK-GOV-02).

## Benchmark requirements

JQS-S ≥ 3 runs per arm, then JQS-Q ≥ 5 runs per arm for KEEP/CONDITIONAL candidates (provisional; set from E0 timing).

## Resource constraints

GPU-exclusive window: the roadmap runner holds the AI GPU lock (INF-38) for every measured run. No other browser, GPU or CPU-heavy job runs (MET-PRO-06). RAM within the AI policy: RSS + every `--cache-ram` cap ≤ 96 GiB and ≥ 25 GiB free (TOK-NFR-03). Timeout 1.5× the task envelope, with process-group cancellation (TOK-SEC-07). The llama service is checked healthy before and after.

## Evidence destination

Raw: `TO/runs/<run-id>/raw/` (gitignored). Committed: per run `manifest.json` and `run.json`; per experiment `TO/experiments/E9b/GATE.md` and `results.json` (TOK-EVD-02), each citing the threshold hash (MET-STA-07). Archive class `qualification/` under `~/evidence-archive/token-optimisation/` (TOK-EVD-07).

## Rollback

Experiment arms are isolated profile directories (`TO/profiles/<arm>/`); deleting them restores the control (OCO-NFR-01). Nothing is adopted into the repo config by this ticket; adoption is T-OCO-9.

## Definition of done

- A GATE file with an outcome per experiment.
- A correctly executed experiment that ends in REJECT, DEFER or INCONCLUSIVE satisfies this definition of done (TOK-GOV-06).

## Upstream reuse implications

KEEPs become adoption candidates (T-OCO-9) and, for generic components, extraction candidates (T-TOK-X1).
