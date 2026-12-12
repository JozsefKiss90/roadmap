# 08: Collectors: OpenCode DB and export, ledger, resource sampler

Ticket: T-MET-2
Type: implementation
Status: ready-for-agent
Blocked by: 03, 07
Wave: W1 (complete)
Owning repo: roadmap
Spec: spec-methodology.md §6.4 (MET-MTR), §6.5, §7
Requirements: MET-RUN-03, MET-RUN-05, MET-RUN-06, MET-NFR-01, MET-NFR-02, TOK-NFR-04, MET-ACC-03
Authorisation: implementation not authorised (2026-12-12)
Graph: [ticket-graph.md](../ticket-graph.md)

## Objective

Fill every M01–M27 field of the run record after the agent exits, from the stores, without adding model tokens.

## Deliverables

- Collectors in `agentkit/src/collect/`: OpenCode DB / `opencode stats` / export reader; ledger reader (T-TOK-LEDGER); resource sampler (RSS, VRAM, GTT, MemAvailable at 0.5 s, as in AI's `run-kv.sh`); optional CodeBurn adapter.
- Each metric as `{value, unit, source, unavailable_reason?}`; measured tokens kept apart from tool-reported bytes and vendor claims (MET-RUN-06).
- `agentkit collect rebuild <raw-dir>` that rebuilds `run.json` deterministically (MET-NFR-02).

## Dependencies and blocking conditions

- 03 T-MET-1 Schemas: run record, task, experiment, manifest, results (`03-run-task-experiment-schemas.md`)
- 07 T-TOK-LEDGER Consume the AI token-ledger JSON through a configured path (`07-ledger-consumer.md`)
- Blocking condition: implementation authorisation from the owner (not given as of 2026-12-12).

## Allowed mutation scope

- `agentkit/src/collect/**`, `agentkit/test/collect/**`
- Commits on a roadmap feature branch (never `main`, never pushed). No `graphify-out/` in any commit.

## Non-goals

- Any instrumentation inside the model context.
- Answering the C-17 unknowns (T-MET-6).

## Acceptance tests

- Rebuild from a recorded raw fixture gives a byte-identical `run.json`.
- Collectors run only after the agent process has exited.
- Ledger-to-DB reconciliation on a recorded fixture within the 2% tolerance (MET-ACC-03; the real-run half is in T-TOK-DRY).

## Benchmark requirements

None. No model session and no GPU measurement; correctness is shown by the acceptance tests.

## Resource constraints

CPU only. The llama services are neither used nor restarted and the GPU is not touched. No network beyond loopback. RAM within the AI admission policy (≥ 25 GiB free). No package installs: a new dependency needs TOK-SEC-05 admission and owner approval first.

## Evidence destination

Recorded fixtures under `agentkit/test/fixtures/` (synthetic, no session text).

## Rollback

`git revert` the ticket's commits. The change is additive, so nothing outside the allowed scope needs restoring.

## Definition of done

- Tests pass.
- Every M-metric has a source or an `unavailable_reason`.

## Upstream reuse implications

Generic agentkit component in incubation (TOK-UPS-01). It moves upstream only after generic qualification, cross-project qualification (X1) and all nine ADR 0006 extraction-gate conditions (TOK-UPS-04).
