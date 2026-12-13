# 31: Profile H: generic structured patch runner

Ticket: T-DET-6
Type: implementation
Status: needs-triage
Blocked by: 02, 01
Wave: W4 (provisional)
Owning repo: roadmap
Spec: spec-deterministic.md §6.3 (DET-H-01…10)
Requirements: DET-H-01…10
Profiles: H
Authorisation: implementation not authorised (2026-12-12)
Graph: [ticket-graph.md](../ticket-graph.md)

> Provisional: assumptions depend on earlier outcomes (SEL-k contents, E0 timing, threshold freeze) and are refined before the ticket is promoted to complete.

## Objective

Implement `agentkit patch`: op schemas, boundary, validation, idempotency, dry run, rollback, evidence; decide ts-morph vs compiler API (DET-Q2) with admission.

## Deliverables

- `agentkit/src/patch/**`; `agentkit/schema/patch-ops/`; tests.

## Dependencies and blocking conditions

- 02 T-DET-1 agentkit skeleton and boundary lint (`02-agentkit-skeleton-and-boundary-lint.md`)
- 01 T-OCO-2 Tool-matrix rows and overlap groups before any trial (`01-matrix-rows-and-overlap-groups.md`)
- Blocking condition: ts-morph or tree-sitter dependency only after TOK-SEC-05 admission and owner approval.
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

- 2026-12-13, sequence revision 1 (PROPOSED, the ticket 19 review; `sequence-revision-1.md`): Profile H is promoted to the priority of F and G. Implementation (this ticket and 32) can start with the corrective increment, on the CPU. N02 is the representative workload (DET-H-31): the op catalogue in ticket 32 covers its registry update, its metadata transformation and their verification first. General edits stay available through the `UNSUPPORTED` fallback.
