# 21: E0 difficulty calibration review

Ticket: T-JQS-5
Type: analysis
Status: needs-triage
Blocked by: 20
Wave: W3 (draft)
Owning repo: roadmap
Spec: spec-jarvis-suite.md JQS-ACC-02
Requirements: JQS-ACC-02
Authorisation: implementation not authorised (2026-12-12)
Graph: [ticket-graph.md](../ticket-graph.md)

> Draft: refined after E0.

## Objective

Check that the suite discriminates: each task's E0 acceptance rate lies strictly between 0% and 100%, or is documented as a floor/ceiling case; revise the suite if it cannot discriminate.

## Deliverables

- Calibration table per task.
- Suite version `jqs-v1` tagged locally (or `jqs-v2` with recorded changes).

## Dependencies and blocking conditions

- 20 T-OCO-3 Run E0 (baseline) on JQS-Q and JQS-E2E (`20-run-e0.md`)
- Blocking condition: implementation authorisation from the owner (not given as of 2026-12-12).

## Allowed mutation scope

- `TO/jarvis/tasks/**` (envelope and status fields)
- `TO/experiments/E0/calibration.md`
- Commits on a roadmap feature branch (never `main`, never pushed). No `graphify-out/` in any commit.

## Non-goals

- Changing evaluators to make tasks easier after seeing results, except to fix a documented evaluator defect.

## Acceptance tests

- Every task has a calibration verdict.

## Benchmark requirements

None (reads E0 records).

## Resource constraints

CPU only. The llama services are neither used nor restarted and the GPU is not touched. No network beyond loopback. RAM within the AI admission policy (≥ 25 GiB free). No package installs: a new dependency needs TOK-SEC-05 admission and owner approval first.

## Evidence destination

`TO/experiments/E0/calibration.md`.

## Rollback

`git revert` the ticket's commits. The change is additive, so nothing outside the allowed scope needs restoring.

## Definition of done

- JQS-ACC-02 holds.
- Suite version tagged.

## Upstream reuse implications

None.
