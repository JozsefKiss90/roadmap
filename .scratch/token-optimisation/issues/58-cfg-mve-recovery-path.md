# 58: Capability-floor recovery: the CFG-MVE feasibility workstream

Ticket: T-OCO-16
Type: analysis
Status: needs-triage
Blocked by: 54
Wave: W3 (draft, conditional)
Owning repo: roadmap
Spec: spec-opencode.md OCO-57; sequence-revision-1.md §10
Requirements: OCO-57, MET-PRO-19, TOK-GOV-02, TOK-GOV-11, JQS-ACC-02
Experiments: CFG-MVE (feasibility, not a treatment experiment)
Authorisation: not authorised. It is prepared only if E0-S establishes a severe productivity floor (SR-4), and runs only on the owner's authorisation
Graph: [ticket-graph.md](../ticket-graph.md)

> Draft and conditional: if E0-S does not find a severe floor, this ticket closes unused.

## Objective

If CFG-E0 cannot produce accepted work on the screening suite, find a minimum viable execution configuration before any broader qualification is paid for.

## Deliverables

- A written plan, before any run: the candidate mechanisms, one identified per step, each mapped to its defining experiment (E8r, E8o, E8b, E8's loop controls, E1b, E2, E3, Profile F) or to a versioned fixture correction from ticket 49.
- The mechanisms it must consider, each separately: excessive reasoning; excessive output; background compaction; unbounded exploration; dynamic context accumulation; contradictory agent instructions; deterministic context preparation.
- A bounded budget and stopping rules for the workstream as a whole (MET-PRO-14), fixed before the first run.
- Feasibility runs on JQS-S, each recorded as a feasibility run, never pooled with formal treatment runs.
- A CFG-MVE manifest that lists exactly the mechanisms it contains, each with its feasibility evidence.
- A recommendation to the owner: which mechanisms go to formal qualification against a matched control, in which order.

## Dependencies and blocking conditions

- 54 T-OCO-13 Run E0-S (`54-run-e0-s.md`): the trigger is its severe-floor verdict.
- Blocking condition: E0-S ended with a severe floor under SR-4, or the owner asks for the workstream.
- Blocking condition: authorisation from the owner.

## Allowed mutation scope

- `TO/profiles/MVE-*/`, `TO/experiments/CFG-MVE*`, `TO/runs/**`
- `.scratch/token-optimisation/cfg-mve-plan.md`
- Commits on a roadmap feature branch (never `main`, never pushed). No `graphify-out/` in any commit.

## Non-goals

- Replacing CFG-E0, silently or otherwise: CFG-E0 and its results are kept, and E11 still compares against it.
- Adopting anything: feasibility is not qualification (TOK-GOV-11).
- A statistically qualified claim of improvement.
- Weakening a security boundary.

## Acceptance tests

- Every feasibility run names the single mechanism it adds and its parent configuration.
- No GATE of this workstream carries an outcome of MET-OUT-01…05.
- E0's profile hash is the same before and after.
- The recommendation names a matched control for each mechanism it sends to qualification.

## Benchmark requirements

Set in the plan, before the first run, and approved by the owner. A starting point for the plan: at most 12 runs on JQS-S, windows of at most 4 h, all-inclusive.

## Resource constraints

GPU-exclusive window: the roadmap runner holds the AI GPU lock (INF-38) for every measured run. No other browser, GPU or CPU-heavy job runs (MET-PRO-06). RAM within the AI policy: RSS + every `--cache-ram` cap ≤ 96 GiB and ≥ 25 GiB free (TOK-NFR-03). Timeout 1.5× the task envelope, with process-group cancellation (TOK-SEC-07). The llama service is checked healthy before and after.

## Evidence destination

The plan in `.scratch/token-optimisation/`; run records under `TO/runs/`; a feasibility report under `TO/experiments/CFG-MVE/`.

## Rollback

The candidate configurations are isolated profile directories; deleting them leaves CFG-E0 as it was.

## Definition of done

- A CFG-MVE manifest with feasibility evidence, or a recorded finding that no bounded combination reaches viability.
- The owner has the recommendation for formal qualification.

## Upstream reuse implications

None. Each mechanism's own qualification ticket carries its reuse implications.

- 2026-12-14, practical sprint 1 (practical feasibility only, not qualification; `TO/practical/RESULTS.md`): not exercised; E0-S has not run, so its condition (SR-4) has not arisen.
