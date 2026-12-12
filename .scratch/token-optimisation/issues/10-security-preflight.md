# 10: Security and isolation preflight PF: implementation and first record

Ticket: T-TOK-PF
Type: implementation
Status: ready-for-agent
Blocked by: 04, 05
Wave: W1 (complete)
Owning repo: roadmap
Spec: spec.md §19 (TOK-SEC-01/02/07/10/13); spec-methodology.md MET-PRO-10
Requirements: TOK-SEC-01, TOK-SEC-02, TOK-SEC-07, TOK-SEC-10, TOK-SEC-13, MET-PRO-10, OCO-NFR-02, TOK-ACC-04
Experiments: PF
Authorisation: implementation not authorised (2026-12-12)
Graph: [ticket-graph.md](../ticket-graph.md)

## Objective

Implement `agentkit preflight` and produce the first PF record, proving for a test profile that it inherits no unsafe global setting and that isolation holds.

## Deliverables

- `agentkit preflight --profile <dir>` checking TOK-SEC-01 (a)–(g): resolved OpenCode configuration with the winning file shown; denied push and mutation probes; no claude-mem, cloud observer, cloud compaction or cloud agent; only `127.0.0.1` providers; run-local stores and indexes; no external transfer during a canary run.
- Non-inheritance proof (TOK-SEC-10): the global `"permission": "allow"` and any cloud observer are shown absent from the resolved profile config, independent of OPS-1.
- Runs `agentkit isolate selftest` and `agentkit run canary`; records boot id and tool versions (MET-PRO-10).
- `pf.json` record format (schema) and the first record for a minimal test profile.

## Dependencies and blocking conditions

- 04 T-TOK-ISO Benchmark isolation: implement and qualify (Bubblewrap preferred) (`04-benchmark-isolation.md`)
- 05 T-MET-3 Experiment runner: archive clone, isolation, profiles, interleaving, canary (`05-experiment-runner.md`)
- Blocking condition: implementation authorisation from the owner (not given as of 2026-12-12).

## Allowed mutation scope

- `agentkit/src/preflight/**`, `agentkit/schema/pf.schema.json`, tests
- `TO/profiles/pf-test/` (minimal throwaway profile)
- Commits on a roadmap feature branch (never `main`, never pushed). No `graphify-out/` in any commit.

## Non-goals

- Changing global OpenCode or claude-mem settings (AI ticket 18).
- Building the E0 profile (T-OCO-1).

## Acceptance tests

- Each TOK-SEC-01 item has a failing test case (a planted cloud provider, a planted permission allow, a planted claude-mem MCP) that blocks the run.
- A PF record from a different boot is rejected by the runner (MET-PRO-10).
- The first real PF record passes on the test profile.

## Benchmark requirements

None (PF is a gate). The canary run uses the stub endpoint.

## Resource constraints

CPU only. The llama services are neither used nor restarted and the GPU is not touched. No network beyond loopback. RAM within the AI admission policy (≥ 25 GiB free). No package installs: a new dependency needs TOK-SEC-05 admission and owner approval first.

## Evidence destination

`TO/runs/pf-<date>/pf.json` committed with manifest; raw output gitignored.

## Rollback

`git revert` the ticket's commits. The change is additive, so nothing outside the allowed scope needs restoring.

## Definition of done

- PF implemented with failing-case tests.
- First PF record committed and passing.
- G-H7 inputs are available to the evaluator.

## Upstream reuse implications

Generic agentkit component in incubation (TOK-UPS-01). It moves upstream only after generic qualification, cross-project qualification (X1) and all nine ADR 0006 extraction-gate conditions (TOK-UPS-04).
