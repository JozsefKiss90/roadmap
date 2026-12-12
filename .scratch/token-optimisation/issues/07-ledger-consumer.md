# 07: Consume the AI token-ledger JSON through a configured path

Ticket: T-TOK-LEDGER
Type: implementation
Status: ready-for-human
Blocked by: 02
Also blocked by: AI ticket 11
Wave: W1 (complete)
Owning repo: roadmap
Spec: spec.md §6 (TOK-ARC-05); AI SPEC INF-11
Requirements: TOK-ARC-05, INF-11, TOK-ARC-03
Authorisation: authorised by the owner (`/implement` of tickets 05–07, 2026-12-12)
Result: `agentkit/src/collect/ledger.ts`, `agentkit ledger path|read`, `TO/config.json` and the `/ledger` command's configured path are in place; 6 contract tests pass against a fixture written from INF-10 (2026-12-12). Still open: AI ticket 11's consumer check, which needs the real `--json` output.
Graph: [ticket-graph.md](../ticket-graph.md)

## Objective

Replace the `/ledger` command's hard-coded `~/AI/tools/token-ledger.py` with a configured path, and give agentkit a ledger reader that records the AI commit.

## Deliverables

- `agentkit/src/collect/ledger.ts`: runs the configured ledger command with `--json`, validates `ledger_format`, records the AI repo commit.
- Configuration key (environment or `TO/config.json`) for the ledger path; `/ledger` command updated to use it.
- Contract test against a recorded JSON fixture.

## Dependencies and blocking conditions

- AI ticket 11 (AI-11) Token-ledger JSON output (`~/AI/.scratch/local-model-setup/issues/11-token-ledger-json.md`)
- 02 T-DET-1 agentkit skeleton and boundary lint (`02-agentkit-skeleton-and-boundary-lint.md`)
- Blocking condition: implementation authorisation from the owner (not given as of 2026-12-12).

## Allowed mutation scope

- `agentkit/src/collect/ledger*`, `agentkit/test/collect/**`
- the roadmap `/ledger` command file
- `TO/config.json` (new, no secrets)
- Commits on a roadmap feature branch (never `main`, never pushed). No `graphify-out/` in any commit.

## Non-goals

- Changing the AI ledger (AI ticket 11).
- Reading anything else under `~/AI`.

## Acceptance tests

- Fixture JSON parses; an unknown `ledger_format` major version fails closed.
- `/ledger` works with the configured path and fails with a clear message when it is unset.

## Benchmark requirements

None. No model session and no GPU measurement; correctness is shown by the acceptance tests.

## Resource constraints

CPU only. The llama services are neither used nor restarted and the GPU is not touched. No network beyond loopback. RAM within the AI admission policy (≥ 25 GiB free). No package installs: a new dependency needs TOK-SEC-05 admission and owner approval first.

## Evidence destination

Test output only.

## Rollback

`git revert` the ticket's commits. The change is additive, so nothing outside the allowed scope needs restoring. The `/ledger` command reverts to its previous path.

## Definition of done

- Consumer and contract test committed.
- AI ticket 11's consumer check is satisfied.

## Upstream reuse implications

Generic agentkit component in incubation (TOK-UPS-01). It moves upstream only after generic qualification, cross-project qualification (X1) and all nine ADR 0006 extraction-gate conditions (TOK-UPS-04).

## Comments

### Implementation notes (2026-12-12)

- AI-11 is still open, so the contract fixture `agentkit/test/collect/fixtures/ledger-v1.jsonl` is written from the INF-10 field list, not recorded. The reader accepts JSON lines or a JSON array, because INF-10 says "one object per request" without fixing the framing. Replace the fixture with a recorded output when AI-11 ships, then close this ticket.
- Resolution order: `TOKEN_LEDGER`, then `ledger.command` in the config (`TO/config.json` for `/ledger`, or `TOKEN_LEDGER_CONFIG`). `${HOME}` at the start of the value is expanded.
- Outside the listed scope: `agentkit/src/cli.ts` (the `ledger` dispatch) and the agentkit READMEs.

### Review of 91e401b..15376fc (2026-12-12)

Fixed: `/ledger` now prints the ledger repository's commit with the summary (TOK-ARC-05); the single supported format major is a constant, not a list.

Deferred, by decision: none.
