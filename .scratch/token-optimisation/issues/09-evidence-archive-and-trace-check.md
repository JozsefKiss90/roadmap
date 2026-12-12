# 09: Evidence manifests, retention, archive, recovery and trace-check

Ticket: T-TOK-EVD
Type: implementation
Status: done
Blocked by: 03
Wave: W1 (complete)
Owning repo: roadmap
Spec: spec.md §24 (TOK-EVD), §6 (TOK-GOV-09)
Requirements: TOK-EVD-01…08, TOK-GOV-09
Authorisation: authorised by the owner (`/implement` of tickets 08–10, 2026-12-12)
Result: `agentkit evidence manifest|verify|archive|retain|scan` and `agentkit trace-check` implemented with 12 passing tests; the recovery drill passed; `npm run trace-check` gives 224 defined, 0 missing, 0 undefined. The owner reviewed and approved `~/evidence-archive/token-optimisation/POLICY.md` and its backup target, an owner-held encrypted external drive (2026-12-12).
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

## Comments

### Implementation notes (2026-12-12)

- The archive is at `~/evidence-archive/token-optimisation/` (mode 0700) with the four class folders, `POLICY.md`, `DRILL.md` and `integrity.log`. `POLICY.md` is a draft for the owner: it proposes an owner-held encrypted external drive, copied with `rsync --checksum` after each archive write and at least monthly. No backup was configured (non-goal).
- Recovery drill on a synthetic run (`screening/drill-synthetic-2026-12-12/`): archived and verified OK; one byte of the archived `raw/agent.log` corrupted, and `verify` reported `changed raw/agent.log` (MISMATCH logged); the byte restored from the source run and verified OK (`DRILL.md`). Three lines in `integrity.log`.
- The scan's scope and allow list are the roadmap's data, in `TO/evidence.json`; `npm run evidence:scan` checks staged files. No git hook was installed, as `.git/hooks` is the owner's.
- Retention needs an outcomes file (`--outcomes`), because a results file carries no date; it only acts on screening runs and only with `--apply`. Nothing was deleted.
- `trace-check`: the INF family is defined in the inference repository's spec, so `--external INF` skips it. Open questions (`DET-Q1`) and suite names are not requirements, by design. An undefined ID planted in a copy of `traceability.md` (a TOK-SEC number past the last one defined) fails with its file and line. `npm run trace-check` also checks every ID the tickets cite.
- Outside the listed scope: `agentkit/src/cli.ts` (`evidence`, `trace-check`), the root `package.json` (`trace-check` and `evidence:scan` scripts), `TO/evidence.json`, `TO/runs/RETENTION.md` (header only), the READMEs, and the consistency-check note in `traceability.md` §8.

### Review of 7cff4d1..c705e31 (2026-12-12)

Fixed: `npm run trace-check` now also checks every ID the tickets cite (TOK-GOV-09), and `--cite`, `--defs`, `--prefix` and `--external` take several values as the usage says; the integrity log is created owner-only (0600), and the existing one was set to 0600; the drill note above now matches `DRILL.md`.

Deferred, for the owner or a later ticket: the scan runs before a commit only when called (`npm run evidence:scan`), because installing a git hook is the owner's choice (TOK-EVD-03); a mismatch is reported in `integrity.log` and by exit status, and reporting it in an experiment's GATE file waits for the gate generator (T-MET-4, ticket 11) (TOK-EVD-06).
