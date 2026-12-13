# 53: Evaluator log completeness (`harness.mjs`), with no acceptance change

Ticket: T-JQS-7
Type: implementation
Status: done (screening scope; 2026-12-14 programme reset)
Blocked by: 19
Wave: W2c (corrective increment)
Owning repo: roadmap
Spec: spec-jarvis-suite.md JQS-12; TO/jarvis/tasks/README.md (known issue)
Requirements: JQS-12, JQS-ACC-01, MET-TSK-03
Authorisation: authorised by the owner's review of 2026-12-13, CPU only (`sequence-revision-1.md` §9). No model run, no GPU use
Graph: [ticket-graph.md](../ticket-graph.md)

> Corrective increment: N07's evaluator log was cut short in the dry run, so the failing check could not be read from its end.

## Objective

Make every evaluator's log complete, without changing what any task requires.

## Deliverables

- `fixtures/lib/harness.mjs`: `finish()` sets the exit code and lets the process end once its output has drained. It no longer calls `process.exit` with output pending.
- The same correction in `fixtures/C-lib/aos.mjs`, only if it has the same defect.
- Every task's `evaluator.fixture_refs` rebuilt by `build.mjs`, since the library's hash changes.
- A validity rerun of every task: the evaluator at base and at the reference commit (H) or the accepted fixture implementation (N, C).
- A before-and-after table per task: the verdict and each check's result. They must be identical.
- N07's dry-run workspace evaluated again in a copy: the log's end names the failing subtest. This is diagnostic only, and the dry-run record is unchanged.
- The known-issue notes in `TO/jarvis/tasks/README.md` and ticket 14 updated.

## Dependencies and blocking conditions

- 19 T-TOK-DRY Screening-suite dry run with a passing PF (W2 exit gate) (`19-screening-dry-run.md`)

## Allowed mutation scope

- The local-only branch `token-optimisation/fixtures` (never pushed): `fixtures/lib/harness.mjs`, and `fixtures/C-lib/aos.mjs` for the same defect only
- `TO/jarvis/tasks/*.json` (`evaluator.fixture_refs` only) and `TO/jarvis/tasks/README.md`
- Commits on a roadmap feature branch (never `main`, never pushed). No `graphify-out/` in any commit.

## Non-goals

- Any acceptance criterion, assertion, threshold, envelope or task prompt.
- N07's verdict in the dry run.
- Making a task easier.

## Acceptance tests

- For every task, the verdict and every check's result are the same before and after, at base and at reference (JQS-ACC-01).
- Every evaluator log ends with its verdict line, on the pass path and on the fail path.
- Every task file validates, and the canaries pass (JQS-ACC-03).

## Benchmark requirements

None (validity runs only, with no model).

## Resource constraints

CPU only. The llama services are neither used nor restarted and the GPU is not touched. No network beyond loopback. RAM within the AI admission policy (≥ 25 GiB free). No package installs: a new dependency needs TOK-SEC-05 admission and owner approval first. Browser checks run one at a time.

## Evidence destination

The before-and-after table in this ticket's `## Comments`. The task files carry the new fixture hashes.

## Rollback

`git revert` on the feature branch and on the fixtures branch restores the previous library and hashes.

## Definition of done

- JQS-12 holds for every task.
- The suite's fixture references are pinned again, before E0-S.

## Upstream reuse implications

None.

- 2026-12-13, owner review of sequence revision 1 (`sequence-revision-1.md` §9): authorised, CPU only. The missing G-H3, G-H4 and G-H5 checks are not in this ticket's scope: they are ticket 56. Both tickets pin the fixture references once, together.

- 2026-12-14, programme reset (owner): closed at the screening scope. Log completeness is implemented and merged (`7b71a7d`, `df04b1f`); before-and-after verdicts on 7 of 21 tasks, including all four screening tasks. **Deferred, not failed:** re-verification of the other 14 historical and cross-project tasks. It is needed before any formal E0 on those tasks, not for practical work.
