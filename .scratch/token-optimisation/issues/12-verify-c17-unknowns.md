# 12: Verify the C-17 measurement unknowns (qualification)

Ticket: T-MET-6
Type: qualification
Status: ready-for-agent
Blocked by: 08, 10
Wave: W2 (complete)
Owning repo: roadmap
Spec: spec-methodology.md MET-ACC-04, MET-PRO-07; Phase 0 C-17
Requirements: MET-ACC-04, MET-PRO-07
Authorisation: implementation not authorised (2026-12-12)
Graph: [ticket-graph.md](../ticket-graph.md)

## Objective

Answer MET-Q1: can OpenCode 2.4.5 pin sampling per provider, and can its DB separate reasoning tokens? Give every UNVERIFIED metric a source or an `unavailable_reason`.

## Deliverables

- One isolated OpenCode session on the ticket-06 toy task with a test profile, inspected for the sampling values actually sent (server log) and reasoning-token fields.
- A table in the ticket comments: metric → source or reason.
- Collector updates if a source is found.

## Dependencies and blocking conditions

- 08 T-MET-2 Collectors: OpenCode DB and export, ledger, resource sampler (`08-collectors.md`)
- 10 T-TOK-PF Security and isolation preflight PF: implementation and first record (`10-security-preflight.md`)
- Blocking condition: implementation authorisation from the owner (not given as of 2026-12-12).

## Allowed mutation scope

- `agentkit/src/collect/**` (source additions only)
- `TO/profiles/c17-test/` (throwaway)
- Commits on a roadmap feature branch (never `main`, never pushed). No `graphify-out/` in any commit.

## Non-goals

- Changing the production llama profile or global OpenCode config.

## Acceptance tests

- The recorded sampling values match the profile's pinned values, or the gap is documented.
- Every M-metric has a source or reason.

## Benchmark requirements

One isolated session, not a measurement. It runs under PF and the runner like any run.

## Resource constraints

GPU-exclusive window: the roadmap runner holds the AI GPU lock (INF-38) for every measured run. No other browser, GPU or CPU-heavy job runs (MET-PRO-06). RAM within the AI policy: RSS + every `--cache-ram` cap ≤ 96 GiB and ≥ 25 GiB free (TOK-NFR-03). Timeout 1.5× the task envelope, with process-group cancellation (TOK-SEC-07). The llama service is checked healthy before and after.

## Evidence destination

Raw: `TO/runs/<run-id>/raw/` (gitignored). Committed: per run `manifest.json` and `run.json`; per experiment `TO/experiments/c17/GATE.md` and `results.json` (TOK-EVD-02), each citing the threshold hash (MET-STA-07). Archive class `screening/` under `~/evidence-archive/token-optimisation/` (TOK-EVD-07).

## Rollback

Delete `TO/profiles/c17-test/`; revert collector changes.

## Definition of done

- MET-ACC-04 holds.
- A correctly executed experiment that ends in REJECT, DEFER or INCONCLUSIVE satisfies this definition of done (TOK-GOV-06).

## Upstream reuse implications

Findings feed the generic collector documentation.
