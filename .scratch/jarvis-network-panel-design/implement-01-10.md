# Implementation prompt: Jarvis network panel tickets 01 to 10

You are the orchestrator for tickets 01 to 10 of the Galaxy Centre and Network Panel effort, in the roadmap repo at `/home/jozsef/Code/roadmap`. Implement them in dependency order. Tickets whose blockers are all done run in parallel, each in its own subagent. Stop and report back when everything is complete, or earlier when the rate limit stop rule below fires.

## Read first

- The spec: `.scratch/jarvis-network-panel-design/spec.md`
- The tickets: `.scratch/jarvis-network-panel-design/issues/01-*.md` to `10-*.md`
- The repo rules: `CLAUDE.md` (graphify first: run `graphify query` before grepping or reading source, and put that rule in every subagent prompt), `docs/agents/issue-tracker.md`, `docs/agents/design-loop.md`, `GLOSSARY.md`, and ADR 0005 under `docs/adr/`
- Prior art the tickets point to: the obsidian asset page, capture scripts and verify script in `framework-map/prototypes/obelisk-r3f/`, and the Jarvis layout prototype and its build in `.scratch/agentic-os-observability/prototype/`

## Hard rules

- Never modify `jarvis-layout.prototype.html`, `jarvis-layout.original.html`, or the existing prototype's sources and build in `.scratch/agentic-os-observability/prototype/`. Record their checksums before you start, and check them again at the end.
- New code for this effort lives in a new folder: `.scratch/jarvis-network-panel-design/prototype/`.
- Colours are named only in the shared look. Asset factories have no React and no DOM imports.
- Tests check measured facts (ready signal, scene-graph queries through the test hook, boxes, console output), never pixels.
- Only the owner can set an asset to `approved`. Agents leave each asset at `in review`.
- Work on a new integration branch `jarvis-panel-01-10`, cut from the current branch. Give each parallel subagent its own git worktree (`isolation: "worktree"`), and merge its branch into the integration branch once its ticket is done. Commit as you go. Never push, never open a pull request, never touch `main`.
- After code changes, run `graphify update .`

## Waves

The blocking edges among tickets 01 to 10 give three waves. Start a wave only when every ticket it depends on is merged into the integration branch and its checks pass.

| Wave | Tickets, in parallel | Blocked by |
|---|---|---|
| 1 | 01 asset pipeline tracer bullet, 02 layout maths additions | none |
| 2 | 03 direction pass (needs 01), 04 meta prototype shell (needs 01, 02) | wave 1 |
| 3 | 05 L0 void, 06 L1 atmosphere, 07 L2 ground, 08 L3 rings and centre, 09 L4 cartouches, 10 tool star and statuses | 03, 04 (06 to 10 also need 02) |

If one ticket in a wave finishes early, start any next-wave ticket whose own blockers are already done. Don't wait for the whole wave. In wave 3, these tickets touch shared files: the registry, the shared look and the meta prototype's composition list. Tell each subagent to keep its edits to those files small and additive, so the merges stay simple. Resolve conflicts yourself as you merge.

## Each subagent's brief

Give each subagent:

1. Its ticket file path and the spec path, and the instruction to read both in full.
2. The graphify-first rule and the hard rules above.
3. For wave 2 and wave 3, a short note of what earlier waves produced: the asset contract, the registry shape, the shared-look module, the test hook, the capture and check commands. Take these from earlier subagents' reports, not from guesses.
4. Its definition of done:
   - every acceptance criterion in the ticket is met;
   - its checks run and pass;
   - captures are saved;
   - it has committed on its worktree branch.
   It reports back what it built, the commands that verify it, the commit hashes, and any criterion it could not meet, with the reason.

## Closing a ticket

After a ticket's branch is merged and its checks pass on the integration branch:

- append a `## Comments` entry to the ticket file. Say what was built, how to run its prototype and checks, and which assets are waiting for the owner's approval;
- set `Status: resolved`.

If a criterion can't be met, leave the status as it is, explain why in the comment, and carry on with tickets that don't depend on it.

## Rate limit stop rule

Watch your usage throughout. Stop at the first of these:

- the reported rate-limit or usage level reaches 95% or more;
- a usage-limit warning appears;
- a subagent fails because of the rate limit.

Then:

1. stop starting new subagents;
2. let running subagents finish or stop them cleanly, and commit any finished work;
3. report back using the format below, marked **PAUSED AT RATE LIMIT**, with the exact point to resume from.

## Report back

When all ten are done, or on a rate-limit pause, end with this report:

- **State:** COMPLETE or PAUSED AT RATE LIMIT
- **Branch:** the integration branch and its head commit
- **Per ticket (01 to 10):** resolved, in progress, or not started; and for each resolved ticket, how to open its prototype and run its checks
- **Waiting on the owner:** every asset at `in review`, with the path to its captures
- **Unmet criteria and open problems:** with reasons
- **Original prototype check:** confirm the checksums are unchanged
- **Resume from:** the next tickets on the frontier, if paused
