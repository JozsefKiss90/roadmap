# 51: Run-record corrections: time decomposition, provenance, tool-failure classes

Ticket: T-MET-9
Type: implementation
Status: ready-for-human
Blocked by: 50
Wave: W2c (corrective increment)
Owning repo: roadmap
Spec: spec-methodology.md §6.4 (M28, M29), MET-RUN-09; dry-run-diagnostics.md §1, §6
Requirements: MET-RUN-03, MET-RUN-09, MET-RUN-11, MET-RUN-12, MET-PRO-18, MET-PRO-11, MET-NFR-02
Authorisation: authorised by the owner's review of 2026-12-13, CPU only (`sequence-revision-1.md` §9). No model run, no GPU use
Graph: [ticket-graph.md](../ticket-graph.md)

> Corrective increment: the measurements and pins the dry-run review found missing from `run.json`.

## Objective

Put into the run record what the dry-run review had to rebuild by hand or could not see.

## Deliverables

- **M28, time decomposition:** prompt evaluation, decode, summaries applied and not applied, model-request overhead, tool execution, cancellation and cleanup, and unattributed time, as a partition of M04 with overlaps counted once. Verification by the evaluator is reported beside it, outside M04.
- **Evaluator duration.** `agentkit eval` records its start, its end and the duration of each acceptance command.
- **M29, prefix stability:** cache breaks, their count and the tokens evaluated again; the collapse at an applied compaction reported apart.
- **Provenance (MET-RUN-09).** Each pinned commit carries `dirty`, and when dirty the sha256 of the diff and an inventory of the relevant untracked files (path and sha256). The runner refuses a measured run when the dirty paths include the ledger command, the serving profile or agentkit. A dirty path elsewhere is recorded and allowed.
- **Execution-time configuration (MET-RUN-11).** The runner copies the exact bytes of its configuration into `raw/config/` before the agent starts, with the arm, the collector config and the isolation policy. The record carries the sha256 of each, the hash of the effective resolved configuration (every path resolved), and the hashes of the executable scripts and dependencies the run used: the hooks, the measuring code's tree and the lockfile. Every hash is bound to the run identifier.
- **M17 by class:** permission rejected, execution error, malformed call, timeout.
- **M15 and M18 (MET-RUN-12).** A command-name pattern alone establishes neither. The record counts verification candidates (commands that match the runner config's patterns) as a diagnostic beside the metrics. M15 and M18 stay `null`, with the reason, unless the evidence shows a verification, its result and the edit that followed.
- **M22, operator time:** a timer command in the runner (the MET-Q3 default) writes `raw/operator.jsonl`. M22 is the sum.
- **GPU reservation time (MET-PRO-18):** the lock acquired to the lock released, from the lock's log, recorded beside M04.
- **M07:** the record states the generated tokens that have no reasoning attribution (summaries).
- Decode and prefill rates per depth bucket in the capture. M27 stays unavailable until E0 gives the reference rates.
- Add-only schema fields, fixtures and README updates.

## Dependencies and blocking conditions

- 50 T-MET-8 Request lifecycle, reconciliation classes and sampling per request (`50-request-lifecycle-and-reconciliation.md`)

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
- Their inference commit is marked dirty, as `capture.json` recorded. Their configuration hashes are `null` with the reason: the dry run preserved no configuration bytes.
- A run whose configuration file is edited after it started still records the bytes that ran, and a rebuild detects the difference.
- A fixture with a verification pattern match and no established result reports the candidate count and a `null` M15 and M18.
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
- MET-RUN-09, MET-RUN-11 and MET-RUN-12 hold.

## Upstream reuse implications

Generic: the metrics and the provenance rule leave with agentkit.

## Comments

- 2026-12-13, owner review of sequence revision 1 (`sequence-revision-1.md` §9): authorised, CPU only. Amended as the review's §4 asks: the runner configuration's exact bytes, the effective configuration hashes bound to each run, script and dependency hashes, and the untracked-file inventory (MET-RUN-11); M15 and M18 are not inferred from command-name patterns alone (MET-RUN-12).

- 2026-12-13, implemented with ticket 50 (`ff52a28`). Awaits the corrective increment's review gate.
  - **Run record version 3:** M28 (time decomposition), M29 (prefix stability), M17 by class, request classes, accounting, provenance.
  - **Provenance** (`agentkit/src/run/provenance.ts`): the runner keeps the exact bytes of the configuration that ran under `raw/config/`, the hash of each resolved configuration bound to the run, the hashes of the watched scripts and dependencies, the repository's dirty flag with the hash of its diff, and the list of untracked files in the watched paths. A measured run does not start on an uncommitted watched path. A copy changed after the run is detected at rebuild.
  - **Unavailable stays unavailable.** A command that matches a verification pattern is counted as a candidate. M15 and M18 stay `null` unless the evidence establishes a result. M22 comes from `agentkit operator start|stop`.
  - **Rebuilt dry-run records:** M28 equals `dry-run-diagnostics.md` §1 row for row. M17: 19 permission rejections and no other failure. The inference commit is dirty. Configuration hashes are `null` with the reason that the run preserved no configuration bytes.
  - **Not done here:** the evaluator's own duration. It is recorded by the evaluator, with ticket 53.
