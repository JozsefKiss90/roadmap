# 30: Profile F: Jarvis context adapter

Ticket: T-DET-5
Type: implementation
Status: needs-triage
Blocked by: 29, 28
Wave: W4 (provisional)
Owning repo: roadmap
Spec: spec-deterministic.md §6.1 adapter; DET-ACC-03
Requirements: DET-ACC-03
Profiles: F
Authorisation: implementation not authorised (2026-12-12)
Graph: [ticket-graph.md](../ticket-graph.md)

> Provisional: assumptions depend on earlier outcomes (SEL-k contents, E0 timing, threshold freeze) and are refined before the ticket is promoted to complete.

## Objective

Write `TO/jarvis/context.json` so every JQS task gets a complete, fresh pack; a planted stale range is rejected.

## Deliverables

- `TO/jarvis/context.json`; completeness and freshness test per task.

## Dependencies and blocking conditions

- 29 T-DET-4 Profile F: generic context compiler (`29-profile-f-compiler.md`)
- 28 T-DET-3 Profile G: Jarvis check catalogue and parsers (`28-jarvis-check-catalogue.md`)
- Blocking condition: implementation authorisation from the owner (not given as of 2026-12-12).

## Allowed mutation scope

- Scope refined at promotion to complete; provisional: `agentkit/**`, `TO/**` as named in the deliverables
- Commits on a roadmap feature branch (never `main`, never pushed). No `graphify-out/` in any commit.

## Non-goals

- Changing Jarvis source or approved asset states outside benchmark clones.
- Global configuration changes.

## Acceptance tests

- Every JQS task's pack passes completeness and freshness; a planted stale range is rejected (DET-ACC-03).

## Benchmark requirements

None. No model session and no GPU measurement; correctness is shown by the acceptance tests.

## Resource constraints

CPU only. The llama services are neither used nor restarted and the GPU is not touched. No network beyond loopback. RAM within the AI admission policy (≥ 25 GiB free). No package installs: a new dependency needs TOK-SEC-05 admission and owner approval first.

## Evidence destination

Test output only.

## Rollback

`git revert` the ticket's commits. The change is additive, so nothing outside the allowed scope needs restoring.

## Definition of done

- Tests pass.
- Component README updated.

## Upstream reuse implications

None: Jarvis-specific data under `TO/jarvis/`, which stays in roadmap. Only the generic mechanism it exercises can move upstream.
