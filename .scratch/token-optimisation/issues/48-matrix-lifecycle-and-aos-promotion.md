# 48: Matrix rows, tool lifecycle and the AOS promotion packet

Ticket: T-TOK-UPS
Type: implementation
Status: needs-triage
Blocked by: 45, 46
Wave: W7 (provisional)
Owning repo: roadmap
Spec: spec.md TOK-UPS-05…08
Requirements: TOK-UPS-05…08
Authorisation: implementation not authorised (2026-12-12)
Graph: [ticket-graph.md](../ticket-graph.md)

> Provisional: assumptions depend on earlier outcomes (SEL-k contents, E0 timing, threshold freeze) and are refined before the ticket is promoted to complete.

## Objective

Record every adopted tool and extracted component in the matrix and prepare the Agentic OS promotion packet with GATE evidence links.

## Deliverables

- Matrix rows; a promotion packet (`promote --evidence url:<GATE at pinned commit>` commands, not executed without a registered partner).

## Dependencies and blocking conditions

- 45 T-TOK-X1 X1 cross-project validation and extraction-gate reviews (`45-cross-project-x1.md`)
- 46 T-OCO-9 Adopt KEEPs into the repo config; fix C-1 comments (`46-adopt-keeps.md`)
- Blocking condition: A partner registered in Agentic OS `engine/schema/partners.json` (B-2).
- Blocking condition: The AOS branch state resolved (TOK-UPS-07).
- Blocking condition: implementation authorisation from the owner (not given as of 2026-12-12).

## Allowed mutation scope

- Scope refined at promotion to complete; provisional: `agentkit/**`, `TO/**` as named in the deliverables
- Commits on a roadmap feature branch (never `main`, never pushed). No `graphify-out/` in any commit.

## Non-goals

- Changing Jarvis source or approved asset states outside benchmark clones.
- Global configuration changes.
- Any Agentic OS schema, status or runtime change (TOK-UPS-08).
- Running `retire` because of an experimental REJECT.

## Acceptance tests

- `sync-matrix` dry run from a clean roadmap commit succeeds.
- Every evidence URL resolves to a committed GATE at a pinned commit.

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

This is the upstream promotion step itself.
