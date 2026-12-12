# 05: Experiment runner: archive clone, isolation, profiles, interleaving, canary

Ticket: T-MET-3
Type: implementation
Status: ready-for-agent
Blocked by: 03, 04
Also blocked by: AI ticket 19
Wave: W1 (complete)
Owning repo: roadmap
Spec: spec-methodology.md §6.1, §6.3 (MET-PRO, MET-CON)
Requirements: MET-PRO-01, MET-PRO-02, MET-PRO-04…07, MET-PRO-11, MET-CON-01…03, MET-CON-06, MET-CON-07, TOK-SEC-02, TOK-SEC-07, MET-ACC-02, TOK-NFR-03
Authorisation: implementation not authorised (2026-12-12)
Graph: [ticket-graph.md](../ticket-graph.md)

## Objective

Run one task under one manifest in a fresh isolated clone, repeat and interleave arms, and fail closed on contamination.

## Deliverables

- `agentkit run` (`agentkit/src/run/`): `git archive <base>` into an empty dir + `git init` with one commit (MET-CON-01); per-run indexes built in the clone (MET-CON-02); per-run OpenCode data dir with claude-mem absent (MET-CON-03); prompt and pack scan for fixture strings (MET-CON-06).
- Arm interleaving (ABBA), cache modes cold/warm (MET-PRO-04/05), background-load snapshot (MET-PRO-06), recorded sampling (MET-PRO-07).
- Wall-clock timeout with process-group kill and llama health check after (TOK-SEC-07); failure-aware status (MET-PRO-11).
- Acquires the AI GPU lock (`~/AI/tools/gpu-lock.sh`, INF-38) for each measured run, by configured path.
- Contamination canary `agentkit run canary` (MET-CON-07): plants a solution file outside the clone and expects the run to be marked invalid.

## Dependencies and blocking conditions

- 03 T-MET-1 Schemas: run record, task, experiment, manifest, results (`03-run-task-experiment-schemas.md`)
- 04 T-TOK-ISO Benchmark isolation: implement and qualify (Bubblewrap preferred) (`04-benchmark-isolation.md`)
- AI ticket 19 (AI-19) GPU exclusivity lock helper (`~/AI/.scratch/local-model-setup/issues/19-gpu-exclusivity-lock.md`)
- Blocking condition: implementation authorisation from the owner (not given as of 2026-12-12).

## Allowed mutation scope

- `agentkit/src/run/**`, `agentkit/test/run/**`
- Commits on a roadmap feature branch (never `main`, never pushed). No `graphify-out/` in any commit.

## Non-goals

- Running any experiment.
- Collectors (T-MET-2) or evaluators (T-MET-4).
- Changing the llama service or its profile.

## Acceptance tests

- A toy repo task runs end to end with a stub model endpoint, producing a run directory and exit status.
- The clone has exactly one commit and no remote.
- Canary: a planted solution file outside the clone is unreadable and the canary reports fail-closed (MET-ACC-02).
- A planted fixture string in the prompt invalidates the run before it starts.
- Timeout kills the whole process group (test with a sleeping child).
- The runner refuses to start when the GPU lock is held.

## Benchmark requirements

None. No model session and no GPU measurement; correctness is shown by the acceptance tests. Tests use a stub OpenAI-compatible endpoint.

## Resource constraints

CPU only. The llama services are neither used nor restarted and the GPU is not touched. No network beyond loopback. RAM within the AI admission policy (≥ 25 GiB free). No package installs: a new dependency needs TOK-SEC-05 admission and owner approval first.

## Evidence destination

Test output only; canary output format is defined for PF.

## Rollback

`git revert` the ticket's commits. The change is additive, so nothing outside the allowed scope needs restoring.

## Definition of done

- All tests pass.
- Canary fails closed.
- Runner documented in `agentkit/README.md`.

## Upstream reuse implications

Generic agentkit component in incubation (TOK-UPS-01). It moves upstream only after generic qualification, cross-project qualification (X1) and all nine ADR 0006 extraction-gate conditions (TOK-UPS-04).
