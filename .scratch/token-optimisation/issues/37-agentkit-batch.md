# 37: Profile I: generic bounded batch runner

Ticket: T-RES-1
Type: implementation
Status: needs-triage
Blocked by: 02, 03
Wave: W5 (provisional)
Owning repo: roadmap
Spec: spec-resources.md §6.1 (RES-I-01…12); RES-ACC-01
Requirements: RES-I-01…12, RES-ACC-01, TOK-NFR-03
Profiles: I, J
Authorisation: implementation not authorised (2026-12-12)
Graph: [ticket-graph.md](../ticket-graph.md)

> Provisional: assumptions depend on earlier outcomes (SEL-k contents, E0 timing, threshold freeze) and are refined before the ticket is promoted to complete.

## Objective

Implement `agentkit batch run`: DAG, read/write isolation, worktree isolation, RAM admission, browser/GPU limit, cancellation, freshness, prohibitions, CPU budget.

## Deliverables

- `agentkit/src/batch/**`; tests including refused overlapping write sets, RAM admission refusal, clean cancel and fresh resume (RES-ACC-01).

## Dependencies and blocking conditions

- 02 T-DET-1 agentkit skeleton and boundary lint (`02-agentkit-skeleton-and-boundary-lint.md`)
- 03 T-MET-1 Schemas: run record, task, experiment, manifest, results (`03-run-task-experiment-schemas.md`)
- Blocking condition: implementation authorisation from the owner (not given as of 2026-12-12).

## Allowed mutation scope

- Scope refined at promotion to complete; provisional: `agentkit/**`, `TO/**` as named in the deliverables
- Commits on a roadmap feature branch (never `main`, never pushed). No `graphify-out/` in any commit.

## Non-goals

- Changing Jarvis source or approved asset states outside benchmark clones.
- Global configuration changes.

## Acceptance tests

- Overlapping write sets refused; RAM admission enforced; SIGINT cancels the process groups; resume reuses only fresh outputs (RES-ACC-01).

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
