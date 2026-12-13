# 27: Profile G: generic verification orchestrator

Ticket: T-DET-2
Type: implementation
Status: needs-triage
Blocked by: 02, 03
Wave: W4 (provisional)
Owning repo: roadmap
Spec: spec-deterministic.md §6.2 (DET-G-01…14)
Requirements: DET-G-01…14
Profiles: G
Authorisation: implementation not authorised (2026-12-12)
Graph: [ticket-graph.md](../ticket-graph.md)

> Provisional: assumptions depend on earlier outcomes (SEL-k contents, E0 timing, threshold freeze) and are refined before the ticket is promoted to complete.

## Objective

Implement `agentkit verify`: catalogue, selection, ordering, concurrency, compact report, on-demand detail, exit semantics.

## Deliverables

- `agentkit/src/verify/**` with schema `check-report.schema.json`.
- Toy-repo integration tests.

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

## Comments

- 2026-12-13, sequence revision 1 (PROPOSED, the ticket 19 review; `sequence-revision-1.md`): Profile G is promoted. Implementation (this ticket and 28) can start with the corrective increment, on the CPU. E7 runs ahead of E4, E4c and E5 if the owner approves TOK-GOV-10. Evidence: three of the four dry runs ran no check at all, and N07's one `tsc` call took 70 s.

- 2026-12-13, owner review of sequence revision 1 (`sequence-revision-1.md` §9): Profile G is the agent-facing verification orchestration. The independent post-run evaluator's G-H3, G-H4 and G-H5 checks are a separate thing, built by ticket 56 (JQS-13): they share no code path or state with the orchestrator and run for every arm, CFG-E0 included.
