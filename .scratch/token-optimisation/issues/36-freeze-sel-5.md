# 36: DET selection: freeze SEL-5

Ticket: T-DET-11
Type: analysis
Status: needs-triage
Blocked by: 33, 34, 35
Wave: W5 (provisional)
Owning repo: roadmap
Spec: spec.md §9 (SEL-5); spec-deterministic.md DET-ACC-06; TOK-GOV-05
Requirements: DET-ACC-06, TOK-GOV-05
Authorisation: implementation not authorised (2026-12-12)
Graph: [ticket-graph.md](../ticket-graph.md)

> Provisional: assumptions depend on earlier outcomes (SEL-k contents, E0 timing, threshold freeze) and are refined before the ticket is promoted to complete.

## Objective

Combine the E6/E6r/E7/E7h KEEPs into SEL-5, each with its individual contribution established first (TOK-GOV-05).

## Deliverables

- SEL-5 manifest with the contributing GATE references; an extraction-readiness note per KEEP against the ADR 0006 gate.

## Dependencies and blocking conditions

- 33 T-DET-8 Qualify E7 (Profile G) (`33-qualify-e7.md`)
- 34 T-DET-9 Qualify E6 and E6r (Profile F) (`34-qualify-e6-e6r.md`)
- 35 T-DET-10 Qualify E7h (Profile H) (`35-qualify-e7h.md`)
- Blocking condition: implementation authorisation from the owner (not given as of 2026-12-12).

## Allowed mutation scope

- Scope refined at promotion to complete; provisional: `agentkit/**`, `TO/**` as named in the deliverables
- Commits on a roadmap feature branch (never `main`, never pushed). No `graphify-out/` in any commit.

## Non-goals

- Changing Jarvis source or approved asset states outside benchmark clones.
- Global configuration changes.

## Acceptance tests

- SEL-5 contains only KEEP or CONDITIONAL mechanisms (TOK-GOV-03).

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

Extraction-readiness notes feed T-TOK-X1.
