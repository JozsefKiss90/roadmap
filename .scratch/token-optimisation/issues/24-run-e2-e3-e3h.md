# 24: Admission and E2 / E3 / E3h (E3r conditional) → SEL-2

Ticket: T-OCO-5
Type: qualification
Status: needs-triage
Blocked by: 23, 01
Wave: W4 (provisional)
Owning repo: roadmap
Spec: spec-opencode.md OCO-20…24; spec.md TOK-GOV-04
Requirements: OCO-20…24, TOK-GOV-04, TOK-SEC-05, TOK-SEC-06, MET-STA-08, MET-OUT-07
Experiments: E2, E3, E3h, E3r
Authorisation: implementation not authorised (2026-12-12)
Graph: [ticket-graph.md](../ticket-graph.md)

> Provisional: assumptions depend on earlier outcomes (SEL-k contents, E0 timing, threshold freeze) and are refined before the ticket is promoted to complete.

## Objective

Compare output-compression mechanisms head-to-head against SEL-1 and admit at most one into SEL-2.

## Deliverables

- Admission records for Chisle, context-mode, Headroom (and RTK only with a written distinct hypothesis).
- E2, E3, E3h (E3r conditional) GATEs; SEL-2 manifest.

## Dependencies and blocking conditions

- 23 T-OCO-4 Run E1a–E1d and E1 (repo-config levers) → SEL-1 (`23-run-e1.md`)
- 01 T-OCO-2 Tool-matrix rows and overlap groups before any trial (`01-matrix-rows-and-overlap-groups.md`)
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

Raw: `TO/runs/<run-id>/raw/` (gitignored). Committed: per run `manifest.json` and `run.json`; per experiment `TO/experiments/E2/E3/E3h/E3r/GATE.md` and `results.json` (TOK-EVD-02), each citing the threshold hash (MET-STA-07). Archive class `screening/` under `~/evidence-archive/token-optimisation/` (TOK-EVD-07).

## Rollback

Experiment arms are isolated profile directories (`TO/profiles/E2*`, `E3*`); deleting them restores the control (OCO-NFR-01). Nothing is adopted into the repo config by this ticket; adoption is T-OCO-9.

## Definition of done

- A GATE file with an outcome per experiment.
- A correctly executed experiment that ends in REJECT, DEFER or INCONCLUSIVE satisfies this definition of done (TOK-GOV-06).

## Upstream reuse implications

KEEPs become adoption candidates (T-OCO-9) and, for generic components, extraction candidates (T-TOK-X1).

## Comments

- 2026-12-13, sequence revision 1 (PROPOSED, the ticket 19 review; `sequence-revision-1.md`): Chisle (E2) and context-mode (E3) are promoted. Their admission records (TOK-SEC-05, TOK-SEC-06) are prepared on the CPU during the corrective increment; the runs keep SEL-1 as their control. E3h and E3r are deferred under TOK-GOV-10, if the owner approves it (OD-1). Each arm reports the MET-STA-08 block: logical and uncached input, the cache-hit ratio, prefix stability, prompt-evaluation time, peak context, and compaction count and duration. A cut in logical input alone supports no gate, and MET-OUT-07 rejects a mechanism that damages the cache without a gain in verified output. Evidence: tool output was 75.9 % of context growth, and the cache already reuses 93.5 %.

- 2026-12-13, owner review of sequence revision 1 (`sequence-revision-1.md` §9): OD-1: E3h and E3r are DEFERRED under TOK-GOV-10, not REJECTED. Their controls and traceability stay as written. E2 and E3 keep their place.
- 2026-12-14, practical sprint 1 (practical feasibility only, not qualification; `TO/practical/RESULTS.md`): not exercised. Chisle and context-mode are not installed (TOK-SEC-05 admission and owner approval outstanding). The next sprint addresses this ticket, with JLCP1 (`TO/profiles/JLCP1`) as its practical control.
