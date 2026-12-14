# 55: Run E8r and E8o (reasoning budget, output budget) against CFG-E0

Ticket: T-OCO-14
Type: qualification
Status: needs-triage
Blocked by: 54, 22
Wave: W3 (draft)
Owning repo: roadmap
Spec: spec-opencode.md OCO-54, OCO-55; sequence-revision-1.md §5, §6
Requirements: OCO-54, OCO-55, MET-PRO-12, MET-PRO-14, MET-PRO-19, TOK-GOV-05, TOK-GOV-08, TOK-GOV-11
Experiments: E8r, E8o
Authorisation: not authorised. The routing is approved (owner review, 2026-12-13, OD-2): a successful value feeds E8. Each probe and each screening window needs its own authorisation
Graph: [ticket-graph.md](../ticket-graph.md)

> Draft: refined after E0-S and ticket 49 (the candidate values). Feasibility probes come before any screening, and the threshold freeze before any comparative decision.

## Objective

Measure the individual contribution of a reasoning budget and of an output budget against the unchanged CFG-E0, early, so that E8 tests known values on SEL-5.

## Deliverables

- E8r and E8o stay separate mechanisms, each against the unchanged CFG-E0.
- **Stage 1, compatibility (CPU, stub):** which per-request reasoning controls the pinned runtime (b13070) and the Qwen3.8 template honour, and whether a lower `limit.output` reaches the request as sent.
- **Stage 2, feasibility probes (MET-PRO-19), before any 36-run design:** one bounded run per candidate value on a targeted task, with the E0-S runs of that task as the reference. H01 for the reasoning budget. The compaction policy is probed on H08 by ticket 57, and deterministic structured operations are qualified on N02 by ticket 35 (DET-H-31). A probe ends `viable` or `not viable`. It is not a KEEP decision.
- **Stage 3, matched comparative screening,** only for mechanisms found viable and only after the threshold freeze (MET-STA-07): arm profiles `TO/profiles/E8r-*/` and `TO/profiles/E8o-*/`, each a child of E0 that adds one request setting; the experiment definitions with budgets and stopping rules; JQS-S, 3 repetitions per arm, with one interleaved CFG-E0 control arm; a GATE with an outcome for each experiment.
- For a KEEP or CONDITIONAL: the value recorded as E8's candidate (ticket 39). It does not change SEL-1 or SEL-2. Qualification on JQS-Q is a separate, separately authorised step.

## Dependencies and blocking conditions

- 54 T-OCO-13 Run E0-S (screening baseline) on JQS-S (`54-run-e0-s.md`)
- 22 T-MET-7 Threshold calibration and freeze before treatments (`22-threshold-calibration-and-freeze.md`)
- Blocking condition: A passing PF in the same boot.; GPU-exclusive window (INF-38).
- Blocking condition: the thresholds are frozen (MET-STA-07).
- Blocking condition: implementation authorisation from the owner (not given as of 2026-12-13).

## Allowed mutation scope

- `TO/profiles/E8r-*/`, `TO/profiles/E8o-*/`, `TO/experiments/E8r*`, `TO/experiments/E8o*`, `TO/runs/**`
- Commits on a roadmap feature branch (never `main`, never pushed). No `graphify-out/` in any commit.

## Non-goals

- Changing CFG-E0 or the production serving profile (TOK-GOV-08).
- Admitting a mechanism to SEL-1: E8 (OCO-50) remains the admission experiment.
- Concluding that reasoning is wasteful: G-H1 decides whether a budget costs acceptance.

## Acceptance tests

- Each probe record is marked as a feasibility run and carries no outcome of MET-OUT-01…05.
- Each screening GATE cites the frozen threshold hash and a same-boot PF.
- Every arm's manifest names CFG-E0 as its control (TOK-GOV-02).
- The profile hash of E0 is the same before and after.

## Benchmark requirements

Probes: one run per candidate value on H01, each at most the task's timeout (4,050 s), in a window of at most 2 h. Screening, only if both mechanisms are viable: at most 36 runs, 3 arms × JQS-S × 3 repetitions; worst case 105,300 s (29.25 h) of agent execution time; M04 cap 108,000 s (30 h); windows of at most 8 h, all-inclusive. One viable mechanism: at most 24 runs, 19.5 h. Stopping rules SR-1 to SR-3 and SR-5 to SR-7.

## Resource constraints

GPU-exclusive window: the roadmap runner holds the AI GPU lock (INF-38) for every measured run. No other browser, GPU or CPU-heavy job runs (MET-PRO-06). RAM within the AI policy: RSS + every `--cache-ram` cap ≤ 96 GiB and ≥ 25 GiB free (TOK-NFR-03). Timeout 1.5× the task envelope, with process-group cancellation (TOK-SEC-07). The llama service is checked healthy before and after.

## Evidence destination

Raw: `TO/runs/<run-id>/raw/` (gitignored). Committed: per run `manifest.json` and `run.json`; per experiment `GATE.md` and `results.json` (TOK-EVD-02), each citing the threshold hash (MET-STA-07). Archive class `screening/` (TOK-EVD-07).

## Rollback

Experiment arms are isolated profile directories (`TO/profiles/<arm>/`); deleting them restores the control (OCO-NFR-01).

## Definition of done

- A GATE file with an outcome for E8r and for E8o.
- A correctly executed experiment that ends in REJECT, DEFER or INCONCLUSIVE satisfies this definition of done (TOK-GOV-06).

## Upstream reuse implications

A KEEP becomes E8's candidate value, and later an adoption candidate (T-OCO-9).

## Comments

- 2026-12-13, owner review of sequence revision 1 (`sequence-revision-1.md` §9): OD-2 and the review's §9: E8r and E8o stay separate mechanisms against CFG-E0. Bounded compatibility and feasibility probes come before the 36-run screening design; screening follows only for viable mechanisms, after the threshold freeze. A successful value feeds E8.

- 2026-12-13, ticket 49's findings (`dry-run-diagnostics.md` §7):
  - **E8r candidates:** 4,096 and 2,048 reasoning tokens per request. Neither would have touched a request of N07, the one run that made a correct change. 1,024 is not a first value.
  - **E8o candidates:** 8,192 and 4,096 output tokens per chat request. Output other than reasoning never exceeded 726 tokens in a request.
  - **E8o cannot be lowered alone.** On OpenCode 2.4.5 the summary request takes the model entry's `limit.output`, and a summary that ends at its limit fails the session (probes real131k, summary-length). Five of the dry run's seven summaries exceed 8,192 and all exceed 4,096.
  - **Arm definition this ticket must settle before stage 2:** the chat entry gets the lower limit and summaries go to a second entry of the same model that keeps 16,384 (`agents.compaction.model`, probe agent-model-same), declared as a second config key of the arm; or E8o waits for ticket 57. This is the owner's choice.
  - Stage 1 still has to show which reasoning control the pinned runtime and the template honour. The candidate values are budget sizes and assume a control that takes one.

- 2026-12-14, practical sprint 1 (practical feasibility only, not qualification; `TO/practical/RESULTS.md`): E8r's mechanism tried once at a server reasoning budget of 4,096 (N02, N07): **untriggered** (the longest reasoning step was about 2.7K tokens); N07 accepted 3 of 3, N02 timed out. Classified as untriggered at the tested setting, not a rejection. E8o (output budget) not tried. The 1,024 value is deferred.
