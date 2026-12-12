# 13: Task schema instances, protected-file manifests and fixture storage

Ticket: T-JQS-1
Type: implementation
Status: ready-for-agent
Blocked by: 03
Wave: W2 (complete)
Owning repo: roadmap
Spec: spec-jarvis-suite.md §6.1, §6.6 (JQS-01, 06, 08)
Requirements: JQS-01, JQS-06, JQS-08
Authorisation: implementation not authorised (2026-12-12)
Graph: [ticket-graph.md](../ticket-graph.md)

## Objective

Create the task files for H01–H10, N01–N08 and C01–C03, with environment pins and protected-file manifests, and set up the local-only fixtures branch outside every sandbox.

## Deliverables

- `TO/jarvis/tasks/<task_id>.json` per task (C04 recorded as deferred), validating against `task.schema.json`; per-task resource envelope (S/M/L/XL, provisional).
- Protected-file manifests (JQS-06) with sha256.
- Environment pins (JQS-08): Node, npm, lock hash, Playwright build, `three` version.
- Local-only branch `token-optimisation/fixtures` in a separate worktree path that the isolation policy denies; `git config` push guard for that branch (`branch.<name>.pushRemote` set to an invalid remote) so an accidental push fails.

## Dependencies and blocking conditions

- 03 T-MET-1 Schemas: run record, task, experiment, manifest, results (`03-run-task-experiment-schemas.md`)
- Blocking condition: implementation authorisation from the owner (not given as of 2026-12-12).

## Allowed mutation scope

- `TO/jarvis/tasks/**`
- the local fixtures branch and its worktree (never pushed)
- Commits on a roadmap feature branch (never `main`, never pushed). No `graphify-out/` in any commit.

## Non-goals

- Writing evaluators (T-JQS-2/3/4).
- Pushing the fixtures branch.

## Acceptance tests

- Every task file validates.
- `git push` of the fixtures branch fails by configuration.
- The isolation selftest denies the fixtures worktree path.

## Benchmark requirements

None. No model session and no GPU measurement; correctness is shown by the acceptance tests.

## Resource constraints

CPU only. The llama services are neither used nor restarted and the GPU is not touched. No network beyond loopback. RAM within the AI admission policy (≥ 25 GiB free). No package installs: a new dependency needs TOK-SEC-05 admission and owner approval first.

## Evidence destination

Task files are committed; fixtures stay on the local branch.

## Rollback

`git revert` the ticket's commits. The change is additive, so nothing outside the allowed scope needs restoring. The local fixtures branch can be deleted.

## Definition of done

- All task files committed and valid.
- Fixture branch exists locally with the push guard.

## Upstream reuse implications

None: Jarvis-specific data under `TO/jarvis/`, which stays in roadmap. Only the generic mechanism it exercises can move upstream.
