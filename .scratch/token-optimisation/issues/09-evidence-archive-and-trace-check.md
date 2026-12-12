# 09: Evidence manifests, retention, archive, recovery and trace-check

Ticket: T-TOK-EVD
Type: implementation
Status: ready-for-agent
Blocked by: 03
Wave: W1 (complete)
Owning repo: roadmap
Spec: spec.md §24 (TOK-EVD), §6 (TOK-GOV-09)
Requirements: TOK-EVD-01…08, TOK-GOV-09
Authorisation: implementation not authorised (2026-12-12)
Graph: [ticket-graph.md](../ticket-graph.md)

## Objective

Make the evidence rules executable: gitignored raw folders, committed manifests, a pre-commit allow-list scan, retention, the approved long-term archive and a requirement trace-check.

## Deliverables

- `.gitignore` entry for `TO/runs/*/raw/`; `agentkit evidence manifest|verify|archive|retain` commands.
- Pre-commit allow-list scan for `TO/runs` and `TO/experiments` rejecting secrets, home-path dumps, prompt or session text (TOK-EVD-03).
- `~/evidence-archive/token-optimisation/` with `screening/`, `qualification/`, `integrated/`, `cross-project/` and `POLICY.md` (access 0700, backup target and schedule, encryption, restore test, retention per class, periodic integrity re-hash, deletion rules) (TOK-EVD-07/08).
- `TO/runs/RETENTION.md` deletion log; a recovery drill on a synthetic run (TOK-EVD-06).
- `agentkit trace-check` replacing the one-off script (TOK-GOV-09).

## Dependencies and blocking conditions

- 03 T-MET-1 Schemas: run record, task, experiment, manifest, results (`03-run-task-experiment-schemas.md`)
- Blocking condition: implementation authorisation from the owner (not given as of 2026-12-12).

## Allowed mutation scope

- `agentkit/src/evidence/**`, `agentkit/src/trace/**`, tests
- `TO/.gitignore` or repo `.gitignore` (one entry)
- `~/evidence-archive/token-optimisation/` (new directory outside every repository)
- Commits on a roadmap feature branch (never `main`, never pushed). No `graphify-out/` in any commit.

## Non-goals

- Choosing or configuring an off-machine backup service; `POLICY.md` names the target and the owner approves it.
- Deleting any existing evidence.

## Acceptance tests

- A planted secret, a `/home/` dump and a session-text file are each rejected by the scan.
- Archive a synthetic run, re-hash it, corrupt one byte, and see the mismatch reported.
- `agentkit trace-check` reports 0 missing and 0 undefined IDs on the current specs, and fails on a planted undefined ID.

## Benchmark requirements

None. No model session and no GPU measurement; correctness is shown by the acceptance tests.

## Resource constraints

CPU only. The llama services are neither used nor restarted and the GPU is not touched. No network beyond loopback. RAM within the AI admission policy (≥ 25 GiB free). No package installs: a new dependency needs TOK-SEC-05 admission and owner approval first.

## Evidence destination

Recovery drill output summarised in the ticket comments; synthetic data only.

## Rollback

`git revert` the ticket's commits. The change is additive, so nothing outside the allowed scope needs restoring. The archive directory is empty apart from POLICY.md and the drill, and can be removed.

## Definition of done

- Commands, scan and trace-check committed with passing tests.
- `POLICY.md` present and reviewed by the owner.
- Recovery drill passed.

## Upstream reuse implications

Generic agentkit component in incubation (TOK-UPS-01). It moves upstream only after generic qualification, cross-project qualification (X1) and all nine ADR 0006 extraction-gate conditions (TOK-UPS-04). The trace-check and manifest format are generic; the archive path is workstation data.
