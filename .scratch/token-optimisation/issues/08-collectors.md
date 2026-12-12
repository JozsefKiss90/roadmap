# 08: Collectors: OpenCode DB and export, ledger, resource sampler

Ticket: T-MET-2
Type: implementation
Status: done
Blocked by: 03, 07
Wave: W1 (complete)
Owning repo: roadmap
Spec: spec-methodology.md §6.4 (MET-MTR), §6.5, §7
Requirements: MET-RUN-03, MET-RUN-05, MET-RUN-06, MET-NFR-01, MET-NFR-02, TOK-NFR-04, MET-ACC-03
Authorisation: authorised by the owner (`/implement` of tickets 08–10, 2026-12-12)
Result: `agentkit collect capture|rebuild`, the resource sampler (started by the runner) and the OpenCode database reader implemented; 19 collect tests pass on a synthetic fixture run, including a byte-identical rebuild and a reconciliation within 2 %. Every M01–M27 field has a source or an `unavailable_reason`.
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

## Comments

### Implementation notes (2026-12-12)

- OpenCode 2.4.5 has no `export` subcommand, and `opencode stats --json` reads the global store, so the OpenCode collector reads the run home's own database (`node:sqlite`, built into Node: no new dependency) after copying it into `raw/opencode.db`. The optional CodeBurn adapter is not built.
- `capture` refuses while the runner record says `in_progress` or the agent's process group is alive (acceptance: collectors run only after the agent has exited). `rebuild` reads only `raw/`, so it is deterministic.
- M07 and M13 are computed as described in `agentkit/src/collect/README.md` but stay unverified until T-MET-6 answers C-17; M11 is null, because the database does not attribute generated tokens to tool calls (also C-17). M15, M18, M22 and M23 have no source yet and are null with a reason; M27 needs configured rates.
- `raw_manifest_sha256` is the sha256 of the raw folder's file list (`{path, size, sha256}` per file, as `listFiles` gives it), not of `manifest.json`, which also lists the other evidence folders and is written after the record's inputs.
- The ledger's command is recorded by basename only, so no home path reaches a committed `run.json`.
- The reconciliation test here is on the recorded fixture (2 % tolerance, MET-ACC-03); the real-run half stays with T-TOK-DRY.
- Outside the listed scope: `agentkit/src/run/runner.ts` (starts and stops the sampler, which needs the agent's process group), `agentkit/src/cli.ts` (`collect`), `agentkit/test/run/runner.test.ts` (samples assertion), the schemas (run record version 2 adds `reconciliation`; runner config version 2 adds `sampler`; new `collect-config.schema.json`; version 1 files kept in `schema/history/`, add-only check passes), and the READMEs.

### Review of 7cff4d1..c705e31 (2026-12-12)

Fixed: a failing serving or sampling-log command no longer aborts capture; its pin stays null, the reason goes into `capture.json` `failures`, and rebuild refuses the record naming it, so the other captured data is kept. The rates are sorted once for M27; the CLI prints `RECONCILE_TOLERANCE` instead of a literal; the schema-error formatter is shared (`formatSchemaErrors`). The M11 and `raw_manifest_sha256` notes above were corrected.

Deferred, by decision: `capture.json` and the profile's `preflight.json` are checked in code, not by schema files; `record.ts` keeps rebuild and capture in one file.
