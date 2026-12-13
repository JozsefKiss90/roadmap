# 39: Run E8, E8t, E8m, E8c (output and loop controls)

Ticket: T-OCO-8
Type: qualification
Status: needs-triage
Blocked by: 36, 55, 57
Also blocked by: AI ticket 16
Wave: W5 (provisional)
Owning repo: roadmap
Spec: spec-opencode.md OCO-50…53
Requirements: OCO-50…53
Experiments: E8, E8t, E8m, E8c
Authorisation: implementation not authorised (2026-12-12)
Graph: [ticket-graph.md](../ticket-graph.md)

> Provisional: assumptions depend on earlier outcomes (SEL-k contents, E0 timing, threshold freeze) and are refined before the ticket is promoted to complete.

## Objective

Test output-token and loop controls, TokenEconomizer, claude-mem overhead (local, observer off) and local CPU-model compaction against SEL-5.

## Deliverables

- E8, E8t, E8m, E8c GATEs (E8t may be DEFER).

## Dependencies and blocking conditions

- 36 T-DET-11 DET selection: freeze SEL-5 (`36-freeze-sel-5.md`)
- 55 T-OCO-14 Run E8r and E8o (reasoning budget, output budget) against CFG-E0 (`55-run-e8r-e8o.md`)
- AI ticket 16 (AI-16) Secondary serving test units for Profile J (`~/AI/.scratch/local-model-setup/issues/16-secondary-serving-units.md`)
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

Raw: `TO/runs/<run-id>/raw/` (gitignored). Committed: per run `manifest.json` and `run.json`; per experiment `TO/experiments/E8/E8t/E8m/E8c/GATE.md` and `results.json` (TOK-EVD-02), each citing the threshold hash (MET-STA-07). Archive class `screening/` under `~/evidence-archive/token-optimisation/` (TOK-EVD-07).

## Rollback

Experiment arms are isolated profile directories (`TO/profiles/<arm>/`); deleting them restores the control (OCO-NFR-01). Nothing is adopted into the repo config by this ticket; adoption is T-OCO-9.

## Definition of done

- A GATE file with an outcome per experiment.
- A correctly executed experiment that ends in REJECT, DEFER or INCONCLUSIVE satisfies this definition of done (TOK-GOV-06).

## Upstream reuse implications

KEEPs become adoption candidates (T-OCO-9) and, for generic components, extraction candidates (T-TOK-X1).

## Comments

- 2026-12-13, sequence revision 1 (PROPOSED, the ticket 19 review; `sequence-revision-1.md`): E8 keeps its identifier, its control (SEL-5) and OCO-50. The reasoning budget and the output budget are measured first, as E8r and E8o against CFG-E0 (ticket 55); E8 then tests the selected values with the loop controls. Evidence for the loop controls: N07 spent about three of its ten minutes on nine denied commit attempts after its fix. Whether a compaction-policy arm is added is the owner's decision OD-3.

- 2026-12-13, owner review of sequence revision 1 (`sequence-revision-1.md` §9): OD-2 and OD-3: a successful E8r, E8o or E8b value feeds this experiment as the value to test and does not change SEL-1 or SEL-2. The compaction-policy subgroup E8b is ticket 57 (OCO-56). E8c stays as OCO-53 defines it; E8b.5 names only its feasibility probe.
