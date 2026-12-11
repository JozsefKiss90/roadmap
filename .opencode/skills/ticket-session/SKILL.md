---
name: ticket-session
description: Use at the start of any ticket in .scratch/<effort>/issues/. One ticket per session, started from a short brief; how to find code, run checks, review and close.
---

# Ticket session

**Start**
1. If `issues/NN.brief.md` doesn't exist, ask the owner to run `/brief <effort> <NN>` (DeepSeek writes it). Don't read the spec yourself.
2. Read the brief. It's your whole context: goal, acceptance boxes, files with line ranges, commands, rules.
3. For Jarvis: `cd .scratch/agentic-os-observability/prototype && sha256sum -c --quiet ../../jarvis-network-panel-design/original-prototype.sha256` must pass.

**Work**
- Find code with `graphify query "<question>"`, then read the located lines with `sed -n a,bp`. Never read a file over 200 lines whole. Never read files the brief doesn't name without a graphify hit first.
- Edit small. Run checks through `scripts/q` (see the `quiet-run` skill).
- For a check-fix loop, hand it to the `fixer` subagent with the command and the goal. Don't run the loop in this session.
- The same check failing 3 times: stop and escalate. Write what you tried under `## Comments`, then ask the owner to run the ticket with the brief agent's model.

**Finish**
1. All acceptance boxes checked by a command, not by reading.
2. `/review <brief path>`. Fix real findings; list the ones you reject, with a reason.
3. Rerun the sha256 check. Commit on the current branch. Run `graphify update .`.
4. Append to the ticket's `## Comments`: what changed (files), the commands that prove each box, review findings, and the `/ledger` summary.
5. End the session. The next ticket starts fresh.
