# 15: N tasks N01–N07: owner briefs, acceptance first, frozen fixtures

Ticket: T-JQS-3
Type: implementation
Status: ready-for-human
Blocked by: 13, 06
Wave: W2 (complete)
Owning repo: roadmap
Spec: spec-jarvis-suite.md §6.3 (JQS-02, 04, 05, 09); MET-TSK-02
Requirements: JQS-02, JQS-04, JQS-05, JQS-09, JQS-ACC-04, MET-TSK-02
Tasks: N01, N02, N03, N04, N05, N06, N07
Authorisation: implementation not authorised (2026-12-12)
Graph: [ticket-graph.md](../ticket-graph.md)

## Objective

Author the seven novel tasks with acceptance criteria and evaluators written and hashed before any implementation exists, then produce owner-accepted frozen fixtures for chaining.

## Deliverables

- Completed briefs for N01 `l1-signal-aurora` and N04 `l5-probe-relay`: measurable geometry (radii from layout maths, height range, vertex ceiling, draw-call budget), material (SharedLook keys in both themes, emissive and blending limits, low-tier fallback), animation (period range, reduced motion, update cost), acceptance criteria. Presented to the owner first.
- N01-AC1…AC10 and N04's criteria in full; N02, N03, N05, N06, N07 criteria as in §6.3; held-out evaluators; hashes recorded before any implementation (JQS-ACC-04).
- `N_BASE` pinned; frozen fixture implementations for N01 (unregistered) and N01+N02 (registered), produced by a human or a non-benchmark session, owner-accepted.
- Each version bump sets `status: 'in review'`; no task sets `approved` (JQS-04); review-packet capture for look-changing tasks (JQS-05).

## Dependencies and blocking conditions

- 13 T-JQS-1 Task schema instances, protected-file manifests and fixture storage (`13-task-instances-and-protected-manifests.md`)
- 06 T-MET-4 Evaluator harness with scope, protected-file and asset-contract checks (`06-evaluator-harness.md`)
- Blocking condition: Owner approval of the completed N01 and N04 design briefs (JQS-09) before acceptance criteria are frozen; owner acceptance of each frozen fixture implementation (JQS-ACC-01).
- Blocking condition: implementation authorisation from the owner (not given as of 2026-12-12).

## Allowed mutation scope

- `TO/jarvis/tasks/N0[1-7].json`, `TO/jarvis/briefs/` (briefs committed, hash recorded)
- the local fixtures branch (evaluators, frozen fixtures)
- Commits on a roadmap feature branch (never `main`, never pushed). No `graphify-out/` in any commit.

## Non-goals

- Approving any asset; automated tests passing never marks an asset approved.
- Modifying Jarvis source on any non-fixture branch.

## Acceptance tests

- Each evaluator fails at `N_BASE` and passes on the owner-accepted fixture.
- Brief and criteria hashes predate the first fixture commit (git timestamps and recorded hashes).
- The N01 fixture leaves approval fields untouched except `in review`.

## Benchmark requirements

None. No model session and no GPU measurement; correctness is shown by the acceptance tests.

## Resource constraints

CPU only. The llama services are neither used nor restarted and the GPU is not touched. No network beyond loopback. RAM within the AI admission policy (≥ 25 GiB free). No package installs: a new dependency needs TOK-SEC-05 admission and owner approval first. Browser captures one at a time.

## Evidence destination

Brief and criteria hashes in the task files; fixture validity output under `TO/runs/jqs-validity-<date>/`.

## Rollback

`git revert` the ticket's commits. The change is additive, so nothing outside the allowed scope needs restoring. Fixture commits live only on the local fixtures branch.

## Definition of done

- Briefs approved by the owner.
- Seven N tasks valid with hashed criteria.
- Frozen fixtures owner-accepted.

## Upstream reuse implications

None: Jarvis-specific data under `TO/jarvis/`, which stays in roadmap. Only the generic mechanism it exercises can move upstream. The acceptance-first and frozen-fixture method is generic (moves into MET on extraction).
