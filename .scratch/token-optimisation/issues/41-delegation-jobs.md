# 41: Profile J: delegation jobs, phase gate, Jarvis job catalogue

Ticket: T-RES-3
Type: implementation
Status: needs-triage
Blocked by: 37
Also blocked by: AI ticket 16
Wave: W6 (provisional)
Owning repo: roadmap
Spec: spec-resources.md §6.2 (RES-J-01…09)
Requirements: RES-J-01…09
Profiles: J
Authorisation: implementation not authorised (2026-12-12)
Graph: [ticket-graph.md](../ticket-graph.md)

> Provisional: assumptions depend on earlier outcomes (SEL-k contents, E0 timing, threshold freeze) and are refined before the ticket is promoted to complete.

## Objective

Implement explicit delegation to a secondary model: job files with held-out acceptance, the four execution modes, genuine-concurrency detection, overhead accounting, admission.

## Deliverables

- `agentkit/src/batch/delegate*` and delegation schema; `TO/jarvis/delegation/` job catalogue.

## Dependencies and blocking conditions

- 37 T-RES-1 Profile I: generic bounded batch runner (`37-agentkit-batch.md`)
- AI ticket 16 (AI-16) Secondary serving test units for Profile J (`~/AI/.scratch/local-model-setup/issues/16-secondary-serving-units.md`)
- Blocking condition: implementation authorisation from the owner (not given as of 2026-12-12).

## Allowed mutation scope

- Scope refined at promotion to complete; provisional: `agentkit/**`, `TO/**` as named in the deliverables
- Commits on a roadmap feature branch (never `main`, never pushed). No `graphify-out/` in any commit.

## Non-goals

- Changing Jarvis source or approved asset states outside benchmark clones.
- Global configuration changes.

## Acceptance tests

- Unit and integration tests with toy fixtures and no Jarvis data (DET-ACC-01).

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

Generic agentkit component in incubation (TOK-UPS-01). It moves upstream only after generic qualification, cross-project qualification (X1) and all nine ADR 0006 extraction-gate conditions (TOK-UPS-04).
