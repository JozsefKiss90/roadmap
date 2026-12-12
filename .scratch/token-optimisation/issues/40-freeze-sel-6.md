# 40: Freeze SEL-6

Ticket: T-OCO-11
Type: analysis
Status: needs-triage
Blocked by: 39, 38
Wave: W5 (provisional)
Owning repo: roadmap
Spec: spec.md §9 (SEL-6); TOK-GOV-05
Requirements: TOK-GOV-05, OCO-ACC-02
Authorisation: implementation not authorised (2026-12-12)
Graph: [ticket-graph.md](../ticket-graph.md)

> Provisional: assumptions depend on earlier outcomes (SEL-k contents, E0 timing, threshold freeze) and are refined before the ticket is promoted to complete.

## Objective

Combine the E7i and E8* KEEPs into SEL-6 and confirm every OCO experiment has its GATE (OCO-ACC-02).

## Deliverables

- SEL-6 manifest; OCO-ACC-02 checklist.

## Dependencies and blocking conditions

- 39 T-OCO-8 Run E8, E8t, E8m, E8c (output and loop controls) (`39-run-e8.md`)
- 38 T-RES-2 Qualify E7i (Profile I) (`38-qualify-e7i.md`)
- Blocking condition: implementation authorisation from the owner (not given as of 2026-12-12).

## Allowed mutation scope

- Scope refined at promotion to complete; provisional: `agentkit/**`, `TO/**` as named in the deliverables
- Commits on a roadmap feature branch (never `main`, never pushed). No `graphify-out/` in any commit.

## Non-goals

- Changing Jarvis source or approved asset states outside benchmark clones.
- Global configuration changes.

## Acceptance tests

- SEL-6 contains only KEEP or CONDITIONAL mechanisms; every OCO experiment has a GATE or a recorded DEFER.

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
- Component README updated.

## Upstream reuse implications

None.
