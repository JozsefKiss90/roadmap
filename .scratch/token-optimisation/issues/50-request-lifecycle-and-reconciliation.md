# 50: Request lifecycle, reconciliation classes and sampling per request

Ticket: T-MET-8
Type: implementation
Status: ready-for-human
Blocked by: 19
Wave: W2c (corrective increment)
Owning repo: roadmap
Spec: spec-methodology.md MET-RUN-07, MET-RUN-08, MET-PRO-13; dry-run-diagnostics.md §2, §6
Requirements: MET-RUN-07, MET-RUN-08, MET-RUN-10, MET-PRO-13, MET-ACC-03, MET-NFR-01, MET-NFR-02
Authorisation: authorised by the owner's review of 2026-12-13, CPU only (`sequence-revision-1.md` §9). No model run, no GPU use
Graph: [ticket-graph.md](../ticket-graph.md)

> Corrective increment: the dry run flagged three requests it could not attribute. This ticket makes every request's fate observable and classifies the consumption that has no agent message.

## Objective

Record the lifecycle of every model request, classify server consumption that has no agent message, and apply the 2% tolerance to the unexplained residual only.

## Deliverables

- **Relay request log.** The run's loopback relay (`agentkit/src/run/isolate-relay.ts`) writes one line per model request to `raw/requests.jsonl`: start; first response byte; end; how it ended (complete, client closed, upstream error); HTTP status; byte counts; the sampling and limit fields the request body declares; a request sequence number; the message and tool counts; and a sha256 of the system prompt. It stores no prompt and no completion text.
- **Lifecycle (MET-RUN-07).** The collector matches each ledger row to a relay line and to an OpenCode message, and sets the stages: started, completed on the server, delivered, persisted, cancelled. A stage it cannot observe is `null` with its reason.
- **Classes (MET-RUN-08):** agent message; compaction summary applied; compaction summary not applied; cancelled in flight; unexplained. Each stage and each class is marked `observed` or `inferred`, and the totals keep the two apart.
- **Matching.** Requests are matched across the relay log, the ledger and the OpenCode database by request sequence, timestamps and token counts. The system-prompt hash supports a match and is never the only evidence for a class. Where a run has no relay log, the class is inferred from the request's shape (no tools, its position against the database's compaction markers, its token counts) and is marked `inferred`.
- **Reconciliation and completeness (MET-RUN-10),** four measures reported apart: reconciliation accuracy (the unexplained residual; the run is flagged only when it exceeds 2%, and the tolerance is not changed); request coverage (started requests that have a ledger row); token-accounting completeness (started requests whose tokens are known); time-accounting completeness (the share of M04 attributed, completed by ticket 51's M28). A cancelled request whose tokens cannot be observed stays incomplete. A zero residual is never reported as complete accounting.
- **M13** reports summaries written and summaries applied apart, with tokens and seconds for each.
- **Sampling (MET-PRO-13),** three headings kept apart: the values each request declares (each distinct set with its request count, from the relay log); the effective values the runtime reports (`/slots`, the last request only, recorded with that limit); and the defaults a request inherits when it declares nothing (the serving profile's values, from the capture).
- **Cancelled in flight.** Recorded with its duration, and with `null` tokens and a reason when the ledger has no row. A note for the owner says whether the ledger could report such requests; that would be a change in the AI repository and is not part of this ticket.
- Add-only schema fields, synthetic fixtures (an applied summary, a summary not applied, a cancelled request, a request with no relay line) and README updates.

## Dependencies and blocking conditions

- 19 T-TOK-DRY Screening-suite dry run with a passing PF (W2 exit gate) (`19-screening-dry-run.md`)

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
- The four dry-run records, rebuilt from copies of their raw evidence, classify the three unattributed requests as summaries not applied (inferred) and leave an unexplained residual within 2%. Their request coverage and completeness measures are reported, and the three timed-out runs do not claim complete accounting.
- A fixture whose summary has an unfamiliar system-prompt hash is still classified from its sequence and shape, and a fixture where only the hash matches is not.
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

## Comments

- 2026-12-13, owner review of sequence revision 1 (`sequence-revision-1.md` §9): authorised, CPU only. Amended as the review's §3 asks: observed and inferred classes kept apart; matching by sequence, timestamps and token counts, never by the system-prompt hash alone; four measures apart (accuracy, request coverage, token completeness, time completeness); cancelled requests stay incomplete; declared, effective and inherited sampling values kept apart. The 2% tolerance is retained.

- 2026-12-13, implemented (`ff52a28`). Awaits the corrective increment's review gate.
  - **Request log.** `agentkit/src/run/request-log.ts`: a passive tap that writes one line per request to `raw/requests.jsonl` (times, sizes, hashes, declared sampling, marker names, how the exchange ended). No text is kept. It sits in the runner's host-side forwarder, not in `isolate-relay.ts` as this ticket's text says: the forwarder is where every request passes, and it is inside the allowed scope.
  - **Classes.** `agentkit/src/collect/requests.ts`: `agent_message`, `summary_applied`, `summary_not_applied`, `cancelled_in_flight`, `unexplained`, each stage with an observed or inferred basis. Matching uses request order, times, token counts and shape. A system-prompt hash alone classifies nothing (test: "a hash that matches is not enough").
  - **Four measures, kept apart:** reconciliation accuracy, request coverage, token-accounting completeness and time-accounting completeness. A cancelled request keeps the accounting incomplete even with a zero residual. The 2 % tolerance applies to the unexplained residual only.
  - **Sampling.** Declared per request from the log, and apart from the effective runtime values and the inherited defaults (`collect-config` version 2).
  - **The four dry-run records, rebuilt from copies:** each rebuilds byte-identical twice. Classes: H01 36 answers, 1 summary applied, 1 not applied, 1 cancelled; H08 64, 2, 1, 1; N02 34, 1, 1, 1; N07 30 answers. The summaries not applied and the cancellations are inferred, because the dry runs have no request log. Request coverage 0.974, 0.985, 0.973 and 1. Accounting is marked not complete in all four.
  - **Acceptance test not met as written:** "M10 is identical with the relay log on and off". What is tested is that the endpoint receives the same bytes with the log on. No run compares M10 itself.
  - The collector reads the marker name `summary`. The marker's text comes from the consumer's runner config, which is ticket 54's preparation.
  - Tests: 194 of 194 at the commit, boundary lint clean.
