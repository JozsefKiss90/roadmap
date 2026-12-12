# 02: agentkit skeleton and boundary lint

Ticket: T-DET-1
Type: implementation
Status: ready-for-agent
Blocked by: none
Wave: W1 (complete)
Owning repo: roadmap
Spec: spec-deterministic.md §27–28; spec.md §6–7; ADR 0006
Requirements: TOK-ARC-01, TOK-ARC-04, TOK-NFR-02, TOK-NFR-05, DET-ACC-02, MET-NFR-03
Authorisation: implementation not authorised (2026-12-12)
Graph: [ticket-graph.md](../ticket-graph.md)

## Objective

Create `roadmap/agentkit/` as the incubation home for generic mechanisms, with a boundary lint that fails on any import of `.scratch/`, the Jarvis prototype or absolute home paths.

## Deliverables

- `agentkit/` package (TypeScript on the repo's pinned Node; no new runtime) with `README.md`, `schema/`, `src/<component>/` layout for collect, run, preflight, context, verify, patch, batch, trace.
- `agentkit lint-boundary` command and a unit test that plants a forbidden import and expects failure.
- A term check that fails on Jarvis or workstation constants in `agentkit/` (TOK-NFR-05, MET-NFR-03).
- Test entry point that runs offline and without the Jarvis tree (TOK-NFR-02).

## Dependencies and blocking conditions

- No ticket dependency.
- Blocking condition: implementation authorisation from the owner (not given as of 2026-12-12).

## Allowed mutation scope

- `agentkit/**` (new)
- `package.json` scripts entry for agentkit tests only
- Commits on a roadmap feature branch (never `main`, never pushed). No `graphify-out/` in any commit.

## Non-goals

- Any component logic beyond the skeleton.
- A daemon, scheduler or service (TOK-ARC-04).
- New npm dependencies without admission.

## Acceptance tests

- `agentkit lint-boundary` passes on the skeleton and fails on a planted `.scratch/` import, a prototype import and a `/home/` path.
- The term check fails on a planted `jarvis` constant.
- The test suite passes with networking disabled (`unshare -n` or equivalent) and with `.scratch/` absent from a temporary copy.

## Benchmark requirements

None. No model session and no GPU measurement; correctness is shown by the acceptance tests.

## Resource constraints

CPU only. The llama services are neither used nor restarted and the GPU is not touched. No network beyond loopback. RAM within the AI admission policy (≥ 25 GiB free). No package installs: a new dependency needs TOK-SEC-05 admission and owner approval first.

## Evidence destination

Test output in the commit message summary; no run evidence.

## Rollback

`git revert` the ticket's commits. The change is additive, so nothing outside the allowed scope needs restoring.

## Definition of done

- Skeleton, lint and term check committed with passing tests.
- README states the incubation stage (TOK-UPS-01).

## Upstream reuse implications

Generic agentkit component in incubation (TOK-UPS-01). It moves upstream only after generic qualification, cross-project qualification (X1) and all nine ADR 0006 extraction-gate conditions (TOK-UPS-04).
