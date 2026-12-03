# 20: Normal form and the spliced body edit

**What to build:** A note edited in Obsidian is brought back into normal form by a command, without anyone typing, and a change made through the engine alters only the text that changed. See the [Markdown Engine spec](../spec-markdown-engine.md), sections "Note schema" (normal form), "Translation" and "Lint" (stories 37, 53).

**Blocked by:** 14, 17, 18

**Status:** ready-for-agent

- [x] Lint reports a note that is not in normal form as a finding: generator keys first, then partner keys, each in the spec's order; lists in the settled style; dates as `YYYY-MM-DD`.
- [x] `normalise <id>` puts one note into normal form by splice, and a second run changes no byte.
- [x] `normalise` with no id lists the notes that are not in normal form and writes nothing.
- [x] After `normalise`, the note's parsed meaning is unchanged and lint no longer reports it.
- [x] A function applies an edit to a note body by splicing only the changed text into the original source.
- [x] A `fast-check` property shows that bytes outside the changed range are identical after a body edit.
- [x] The body edit is a function only; no route and no Jarvis view calls it.

## Comments

**2026-12-02, built by an agent.** Two commits on branch `ticket-20` of the Agentic OS repo, `9ad56c9` and `0344742` (review fixes), merged into `main` (merge `1ff416f`). Not pushed. Two follow-up commits on `main` deal with how ticket 20 meets ticket 19:
- `d0a1fb8` gives the normal-form fixture the move-log line that its hand-set last-move keys now need.
- `0f8f108` makes the `retire` and `presence` tests expect 0 findings, so a note those commands write is checked to be in normal form.

The full suite passes (1348 tests), `npm run normalise` on the committed vault reports every note in normal form, and all seven boxes are met.

Where things are:

- `engine/schema/normal-form.ts`: normal form for each note type. The key order comes from the schemas, generator keys first. It also lists the date keys.
- `engine/translate/normal-form.ts`: `normaliseNote`, built on `spliceFrontmatter`. It moves the fewest keys (the longest run already in order stays put) and rewrites list and date styles. Every value is read back afterwards.
- `engine/translate/body-splice.ts`: `spliceBodyEdit(source, body)` keeps the text the old and new body share at both ends and splices in only the middle. It reads the result back. It refuses a body that would start with `---`, because that line would read as frontmatter. The `fast-check` property is in `tests/body-splice.test.ts`. No route or view calls it.
- `engine/commands/normalise.ts`: `normalise [<id>]`. Lint's new finding is `checkNormalForm` in `lint.ts`.

Open points:

1. **Duplicated helpers (review nit, deferred until after the merge):**
   - `normalise.ts` rebuilds lint's folder-to-kind list and runs the schema again itself.
   - A `DATE` pattern appears in both `normal-form.ts` and `promote.ts`.
2. **Listing differs from lint:** `normalise` with no id does not skip the notes that generate's check mode skips, so its list can differ from lint's in a broken vault.
3. **Comments dropped:** when a list is rewritten, a comment on its key line, or after any item but the last, is lost. The README says so.
