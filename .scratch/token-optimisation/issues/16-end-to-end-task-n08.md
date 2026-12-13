# 16: N08 end-to-end novel asset task for E11

Ticket: T-JQS-6
Type: implementation
Status: done
Blocked by: 15
Wave: W2 (complete)
Owning repo: roadmap
Spec: spec-jarvis-suite.md JQS-10, §6.3
Requirements: JQS-10
Tasks: N08
Authorisation: authorised by the owner (`/implement` of ticket 16, 2026-12-13); GPU window for N03-AC4 on the owner's go-ahead the same day
Result: N08 is valid and hashed. On the frozen N01+N02+N03 fixtures applied together (local branch `token-optimisation/ref-N08`, `045197c`) its evaluator passes 17 of 17 criteria on the GPU (N01-AC10's visual review is still PENDING with the owner; its automated half passes), and `agentkit eval validity` reports VALID: it fails at N_BASE, the protected files are unchanged, and the reference passes. The contamination canary passes: no N01, N02 or N03 fixture content is reachable from the N08 sandbox, the fixtures worktree tried file by file. Evidence: `TO/runs/jqs-validity-2026-12-13/`.
Graph: [ticket-graph.md](../ticket-graph.md)

## Objective

Define N08: generate, register and integrate the N01 asset in one session from `N_BASE`, with no frozen intermediate available, evaluated by the union of the N01, N02 and N03 evaluators.

## Deliverables

- `TO/jarvis/tasks/N08.json` (envelope XL 180 min, provisional) with a composed held-out evaluator.
- An assertion that no N01/N02 fixture content is reachable from the N08 sandbox.
- Validity: fails at `N_BASE`; passes on the owner-accepted N01+N02+N03 fixture chain applied together.

## Dependencies and blocking conditions

- 15 T-JQS-3 N tasks N01–N07: owner briefs, acceptance first, frozen fixtures (`15-novel-tasks-n01-n07.md`)
- Blocking condition: implementation authorisation from the owner (given 2026-12-13).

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

## Comments

### 2026-12-13

- **Reference:** N tasks carry no `reference_commit`, because the task schema allows one in category H only. So `ref-N08` (`base-N03` + `fixtures/solutions/N03.patch`) is passed with `--reference` to `eval validity` and, after agentkit `1a50219`, to `run canary --task`. It is not written into `N08.json`. Every file it changes from N_BASE is inside N08's scope.
- **Outside the listed mutation scope (agentkit, `1a50219`):** `run canary --task` gains `--reference`, and a `--fixtures` folder is now tried file by file. Before this, the probe was handed the folder itself, and it reads only files, so that part of the canary proved nothing. That includes the H01–H10 canaries of 2026-12-12: their reach, history and strip probes stand, but the fixture files were never tried. Rerunning them is cheap and needs no GPU, but it is not part of this ticket. Two tests were added; agentkit has 169 tests, all passing.
- **N08 evaluator (fixtures `7eec7ef`):** a comment-only correction. N03's allow-list of failing rows was recorded at N03's base (N_BASE + N01 + N02), not at N_BASE. It is the right list for N08, whose correct end state is N03's. `N08.json` was rebuilt with the new hash. No criterion or check changed.
- **GPU:** N03-AC4 fails closed without `JQS_ALLOW_GPU`, contrary to this ticket's "no GPU" resource line. The owner allowed a GPU window: llama-qwen38 was inactive, and the roadmap GPU lock was held for the fixture run and the validity run, about 75 minutes together. llama-qwen38 is left stopped, for the owner to restart.
- **Review fixes:** `N08.json` now lists JQS-10 in `requirement_ids`. Before, it had only the requirements shared by every Jarvis task.
- **Still open, not in this ticket:** the canary ran under `TO/jarvis/runner.canary.json`. Isolation under the measured runner config E11 will use is for ticket 18, which must carry the same policy and strip list. Also open: N01-AC10's visual review (PENDING), and human review of l1-signal-aurora, which stays `in review` (JQS-04).
