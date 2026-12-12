# 17: C tasks C01–C03: pin, held-out evaluators, fixtures (C04 deferred)

Ticket: T-JQS-4
Type: implementation
Status: ready-for-agent
Blocked by: 13, 06
Wave: W2 (complete)
Owning repo: roadmap
Spec: spec-jarvis-suite.md §6.4, JQS-11
Requirements: JQS-11, JQS-ACC-01
Tasks: C01, C02, C03, C04 (deferred)
Authorisation: implementation not authorised (2026-12-12)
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
