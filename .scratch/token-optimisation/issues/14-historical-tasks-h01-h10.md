# 14: H tasks H01–H10: bases, evaluators, contamination strip, validity

Ticket: T-JQS-2
Type: implementation
Status: ready-for-agent
Blocked by: 13, 05, 06
Wave: W2 (complete)
Owning repo: roadmap
Spec: spec-jarvis-suite.md §6.2 (JQS-03, 07); spec-methodology.md MET-TSK-04
Requirements: JQS-03, JQS-07, MET-TSK-04, JQS-ACC-01, JQS-ACC-03
Tasks: H01, H02, H03, H04, H05, H06, H07, H08, H09, H10
Authorisation: implementation not authorised (2026-12-12)
Graph: [ticket-graph.md](../ticket-graph.md)

## Objective

Turn the ten historical tasks into valid benchmark tasks whose evaluators were written from the reference commits and are held out.

## Deliverables

- Per H task: validated base commit (H10's unresolved base resolved, or H10 dropped with its reason, B-4); held-out evaluator on the fixtures branch written from the reference commit's observable behaviour; strip assertions (JQS-07).
- Validity proof: evaluator fails as expected at base and passes at the reference (JQS-ACC-01).
- Contamination canary per task, including strip assertions (JQS-ACC-03).
- Expected context measured (files, approximate tokens).

## Dependencies and blocking conditions

- 13 T-JQS-1 Task schema instances, protected-file manifests and fixture storage (`13-task-instances-and-protected-manifests.md`)
- 05 T-MET-3 Experiment runner: archive clone, isolation, profiles, interleaving, canary (`05-experiment-runner.md`)
- 06 T-MET-4 Evaluator harness with scope, protected-file and asset-contract checks (`06-evaluator-harness.md`)
- Blocking condition: implementation authorisation from the owner (not given as of 2026-12-12).

## Allowed mutation scope

- `TO/jarvis/tasks/H*.json`
- the local fixtures branch (evaluators)
- Commits on a roadmap feature branch (never `main`, never pushed). No `graphify-out/` in any commit.

## Non-goals

- Running model sessions.
- Changing Jarvis source or approved asset states.

## Acceptance tests

- Validity at base and reference for each kept H task.
- Canary per task fails closed.
- No reference-commit content is reachable inside the sandbox (strip and history checks).

## Benchmark requirements

None. No model session and no GPU measurement; correctness is shown by the acceptance tests. Evaluator runs at base/reference are not agent runs.

## Resource constraints

CPU only. The llama services are neither used nor restarted and the GPU is not touched. No network beyond loopback. RAM within the AI admission policy (≥ 25 GiB free). No package installs: a new dependency needs TOK-SEC-05 admission and owner approval first. Browser checks run one at a time (DET-G-14).

## Evidence destination

Validity output per task under `TO/runs/jqs-validity-<date>/` (manifest committed, raw gitignored).

## Rollback

`git revert` the ticket's commits. The change is additive, so nothing outside the allowed scope needs restoring. Evaluators are removed from the local fixtures branch by resetting it.

## Definition of done

- H01–H09 valid; H10 valid or dropped with reason.
- Canary passes for every kept task.

## Upstream reuse implications

None: Jarvis-specific data under `TO/jarvis/`, which stays in roadmap. Only the generic mechanism it exercises can move upstream.
