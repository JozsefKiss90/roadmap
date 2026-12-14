# 57: Run E8b (compaction policy) feasibility probes against CFG-E0

Ticket: T-OCO-15
Type: qualification
Status: needs-triage
Blocked by: 49, 54
Wave: W3 (draft)
Owning repo: roadmap
Spec: spec-opencode.md OCO-56; sequence-revision-1.md §11
Requirements: OCO-56, MET-PRO-14, MET-PRO-19, MET-STA-08, MET-OUT-07, TOK-GOV-05, TOK-GOV-08, TOK-GOV-11
Experiments: E8b.1, E8b.2, E8b.3, E8b.4 (E8b.5 is E8c's feasibility probe)
Authorisation: not authorised. The preparation of the subgroup is approved (owner review, 2026-12-13, OD-3). Each probe needs its own authorisation and an exclusive GPU window
Graph: [ticket-graph.md](../ticket-graph.md)

> Draft: its arms are fixed by ticket 49's verification of OpenCode 2.4.5. An arm that 2.4.5 does not support is DEFER, not a workaround.

## Objective

Find out, cheaply, which compaction policies are operationally viable on the pinned configuration, starting with background compaction disabled, so that E8 tests known values.

## Deliverables

- **Arms from ticket 49's verdicts.** Only mechanisms verified as supported by OpenCode 2.4.5 get an arm profile, `TO/profiles/E8b-<n>/`, each a child of E0 that adds one compaction setting. CFG-E0 is untouched.
- **E8b.1 first:** one feasibility run on H08 (the task that compacted twice in the dry run), with the E0-S runs of H08 as the reference. `viable` or `not viable` (MET-PRO-19).
- A further arm (E8b.2, E8b.3, E8b.4, or E8b.5 for E8c's mechanism) is added only where the evidence of the previous probe justifies it, and is written into this ticket before it runs.
- For every probe, reported apart: summaries requested, completed, applied and never applied; staleness at application; context retained and discarded; repeated exploration after a compaction; queueing and retries; and the MET-STA-08 cache and context block.
- For a viable mechanism: a proposal for matched comparative screening on JQS-S after the threshold freeze, and the value recorded as E8's candidate (ticket 39). It does not change SEL-1 or SEL-2.

## Dependencies and blocking conditions

- 49 T-TOK-DIAG Dry-run diagnostic investigation (`49-dry-run-diagnostics.md`): the verified behaviour and the supported settings of 2.4.5.
- 54 T-OCO-13 Run E0-S (`54-run-e0-s.md`): the reference runs.
- Blocking condition: a passing PF in the same boot; a GPU-exclusive window (INF-38).
- Blocking condition: authorisation from the owner for each probe.

## Allowed mutation scope

- `TO/profiles/E8b-*/`, `TO/experiments/E8b*`, `TO/runs/**`
- Commits on a roadmap feature branch (never `main`, never pushed). No `graphify-out/` in any commit.

## Non-goals

- Changing CFG-E0, the production serving profile or the global OpenCode configuration (TOK-GOV-08).
- A KEEP decision from a probe.
- The compaction trigger threshold and the kept tail: they stay with E1a (OCO-11).
- Qualifying E8c: its experiment stays as OCO-53 defines it.

## Acceptance tests

- Each probe record is marked as a feasibility run and carries no outcome of MET-OUT-01…05.
- Each arm's manifest names CFG-E0 as its parent, and E0's profile hash is the same before and after.
- Every arm cites the ticket 49 probe that verified its setting on 2.4.5.

## Benchmark requirements

Per probe: one run of H08, at most 4,050 s of agent execution time, in a window of at most 2 h, all-inclusive. At most five probes in total without a new authorisation. Stopping rules SR-1 to SR-3, SR-6 and SR-7.

## Resource constraints

GPU-exclusive window: the roadmap runner holds the AI GPU lock (INF-38) for every measured run. No other browser, GPU or CPU-heavy job runs (MET-PRO-06). RAM within the AI policy: RSS + every `--cache-ram` cap ≤ 96 GiB and ≥ 25 GiB free (TOK-NFR-03). Timeout 1.5× the task envelope, with process-group cancellation (TOK-SEC-07). The llama service is checked healthy before and after.

## Evidence destination

Raw: `TO/runs/<run-id>/raw/` (gitignored). Committed: per run `manifest.json` and `run.json`; a probe report under `TO/experiments/E8b/`.

## Rollback

Experiment arms are isolated profile directories (`TO/profiles/<arm>/`); deleting them restores the control (OCO-NFR-01).

## Definition of done

- Each probed mechanism has a recorded `viable` or `not viable`, or DEFER with the reason 2.4.5 does not support it.
- A correctly executed probe that ends `not viable` satisfies this definition of done (TOK-GOV-06).

## Upstream reuse implications

A viable policy becomes E8's candidate value, and later an adoption candidate (T-OCO-9).

## Comments

- 2026-12-13, ticket 49's verdicts on OpenCode 2.4.5 (`dry-run-diagnostics.md` §2, probes in `diagnostics/compaction-probes/`):
  - **E8b.1: supported by configuration**, `compaction.background: false` (probes bg-off, real131k-bg-off). It is the first probe.
  - **E8b.2 is the same setting as E8b.1 on 2.4.5.** With background off the only summary is synchronous, at the threshold. It gets no arm of its own. Its parameters are `compaction.buffer` and `compaction.keep.tokens`, which stay with E1a.
  - **E8b.3: work-around only** (a second model entry through `agents.compaction.model`). Under this ticket's rule it is DEFER unless the owner accepts the work-around as an arm.
  - **E8b.4: work-around only and not reliable** (an instruction file read again at a compaction; no hook in 2.4.5). DEFER.
  - **E8b.5: supported by configuration** (`agents.compaction.model`, probe agent-model). Conditional, as decided.
  - **To check in the E8b.1 probe:** what a synchronous summary keeps. With the default `keep.tokens` the stub probes kept no recent context at all, and after any compaction the original user prompt is no longer a message.
  - **Read the config back** with `opencode debug config --standalone` in the arm's preflight: 2.4.5 drops an unknown or mistyped compaction key without a message.
  - Not verified, and for this ticket's first real run to observe: whether llama.cpp sends headers before a request has its slot, and what it does with a request whose client has gone.

- 2026-12-14, practical sprint 1 (practical feasibility only, not qualification; `TO/practical/RESULTS.md`): background compaction off (`compaction.background: false`) tried as CFG-P2 on N02 and kept in JLCP1: 0 summaries in all four P2 and JLCP1 runs, against 1–2 per N02 run under P0 and P1 (523 s of summaries in the budget run). **Retained provisionally in JLCP1.** Rollback: remove the `compaction` key from `TO/profiles/JLCP1/home/.config/opencode/opencode.json`. The E8b.1–E8b.4 probes are not run; the status is unchanged.
