# 06: Evaluator harness with scope, protected-file and asset-contract checks

Ticket: T-MET-4
Type: implementation
Status: done
Blocked by: 03
Wave: W1 (complete)
Owning repo: roadmap
Spec: spec-methodology.md §6.1 (MET-PRO-08/09), §6.5
Requirements: MET-PRO-08, MET-PRO-09, MET-TSK-03
Authorisation: authorised by the owner (`/implement` of tickets 05–07, 2026-12-12)
Result: `agentkit eval` and `agentkit eval validity` implemented; 9 evaluator tests pass, including an end-to-end run then evaluation in the runner tests (2026-12-12).
Graph: [ticket-graph.md](../ticket-graph.md)

## Objective

Evaluate every run after the agent exits: held-out acceptance tests, scope check, protected-file check, approval-field check, and the visual-review packet hook.

## Deliverables

- `agentkit eval` (`agentkit/src/eval/`): checks the fixtures out into the evaluator's own directory outside the sandbox only after the agent has exited (MET-CON-05).
- Scope check against the task's allowed globs; protected-file sha256 check; approval-field check hook (adapter-provided).
- Validity mode (MET-TSK-03): at the unchanged base, expected failures must occur.
- Review-packet hook producing `visual_review: PENDING` (MET-PRO-08).

## Dependencies and blocking conditions

- 03 T-MET-1 Schemas: run record, task, experiment, manifest, results (`03-run-task-experiment-schemas.md`)
- Blocking condition: implementation authorisation from the owner (not given as of 2026-12-12).

## Allowed mutation scope

- `agentkit/src/eval/**`, `agentkit/test/eval/**`
- Commits on a roadmap feature branch (never `main`, never pushed). No `graphify-out/` in any commit.

## Non-goals

- Writing Jarvis evaluators (T-JQS-2/3/4).
- Deciding visual acceptance.

## Acceptance tests

- Toy task: an out-of-scope edit fails G-H2; a protected-file change fails; an approval change fails.
- Validity mode reports the expected failures at base and passes on a toy reference.
- The evaluator refuses to run while the agent process group is alive.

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
- G-H1…H5 inputs are produced in the run record format.

## Upstream reuse implications

Generic agentkit component in incubation (TOK-UPS-01). It moves upstream only after generic qualification, cross-project qualification (X1) and all nine ADR 0006 extraction-gate conditions (TOK-UPS-04).

## Comments

### Implementation notes (2026-12-12)

- The workspace is compared with the runner's `raw/base-manifest.json`, kept outside the workspace, not with the workspace's own git, which the agent could rewrite.
- The approval, asset-contract, geometry and prototype checks are adapter commands (`--check <name>=<command>`). A gate with no check is recorded `unavailable`, never a pass.
- Open point for the owner: evaluator commands run on the host, not in the sandbox, because they need the fixtures. They run code the agent wrote (the task's tests import it). Running them in a second sandbox with the fixtures bound read-only would close that; it needs a decision before the first real experiment.
- Outside the listed scope: `agentkit/src/cli.ts` (the `eval` dispatch) and `agentkit/src/run/layout.ts` (the run-folder contract the runner and evaluator share).

### Review of 91e401b..15376fc (2026-12-12)

Fixed: evaluator commands, checks and the review packet now run in the consumer's policy sandbox (`--policy`, fixtures read-only, no endpoints, cleared environment), as ADR 0007 requires; `--unsandboxed` must be asked for and is recorded; this closes the open point above. A run still in progress is refused. Changes under index outputs are listed (`index_output_changes`) instead of silently skipped. A missing review packet is noted.

Deferred, by decision: `accepted` with `visual_review: PENDING` stays as the record's encoding (the schema has no pending status); analysis counts it as neither, as the README says. Unavailable gates against an experiment's `applicable_gates` are judged in analysis (T-MET-5). Validity counts any failing command as the expected failure, since the task schema does not say which; the approval, asset-contract, geometry and prototype check names map to the methodology's G-H gates, which are generic, so they stay in agentkit.
