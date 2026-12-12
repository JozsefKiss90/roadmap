# 28: Profile G: Jarvis check catalogue and parsers

Ticket: T-DET-3
Type: implementation
Status: needs-triage
Blocked by: 27, 13
Wave: W4 (provisional)
Owning repo: roadmap
Spec: spec-deterministic.md §6.2 adapter; DET-ACC-04
Requirements: DET-ACC-04
Profiles: G
Authorisation: implementation not authorised (2026-12-12)
Graph: [ticket-graph.md](../ticket-graph.md)

> Provisional: assumptions depend on earlier outcomes (SEL-k contents, E0 timing, threshold freeze) and are refined before the ticket is promoted to complete.

## Objective

Write `TO/jarvis/checks.json` and parsers for the Jarvis check scripts, reproducing direct-run verdicts on every JQS base.

## Deliverables

- `TO/jarvis/checks.json`; parsers; verdict-equivalence test per JQS base commit.

## Dependencies and blocking conditions

- 27 T-DET-2 Profile G: generic verification orchestrator (`27-profile-g-orchestrator.md`)
- 13 T-JQS-1 Task schema instances, protected-file manifests and fixture storage (`13-task-instances-and-protected-manifests.md`)
- Blocking condition: implementation authorisation from the owner (not given as of 2026-12-12).

## Allowed mutation scope

- Scope refined at promotion to complete; provisional: `agentkit/**`, `TO/**` as named in the deliverables
- Commits on a roadmap feature branch (never `main`, never pushed). No `graphify-out/` in any commit.

## Non-goals

- Changing Jarvis source or approved asset states outside benchmark clones.
- Global configuration changes.

## Acceptance tests

- On every JQS base commit, orchestrated verdicts equal direct-run verdicts (DET-ACC-04).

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
