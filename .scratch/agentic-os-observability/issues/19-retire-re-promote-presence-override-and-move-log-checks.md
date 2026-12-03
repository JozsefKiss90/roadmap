# 19: Retire, re-promote, the presence override and the move-log checks

**What to build:** A partner retires a tool with a reason, promotes a retired tool again and overrides a tool's derived presence, all by command. Lint keeps the move log append-only and in step with the notes. See the [Markdown Engine spec](../spec-markdown-engine.md), sections "Moves" and "Lint" (stories 21, 22, 26–29, 36).

**Blocked by:** 17, 18

**Status:** ready-for-agent

- [x] `retire <id>` takes a reason and an optional replacing tool, moves an implemented tool to retired, writes the keys by splice and appends one move log line.
- [x] `replaced_by` must be the id of an existing tool other than the note's own.
- [x] `promote` moves a retired tool to implemented. No command returns a tool to catalogued, and a move not allowed from the tool's status is refused.
- [x] A command sets or clears the `presence` override on a tool note by splice.
- [x] The move log has a union merge: two branches that each add a move merge without a conflict.
- [x] Lint error: a move log line that existed at the merge base was changed or removed.
- [x] Lint error: a note's last-move keys disagree with its last line in the move log.
- [x] Lint finding: a move whose commit author does not map to its handle on the partner list.
- [x] Lint finding: a probe or declared activity on a triggered tool.
- [x] Command tests cover each refusal and each lint check, in a temp git repo.

## Comments

**2026-12-02, built by an agent.** Two commits on branch `ticket-19` of the Agentic OS repo, `2b09ce5` and `92f095e` (review fixes), merged into `main` together with tickets 20 and 21 (merge `49d6d93`; `main` is now `0f8f108`). Not pushed. After the merge, `npx tsc --noEmit` and the full `npx vitest run` pass (1348 tests, 3 corpus tests skipped). Lint on the committed vault gives 0 errors, 1 finding (the `agent-reach-2` alias) and 162 to do. All ten boxes are met, and a test checks each one.

Where things are:

- `engine/commands/move.ts`: what `promote`, `retire` and `presence` share (flags, partner handle, finding the note, effective presence, splice with a schema check, all-or-none write). It was taken out of `promote.ts`.
- `engine/commands/retire.ts`, `engine/commands/presence.ts`: the two new commands. `promote.ts` now also moves retired to implemented, records `moved_from: retired` and removes `retired_reason` and `replaced_by`.
- `engine/note/move-log.ts`: writes a log line, the reason or evidence in a code span. `engine/read/move-log.ts`: parses the log, reads it at a commit, and blames each line.
- `engine/commands/lint-moves.ts`: the append-only, last-move, `replaced_by`, commit-author and triggered-activity checks. `lint` takes `--base <ref>` (default: HEAD).
- `.gitattributes`: `vault/log.md merge=union`. CI checks out full history and lints against `origin/<base_ref>` on a pull request, and against `github.event.before` on a push.

Decisions the ticket left open:

- `replaced_by` must name a tool note in the vault, matched without regard to case. Notes that are catalogued or awaiting prune are not refused (review nit, rejected).
- `presence` refuses an author who is not on the partner list, as the moves do. Making a tool triggered removes its probe or declared activity and says so.
- Last-move keys with no log line, and a list item in the log that does not read as a move, are errors too.
- Unreadable partner list: one finding saying the commit authors were not checked. Unreadable kind map: only notes with a `presence` override are judged, and a finding says so.
- The move log's own body (feature list, wikilinks) is still not linted.
