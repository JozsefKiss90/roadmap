# 51: Run-record corrections: time decomposition, provenance, tool-failure classes

Ticket: T-MET-9
Type: implementation
Status: needs-triage
Blocked by: 50
Wave: W2c (corrective increment)
Owning repo: roadmap
Spec: spec-methodology.md §6.4 (M28, M29), MET-RUN-09; dry-run-diagnostics.md §1, §6
Requirements: MET-RUN-03, MET-RUN-09, MET-PRO-11, MET-NFR-02
Authorisation: implementation not authorised (2026-12-13); awaits the owner's review of `sequence-revision-1.md`
Graph: [ticket-graph.md](../ticket-graph.md)

> Corrective increment: the measurements and pins the dry-run review found missing from `run.json`.

## Objective

Put into the run record what the dry-run review had to rebuild by hand or could not see.

## Deliverables

- **M28, time decomposition:** prompt evaluation, decode, summaries applied and not applied, model-request overhead, tool execution, cancellation and cleanup, and unattributed time, as a partition of M04 with overlaps counted once. Verification by the evaluator is reported beside it, outside M04.
- **Evaluator duration.** `agentkit eval` records its start, its end and the duration of each acceptance command.
- **M29, prefix stability:** cache breaks, their count and the tokens evaluated again; the collapse at an applied compaction reported apart.
- **Provenance (MET-RUN-09).** Each pinned commit carries `dirty` and, when dirty, the sha256 of the diff. The runner refuses a measured run when the dirty paths include the ledger command, the serving profile or agentkit. A dirty path elsewhere is recorded and allowed.
- **M17 by class:** permission rejected, execution error, malformed call, timeout.
- **M15 and M18 from the transcript:** verification commands are recognised by patterns in the runner config. Each is `null` with its reason when the agent ran no verification command.
- **M22, operator time:** a timer command in the runner (the MET-Q3 default) writes `raw/operator.jsonl`. M22 is the sum.
- **M07:** the record states the generated tokens that have no reasoning attribution (summaries).
- Decode and prefill rates per depth bucket in the capture. M27 stays unavailable until E0 gives the reference rates.
- Add-only schema fields, fixtures and README updates.

## Dependencies and blocking conditions

- 50 T-MET-8 Request lifecycle, reconciliation classes and sampling per request (`50-request-lifecycle-and-reconciliation.md`)
- Blocking condition: implementation authorisation from the owner (not given as of 2026-12-13).

## Allowed mutation scope

- `agentkit/src/run/**`, `agentkit/src/collect/**`, `agentkit/src/eval/**`, `agentkit/schema/**`, `agentkit/test/**`
- No file under `TO/profiles/E0/`.
- Commits on a roadmap feature branch (never `main`, never pushed). No `graphify-out/` in any commit.

## Non-goals

- Editing the committed dry-run records.
- Estimating a metric that cannot be observed: M03, M11, M14 and M27 stay unavailable, with their reasons.

## Acceptance tests

- The rebuilt dry-run records give an M28 that agrees with `dry-run-diagnostics.md` §1 to within one second per row.
- Their M17 shows 19 permission rejections and no other failure.
- Their inference commit is marked dirty, as `capture.json` recorded.
- A measured run with a dirty ledger command is refused, and one with an unrelated dirty path starts and records it.
- Every record validates, and a rebuild from raw is byte-identical (MET-NFR-02).
- `npm run agentkit:test` passes.

## Benchmark requirements

None.

## Resource constraints

CPU only. The llama services are neither used nor restarted and the GPU is not touched. No network beyond loopback. RAM within the AI admission policy (≥ 25 GiB free). No package installs: a new dependency needs TOK-SEC-05 admission and owner approval first.

## Evidence destination

Code and tests in `agentkit/`. Rebuilt records are compared in a scratch directory, not committed.

## Rollback

`git revert` the ticket's commits. The change is additive, so nothing outside the allowed scope needs restoring.

## Definition of done

- M15, M17 (by class), M18, M22, M28 and M29 are in the run record, or are `null` with a justified reason.
- MET-RUN-09 holds.

## Upstream reuse implications

Generic: the metrics and the provenance rule leave with agentkit.
