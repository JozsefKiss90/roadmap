# 18: Promote a tool

**What to build:** A partner promotes a tool from catalogued to implemented with one command and never types frontmatter. The move is written to the tool note and to the move log, and the partner commits. See the [Markdown Engine spec](../spec-markdown-engine.md), sections "Note schema", "Translation" (frontmatter splice) and "Moves" (stories 18–20, 23–25).

**Blocked by:** 15

**Status:** ready-for-agent

- [x] `promote <id>` takes the evidence, the invoke call as a list of arguments, the attestation of real use and, for a standing tool, a probe or a declared activity.
- [x] It writes `status`, `evidence`, `invoke`, `usable_by`, `usable_on`, the last-move keys and the probe or declared activity to the note, in normal-form position.
- [x] Frontmatter is changed by splicing into the original string with the `yaml` package's document mode; every byte outside the changed keys is identical afterwards. Adding a first list item, removing a key and inserting a key each have a tested splice rule.
- [x] It appends one line to the move log: date, wikilink to the tool, from and to, partner handle and evidence.
- [x] The partner is named by a handle from the partner list, matched on the git author email. An identity not on the list is refused.
- [x] Presence is derived from the kind family by the table beside the schemas, with the three kinds that are always standing.
- [x] An implemented standing tool has exactly one of a probe and a declared activity; both or neither is refused.
- [x] A missing or malformed value is refused with the key named, and nothing is written.
- [x] `promote` checks the shape of what it is given and does not run the findable, available and invokable checks.
- [x] `promote` does not commit.
- [x] Command tests use a fixture vault inside a temp git repo.

## Comments

**2026-12-02, built by an agent.** Two commits on branch `ticket-18-promote` of the Agentic OS repo (worktree `/home/jozsef/Code/agentic-os-t18`), `b3d1d1f` and `467ce06` (review fixes), not merged and not pushed. `npx tsc --noEmit` and the full `npx vitest run` pass (1208 tests, 3 corpus tests skipped). All eleven boxes are met, and a test checks each one.

Where things are:

- `engine/commands/promote.ts`: the command. It reads and checks everything before the first byte is written. `engine/cli.ts` gains one import and one map entry, and `package.json` gains one `promote` script, so the merge with ticket 17 stays small.
- `engine/translate/frontmatter-splice.ts`: the splice, with its three rules (replace, remove, insert) and a read-back check of the result.
- `engine/write-files.ts`: writes the note and the log all or none. Each file is staged under a temporary name, and every file it replaces is copied aside first. If a later rename fails, the files already renamed are put back.
- `engine/git.ts`: the git helper, moved unchanged out of `sync-matrix.ts`.
- `engine/schema/presence.ts`: the presence table. `engine/schema/partners.ts` and `partners.json` hold the partner list.
- `engine/read/kind-families.ts`, `move-log.ts` and `partners.ts`: the new reads.
- Tests:
  - `tests/promote.test.ts` covers the command, using `tests/fixture-git-vault.ts`, a vault committed in a temp git repo.
  - `tests/write-files.test.ts` covers the rollback.
  - `tests/frontmatter-splice.property.test.ts` checks the spec's splice property: with fast-check, random notes (comment lines, block lists, LF or CRLF) and random replacements, removals and insertions, every byte outside the changed keys stays the same.

What the boxes do not say, and how I read them:

- **The command line.** `promote <id> --evidence <pointer> --attest [--probe <probe> | --active-declared yes|no] -- <call…>`. Everything after `--` is the `invoke` list, one argument per word. `--attest` is the attestation: it writes `usable_by` (the handle) and `usable_on` (today). Exit codes: 0 when written, 1 when refused, 2 when called wrongly. A value flag followed by another flag counts as a missing value, since no valid value starts with `--`.
- **Today** is local time. `AGENTIC_OS_TODAY` names the day in tests.
- **Insert position.** A new key goes on the line after the last key in the file that comes before it in normal-form order. In a note whose keys were reordered by hand, the new key therefore lands after every key that should precede it.
- **Line endings.** New text takes the line ending of the note's first line, so a CRLF note stays CRLF.
- **A stale activity key.** A standing tool keeps exactly one of `probe` and `active_declared`. If the note holds the one the partner did not give, `promote` removes it and says so on stdout.
- **A retired tool** is refused, with the message that promoting a retired tool again is not supported yet. Re-promotion is ticket 19's box.
- **Move log line:** `- <date> · [[<id>|<name>]] · catalogued → implemented · <handle> · <evidence>`. The evidence goes in a code span long enough to hold any backticks. A new log starts with `# Move log`.
- **Unreadable inputs** are refused with "Nothing was written." instead of a stack trace. This covers a vocabulary whose `kind` map cannot be read and a `log.md` that is a folder.

Review findings I did not act on, and why:

- **`log.md` is not a byte fixed point of the round trip.** The serialiser moves a wikilink inside a list item onto its own line, as ticket 16 found. The log keeps its meaning and settles after one pass. This does not reach ticket 17: the spec defines normal form on frontmatter keys, list style and dates, and the normal-form check is ticket 20, not 17. A log line that starts with the wikilink is split the same way, so changing the line format does not help. The fix belongs to ticket 20's serialiser work.
- **`cli.ts` order.** The `promote` entry stays after `sync-matrix` rather than in alphabetical order, to keep the merge with ticket 17 trivial.

Open points for the owner:

1. **`partners.json` ships empty**, so nobody can promote until a partner adds their handle and email.
2. **`active_declared` is written as quoted `"yes"`/`"no"`**, but Obsidian's checkbox property writes `true`/`false`. The schema is add-only, so this needs settling before the first real promotion.
3. **The union merge for `log.md`** (`.gitattributes` `merge=union`) is not set up yet. That is ticket 19's box.
4. **`log.md` and the round trip**: see above. Ticket 20 should either make list items with wikilinks byte fixed points or leave the log out of any byte check.
