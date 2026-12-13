# 50: Request lifecycle, reconciliation classes and sampling per request

Ticket: T-MET-8
Type: implementation
Status: needs-triage
Blocked by: 19
Wave: W2c (corrective increment)
Owning repo: roadmap
Spec: spec-methodology.md MET-RUN-07, MET-RUN-08, MET-PRO-13; dry-run-diagnostics.md §2, §6
Requirements: MET-RUN-07, MET-RUN-08, MET-PRO-13, MET-ACC-03, MET-NFR-01, MET-NFR-02
Authorisation: implementation not authorised (2026-12-13); awaits the owner's review of `sequence-revision-1.md`
Graph: [ticket-graph.md](../ticket-graph.md)

> Corrective increment: the dry run flagged three requests it could not attribute. This ticket makes every request's fate observable and classifies the consumption that has no agent message.

## Objective

Record the lifecycle of every model request, classify server consumption that has no agent message, and apply the 2% tolerance to the unexplained residual only.

## Deliverables

- **Relay request log.** The run's loopback relay (`agentkit/src/run/isolate-relay.ts`) writes one line per model request to `raw/requests.jsonl`: start; first response byte; end; how it ended (complete, client closed, upstream error); HTTP status; byte counts; the sampling and limit fields of the request body; and a sha256 of the system prompt. It stores no prompt and no completion text.
- **Lifecycle (MET-RUN-07).** The collector matches each ledger row to a relay line and to an OpenCode message, and sets the stages: started, completed on the server, delivered, persisted, cancelled. A stage it cannot observe is `null` with its reason.
- **Classes (MET-RUN-08):** agent message; compaction summary applied; compaction summary not applied; cancelled in flight; unexplained. A summary is recognised by its system-prompt hash. Where a run has no relay log, the class is inferred from the request's shape and marked `inferred`.
- **Reconciliation.** Totals per class. The run is flagged only when the unexplained residual exceeds 2%. The tolerance is not changed.
- **M13** reports summaries written and summaries applied apart, with tokens and seconds for each.
- **Sampling (MET-PRO-13).** Each distinct set of values with its request count, from the relay log. The `/slots` reading stays as a cross-check.
- **Cancelled in flight.** Recorded with its duration, and with `null` tokens and a reason when the ledger has no row. A note for the owner says whether the ledger could report such requests; that would be a change in the AI repository and is not part of this ticket.
- Add-only schema fields, synthetic fixtures (an applied summary, a summary not applied, a cancelled request, a request with no relay line) and README updates.

## Dependencies and blocking conditions

- 19 T-TOK-DRY Screening-suite dry run with a passing PF (W2 exit gate) (`19-screening-dry-run.md`)
- Blocking condition: implementation authorisation from the owner (not given as of 2026-12-13).

## Allowed mutation scope

- `agentkit/src/run/**`, `agentkit/src/collect/**`, `agentkit/schema/**`, `agentkit/test/**`
- No file under `TO/profiles/E0/`: the profile hash, and with it CFG-E0, stays as it is.
- Commits on a roadmap feature branch (never `main`, never pushed). No `graphify-out/` in any commit.

## Non-goals

- Widening the reconciliation tolerance.
- Storing prompt, reasoning or completion text.
- Changing the ledger or anything else in the AI repository.
- Editing the committed dry-run records.

## Acceptance tests

- Unit tests pass on the fixtures for every class.
- The four dry-run records, rebuilt from copies of their raw evidence, classify the three unattributed requests as summaries not applied (inferred) and leave an unexplained residual within 2%.
- The end-to-end test on the toy repository with the fake endpoint covers a cancelled request and a summary that is not applied.
- M10 is identical with the relay log on and off (MET-NFR-01).
- A rebuild from raw is byte-identical (MET-NFR-02).
- `npm run agentkit:test` passes, boundary lint included.

## Benchmark requirements

None. The tests use fixtures and the fake endpoint.

## Resource constraints

CPU only. The llama services are neither used nor restarted and the GPU is not touched. No network beyond loopback. RAM within the AI admission policy (≥ 25 GiB free). No package installs: a new dependency needs TOK-SEC-05 admission and owner approval first.

## Evidence destination

Code and tests in `agentkit/`. The rebuilt dry-run records go to a scratch directory and are compared, not committed.

## Rollback

`git revert` the ticket's commits. The change is additive, so nothing outside the allowed scope needs restoring.

## Definition of done

- MET-RUN-07, MET-RUN-08 and MET-PRO-13 hold on the fixtures and on the rebuilt dry-run records.
- MET-ACC-03 holds with classes.

## Upstream reuse implications

Generic: the lifecycle record and the classes leave with agentkit's collectors.
