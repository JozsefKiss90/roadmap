# 16: N08 end-to-end novel asset task for E11

Ticket: T-JQS-6
Type: implementation
Status: ready-for-agent
Blocked by: 15
Wave: W2 (complete)
Owning repo: roadmap
Spec: spec-jarvis-suite.md JQS-10, §6.3
Requirements: JQS-10
Tasks: N08
Authorisation: implementation not authorised (2026-12-12)
Graph: [ticket-graph.md](../ticket-graph.md)

## Objective

Define N08: generate, register and integrate the N01 asset in one session from `N_BASE`, with no frozen intermediate available, evaluated by the union of the N01, N02 and N03 evaluators.

## Deliverables

- `TO/jarvis/tasks/N08.json` (envelope XL 180 min, provisional) with a composed held-out evaluator.
- An assertion that no N01/N02 fixture content is reachable from the N08 sandbox.
- Validity: fails at `N_BASE`; passes on the owner-accepted N01+N02+N03 fixture chain applied together.

## Dependencies and blocking conditions

- 15 T-JQS-3 N tasks N01–N07: owner briefs, acceptance first, frozen fixtures (`15-novel-tasks-n01-n07.md`)
- Blocking condition: implementation authorisation from the owner (not given as of 2026-12-12).

## Allowed mutation scope

- `TO/jarvis/tasks/N08.json`
- the local fixtures branch (composed evaluator)
- Commits on a roadmap feature branch (never `main`, never pushed). No `graphify-out/` in any commit.

## Non-goals

- Changing N01–N03 or their frozen fixtures.

## Acceptance tests

- Validity at base and on the combined fixture.
- Isolation negative test: the N01/N02 fixture paths are unreadable inside the N08 sandbox.

## Benchmark requirements

None. No model session and no GPU measurement; correctness is shown by the acceptance tests.

## Resource constraints

CPU only. The llama services are neither used nor restarted and the GPU is not touched. No network beyond loopback. RAM within the AI admission policy (≥ 25 GiB free). No package installs: a new dependency needs TOK-SEC-05 admission and owner approval first.

## Evidence destination

Validity output under `TO/runs/jqs-validity-<date>/`.

## Rollback

`git revert` the ticket's commits. The change is additive, so nothing outside the allowed scope needs restoring.

## Definition of done

- N08 valid and hashed.
- Isolation test passes.

## Upstream reuse implications

None: Jarvis-specific data under `TO/jarvis/`, which stays in roadmap. Only the generic mechanism it exercises can move upstream.
