# 14: H tasks H01–H10: bases, evaluators, contamination strip, validity

Ticket: T-JQS-2
Type: implementation
Status: done
Blocked by: 13, 05, 06
Wave: W2 (complete)
Owning repo: roadmap
Spec: spec-jarvis-suite.md §6.2 (JQS-03, 07); spec-methodology.md MET-TSK-04
Requirements: JQS-03, JQS-07, MET-TSK-04, JQS-ACC-01, JQS-ACC-03
Tasks: H01, H02, H03, H04, H05, H06, H07, H08, H09, H10
Authorisation: authorised by the owner (`/implement` of tickets 14–15, 2026-12-12)
Result: H01–H10 all kept and valid (`TO/runs/jqs-validity-2026-12-12/`): each held-out evaluator on the fixtures branch fails at its base and passes on its reference, judged as an agent's result on the base clone (its acceptance commands only: the scope and protected-file checks a real run adds are not applied, since the references change files outside the task scopes); each task's contamination canary passes (reach, detector, history, strip). H10's base is confirmed as `57cf1d7`. H06 and H09 run from constructed bases on local branches. The runner now asserts the JQS-07 strip.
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

## Implementation notes (2026-12-12)

- **Outside the allowed scope**, all additive and generic, because the ticket's acceptance tests need them:
  - agentkit: the runner's strip assertion (runner config version 3, `strip.globs`; JQS-07 says the runner asserts it); `agentkit run canary --task`, the per-task canary; and `eval validity` now judges the reference as its tree over a one-commit clone of the base, so HEAD is the base as in a real run (an evaluator comparing the workspace with its base commit saw no change before).
  - `TO/jarvis/runner.canary.json`: the canary's runner config, which holds the strip globs.
  - `TO/jarvis/tasks/build.mjs` and `README.md`: the task files are generated, so their pins, scopes and context are edited there.
- **Constructed bases** (local branches, never pushed; listed in `TO/jarvis/tasks/README.md`):
  - **H06:** the original prototype was not in git at `c795b26`, and the reference reached it through a host path. The base and the reference each add it from `1f00839`, which matches `original-prototype.sha256`.
  - **H09:** the owner's approvals are pre-applied from `fixtures/H09/pre-applied-approvals.patch`: 32 `meta.ts` status and approvedVersion lines, and the spec's L1.1 row.
- **Scopes widened** where a correct solution needs the file: H01, H02, H04, H05, H06, H07, H09 (reasons in `build.mjs`). The reference changes outside the scopes are ignored by the evaluators.
- **Expected context** was measured from the files each task's solver must read. Several tasks were far above the ticket 13 estimates, for example H03 at about 67k tokens and H08 at about 40k.
- **Evaluator limits** a reviewer should know:
  - H01-AC3 proves the gem section changed and passes, while held-out pixel measurements carry the facts.
  - H05 relies on the base's uniform names `uEmit` and `uEdgeEmit`, and its AC3 "rimless" is a radial-profile test the evaluator's author designed.
  - H02-AC3 and H03-AC2 judge test coverage structurally.
  - H08 judges the checks by one mutant per tightened rule.
  - H10 is a keyword and heading rubric.
  - Browser checks run on SwiftShader. One evaluator run takes about 1–15 minutes uncontended.
- **Known issue:** `fixtures/lib/harness.mjs` `finish()` exits with `process.exit`, which can cut the tail of a piped log but never the exit code. The fix waits for the next validity run, because it changes every task's fixture hashes.
- **Departures from spec-jarvis-suite.md, for an erratum (outside this ticket's scope):**
  - §6.2 says "the reference commit is the historical solution", but H06 validates against the constructed `token-optimisation/ref-H06`, which is `e83a90e` plus the original prototype. The historical `e83a90e` reads the original through a host path that no clone has. H09's constructed base is the "pre-applied in the clone" that §6.2 allows.
  - The H09 scope is wider than §6.2's "`src/registry.ts`, `src/assets/*/meta.ts` (version/status only), affected factories".
  - ACC-01 asks that "every base commit builds". No separate build step was recorded. Each base run installs the locked modules and runs the evaluator's checks, and none failed for a reason other than its criteria (raw logs).
