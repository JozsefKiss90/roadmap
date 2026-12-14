# 23: Run E1a–E1d and E1 (repo-config levers) → SEL-1

Ticket: T-OCO-4
Type: qualification
Status: needs-triage
Blocked by: 22
Wave: W3 (draft)
Owning repo: roadmap
Spec: spec-opencode.md OCO-11…15; spec.md TOK-GOV-01, 02
Requirements: OCO-11…15, TOK-GOV-01, MET-STA-08
Experiments: E1a, E1b, E1c, E1d, E1
Authorisation: implementation not authorised (2026-12-12)
Graph: [ticket-graph.md](../ticket-graph.md)

> Draft: refined after E0 and the threshold freeze.

## Objective

Test the four existing repo-configuration levers individually against CFG-E0, then their combination, and freeze SEL-1.

## Deliverables

- Experiment definitions committed before the first run (MET-PRO-03, TOK-GOV-01).
- Profiles E1a–E1d and E1 under `TO/profiles/`.
- Screening on JQS-S, qualification on JQS-Q for KEEP/CONDITIONAL.
- GATE per experiment; SEL-1 manifest.

## Dependencies and blocking conditions

- 22 T-MET-7 Threshold calibration and freeze before treatments (`22-threshold-calibration-and-freeze.md`)
- Blocking condition: A passing PF in the same boot.
- Blocking condition: GPU-exclusive window (INF-38).
- Blocking condition: implementation authorisation from the owner (not given as of 2026-12-12).

## Allowed mutation scope

- `TO/profiles/E1*/`, `TO/experiments/E1*/`, `TO/runs/**`
- Commits on a roadmap feature branch (never `main`, never pushed). No `graphify-out/` in any commit.

## Non-goals

- Changing the repo's own `.opencode/` (adoption is T-OCO-9).

## Acceptance tests

- Each GATE cites the threshold hash and a same-boot PF.
- E1 is at least as good as the best single KEEP or is rejected (OCO-15).

## Benchmark requirements

JQS-S ≥ 3 runs per arm, then JQS-Q ≥ 5 runs per arm for KEEP/CONDITIONAL candidates.

## Resource constraints

GPU-exclusive window: the roadmap runner holds the AI GPU lock (INF-38) for every measured run. No other browser, GPU or CPU-heavy job runs (MET-PRO-06). RAM within the AI policy: RSS + every `--cache-ram` cap ≤ 96 GiB and ≥ 25 GiB free (TOK-NFR-03). Timeout 1.5× the task envelope, with process-group cancellation (TOK-SEC-07). The llama service is checked healthy before and after.

## Evidence destination

Raw: `TO/runs/<run-id>/raw/` (gitignored). Committed: per run `manifest.json` and `run.json`; per experiment `TO/experiments/E1x/GATE.md` and `results.json` (TOK-EVD-02), each citing the threshold hash (MET-STA-07). Archive class `screening/` under `~/evidence-archive/token-optimisation/` (TOK-EVD-07). KEEP evidence moves to `qualification/`.

## Rollback

Experiment arms are isolated profile directories (`TO/profiles/E1*`); deleting them restores the control (OCO-NFR-01). Nothing is adopted into the repo config by this ticket; adoption is T-OCO-9.

## Definition of done

- Four GATEs plus E1's; SEL-1 frozen.
- A correctly executed experiment that ends in REJECT, DEFER or INCONCLUSIVE satisfies this definition of done (TOK-GOV-06).

## Upstream reuse implications

KEEPs become adoption candidates (T-OCO-9).

## Comments

- 2026-12-13, sequence revision 1 (PROPOSED, the ticket 19 review; `sequence-revision-1.md`): E8r and E8o (ticket 55) run in the same step, against the same CFG-E0. E1a, E1b and E1c change the prompt or the context, so each reports the MET-STA-08 block, and MET-OUT-07 applies. E1a's compaction settings matter more than expected: summaries took 24.8 % of the dry run's time (`dry-run-diagnostics.md` §2).
- 2026-12-14, practical sprint 1 (practical feasibility only, not qualification; `TO/practical/RESULTS.md`): E1b's mechanism (tool-output cap) tried once as CFG-P1, `tool_output` 250 lines / 12 KB, on N02: the cap was **untriggered** (0 of 82 tool outputs reached it; OpenCode applies it to shell output, not to `read`). Classified as untriggered at the tested setting, not a rejection of the mechanism. E1a–E1d and SEL-1 are not run; the status is unchanged.
