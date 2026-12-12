# 46: Adopt KEEPs into the repo config; fix C-1 comments

Ticket: T-OCO-9
Type: implementation
Status: needs-triage
Blocked by: 44
Wave: W6 (provisional)
Owning repo: roadmap
Spec: spec-opencode.md OCO-ACC-03; spec.md TOK-ACC-05
Requirements: OCO-ACC-03, TOK-ACC-05
Authorisation: implementation not authorised (2026-12-12)
Graph: [ticket-graph.md](../ticket-graph.md)

> Provisional: assumptions depend on earlier outcomes (SEL-k contents, E0 timing, threshold freeze) and are refined before the ticket is promoted to complete.

## Objective

Adopt each qualified KEEP into `.opencode/` or `AGENTS.md`, one commit each with an exercised revert path.

## Deliverables

- One adoption commit per KEEP; a revert exercise per KEEP recorded (TOK-ACC-05).

## Dependencies and blocking conditions

- 44 T-TOK-E11 Freeze SEL-final and run E11 (integrated) on JQS-Q plus N08 (`44-run-e11-integrated.md`)
- Blocking condition: implementation authorisation from the owner (not given as of 2026-12-12).

## Allowed mutation scope

- Scope refined at promotion to complete; provisional: `agentkit/**`, `TO/**` as named in the deliverables
- Commits on a roadmap feature branch (never `main`, never pushed). No `graphify-out/` in any commit.

## Non-goals

- Changing Jarvis source or approved asset states outside benchmark clones.
- Global configuration changes.
- Adopting anything without a KEEP or CONDITIONAL GATE.

## Acceptance tests

- Each adoption commit reverts cleanly and PF still passes after revert.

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

Adopted tools get matrix rows (T-TOK-UPS).
