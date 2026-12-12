# 03: Schemas: run record, task, experiment, manifest, results

Ticket: T-MET-1
Type: implementation
Status: done
Blocked by: 02
Wave: W1 (complete)
Owning repo: roadmap
Spec: spec-methodology.md §6.2–6.6, §9–10; spec.md §11
Requirements: MET-RUN-01…06, MET-TSK-01…04, MET-PRO-03, TOK-ARC-02, TOK-NFR-01
Authorisation: authorised by the owner (`/implement` of tickets 03–04, 2026-12-12)
Graph: [ticket-graph.md](../ticket-graph.md)

## Objective

Define the versioned JSON Schema 2020-12 contracts every later ticket writes or reads.

## Deliverables

- `agentkit/schema/run-record.schema.json` (pins, M01–M27 measurements as `{value, unit, source, unavailable_reason?}`, outcome, evidence pointer).
- `task.schema.json` (MET-TSK-01 fields, including `category` H/N/C and `reference_commit` for H).
- `experiment.schema.json` (MET-PRO-03 fields), `manifest.schema.json` (evidence file list, sizes, sha256), `results.schema.json`.
- Each with `schema_version`, add-only evolution rule documented, and sample valid and invalid fixtures.

## Dependencies and blocking conditions

- 02 T-DET-1 agentkit skeleton and boundary lint (`02-agentkit-skeleton-and-boundary-lint.md`)
- Blocking condition: implementation authorisation from the owner (not given as of 2026-12-12).

## Allowed mutation scope

- `agentkit/schema/**`, `agentkit/src/schema/**` (validator wrapper)
- Commits on a roadmap feature branch (never `main`, never pushed). No `graphify-out/` in any commit.

## Non-goals

- Collectors or the runner.
- Jarvis task instances (T-JQS-1).

## Acceptance tests

- Valid fixtures validate and each invalid fixture fails with the expected path.
- A record missing any MET-RUN-02 pin is rejected (TOK-NFR-01).
- A field removal between schema versions is rejected by the add-only check.

## Benchmark requirements

None. No model session and no GPU measurement; correctness is shown by the acceptance tests.

## Resource constraints

CPU only. The llama services are neither used nor restarted and the GPU is not touched. No network beyond loopback. RAM within the AI admission policy (≥ 25 GiB free). No package installs: a new dependency needs TOK-SEC-05 admission and owner approval first.

## Evidence destination

None beyond the committed schemas and fixtures.

## Rollback

`git revert` the ticket's commits. The change is additive, so nothing outside the allowed scope needs restoring.

## Definition of done

- Five schemas, fixtures and tests committed.
- MET-ACC-01's schema half holds (sample records validate).

## Upstream reuse implications

Generic agentkit component in incubation (TOK-UPS-01). It moves upstream only after generic qualification, cross-project qualification (X1) and all nine ADR 0006 extraction-gate conditions (TOK-UPS-04). The run-record schema is the cross-repository contract (TOK-ARC-02).
