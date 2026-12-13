# 17: C tasks C01–C03: pin, held-out evaluators, fixtures (C04 deferred)

Ticket: T-JQS-4
Type: implementation
Status: done
Blocked by: 13, 06
Wave: W2 (complete)
Owning repo: roadmap
Spec: spec-jarvis-suite.md §6.4, JQS-11
Requirements: JQS-11, JQS-ACC-01
Tasks: C01, C02, C03, C04 (deferred)
Authorisation: authorised by the owner (`/implement` of tickets 17-18, 2026-12-13)
Result: C01, C02 and C03 are valid. Each held-out evaluator fails at its base and passes 3 of 3 on its reference, and `agentkit eval validity` reports VALID for each. The target repositories are unchanged. C04 stays deferred. The owner reviewed and accepted the three references (`fixtures/solutions/C01.patch`, `C02.patch`, `C03.patch`) and the ticket on 2026-12-13, after the review fixes (fixtures `46834c7`). Evidence: `TO/runs/jqs-validity-2026-12-13/`.
Graph: [ticket-graph.md](../ticket-graph.md)

## Objective

Prepare the non-Jarvis tasks: C01 and C02 on Agentic OS as the initial candidates, C03 on AI as a supplementary local-only task; record C04 as deferred.

## Deliverables

- C01: AI ticket-06 task re-pinned to Agentic OS `6ef02ea`, evaluator = full vitest suite + mutation check.
- C02: a small Agentic OS engine change with an ADR-style acceptance list and held-out test (for example a new lint finding over an existing schema).
- C03: `--json` output with tests for an existing AI harness script other than `token-ledger.py` (to keep INF-10 independent), local-only cohort.
- Fixtures on roadmap's local fixtures branch, never in the target repos; `C04` task file marked deferred with the R-6 reason.

## Dependencies and blocking conditions

- 13 T-JQS-1 Task schema instances, protected-file manifests and fixture storage (`13-task-instances-and-protected-manifests.md`)
- 06 T-MET-4 Evaluator harness with scope, protected-file and asset-contract checks (`06-evaluator-harness.md`)
- Blocking condition: implementation authorisation from the owner (not given as of 2026-12-12).

## Allowed mutation scope

- `TO/jarvis/tasks/C0[1-4].json`
- the local fixtures branch
- Commits on a roadmap feature branch (never `main`, never pushed). No `graphify-out/` in any commit.
- Target repositories are only cloned read-only; nothing is committed to Agentic OS or AI by this ticket.

## Non-goals

- Agentic OS schema or runtime changes.
- Any agent run.

## Acceptance tests

- Each evaluator fails at base and passes on an owner-accepted reference.
- Target repos are unchanged (`git status` clean before and after).

## Benchmark requirements

None. No model session and no GPU measurement; correctness is shown by the acceptance tests.

## Resource constraints

CPU only. The llama services are neither used nor restarted and the GPU is not touched. No network beyond loopback. RAM within the AI admission policy (≥ 25 GiB free). No package installs: a new dependency needs TOK-SEC-05 admission and owner approval first.

## Evidence destination

Validity output under `TO/runs/jqs-validity-<date>/`.

## Rollback

`git revert` the ticket's commits. The change is additive, so nothing outside the allowed scope needs restoring.

## Definition of done

- C01–C03 valid.
- C04 recorded as deferred.

## Upstream reuse implications

C tasks are the X1 evidence that agentkit components work outside Jarvis (TOK-UPS-03).

## Comments

### 2026-12-13

- **Evaluators** (fixtures `8d32f92`): `fixtures/C01/`, `C02/`, `C03/`, and `fixtures/C-lib/aos.mjs`, shared by C01 and C02. That folder is outside `lib/` on purpose: a new file in `lib/` would change the fixture hashes of every H and N task. **References** (fixtures `4392948`): `fixtures/solutions/C0x.patch`. These were written first, in throwaway clones of the targets, and committed after the evaluators. The evaluators judge behaviour through `runCli` and the script's command line, not the reference's names.
- **Outside the listed mutation scope:** `TO/jarvis/tasks/build.mjs` (C01 and C02 list `C-lib` in `fixtureUses`; C02's source line now says it was kept), because the task files are generated and must not be edited by hand. Also the tasks README and the validity run's README and manifest, which record the result.
- **C02 kept as the T-JQS-1 candidate:** lint advice on markdown links over `http://`. A bare `http://` URL is a GFM autolink, so it is a link to the engine's parser. The held-out test does not judge bare URLs either way, since the task does not say.
- **C03 and pytest:** at the base, `tools/tests/test_code_search.py` and `test_llama_launch.py` import `pytest`, which is not installed, and no package may be installed (TOK-SEC-05). AC3 allows exactly those two import errors. C03-AC2 (output unchanged) passes at the base by construction, since it guards against regression. The task still fails at its base on AC1 and AC3.
- **C04:** no task file. The schema has no deferred state, and a stub would fail `validate task TO/jarvis/tasks/*.json`. The deferral (JQS-11, R-6) is recorded in `build.mjs` and the tasks README.
- **Not done here:** no canary was run for a C task. The canary config (`runner.canary.json`) is roadmap's, and the C tasks run in Agentic OS and AI. Their isolation needs a runner config per target repo, which is for the measured runner config (ticket 18 onwards).
- **Review fixes** (fixtures `46834c7`):
  - The `.pyc` file committed under `fixtures/C03/__pycache__/` is gone, and C03 runs `probe.py` with `-B`.
  - C02's held-out run now awaits its overlay before deleting the report.
  - C02-AC3 counts the base engine as caught only on a vitest test failure (exit 1 with a failed test or test file), not a crash or a timeout.
  - C02 and C03 were regenerated and still validate VALID (`raw/C02-validity.txt`, `raw/C03-validity.txt`), and the target repos are unchanged.
- **`npm ci --offline`.** `C-lib/aos.mjs` puts Agentic OS's locked dependencies into the run's clone from the local npm cache, with no network and no new package. That is the repo's own lockfile, not a package install in the TOK-SEC-05 sense.
