# 15: Tool notes generated from the snapshot

**What to build:** Every tool in the matrix snapshot has a tool note in the vault from the first generator run, and running the generator again is safe. See the [Markdown Engine spec](../spec-markdown-engine.md), sections "Vault layout", "Note schema", "Note bodies and links" and "Generator" (stories 6, 8, 10–12, 15, 16).

**Blocked by:** 12, 13

**Status:** ready-for-agent

- [x] One zod schema declares the tool note: the generator-owned keys and the partner-owned keys, in the spec's order, flat, with an unknown key rejected.
- [x] Every read of the snapshot or the vault goes through one read module.
- [x] `generate` creates one note per tool under the tools folder, named by the immutable matrix id, with `status: catalogued` and one generated block between the two fence comments.
- [x] The generated block holds the heading, the capability sentence and the repository link. Wikilinks to other notes come in ticket 16.
- [x] `generate` validates the snapshot with the same rules the roadmap repo's graph generator applies, and writes nothing if validation fails.
- [x] On a second run no byte changes.
- [x] Bytes outside the generator's keys and its block survive a run unchanged, including a partner key and body text added by hand. `status` is written once and never touched again.
- [x] A renamed tool changes `name` and `aliases` only; the file does not move.
- [x] `generate` never deletes a note and never edits a tool note whose id is missing from the snapshot.
- [x] `generate --check` lists every note and key it would change and writes nothing.
- [x] Output is in normal form, with lists in the style ticket 12 settled.
- [x] Command tests use a fixture snapshot and vault in a temp folder.

## Comments

**2026-12-02, built by an agent.** The work is on branch `ticket-15` of the Agentic OS repo (three commits on top of `76e0e45`), not merged and not pushed. `npm run typecheck` and the full `npm test` (96 tests) pass. All twelve boxes are met and each is checked by a test.

Where things are:

- `engine/schema/tool-note.ts`: the zod schema, the two key lists and the two fence comments.
- `engine/read/`: the read module. It now also gives the parsed, validated matrix (`readMatrix`) and the vault's tool notes (`readToolNoteFiles`, `parseNote`, `findGeneratedBlock`). `sync-matrix` read snapshot files directly in one place; that read moved into the read module. A test fails if any engine file outside `engine/read/` reads a file or lists a folder.
- `engine/commands/generate.ts` and `engine/note/tool-note.ts`: the command and the text it writes.
- New dependency: `yaml` 2.9.1, pinned.

What the boxes do not say, and how it was read:

- **The same rules.** The checks of `generate_graph.py` (`read_rows`, `read_json`, `build_graph`) are ported one for one, with that file's bad-input tests. The tool state guard of roadmap commit `4bf0c19` is not ported: it protects the roadmap repo, and its counterpart here is the second refusal of `sync-matrix` (ticket 21). The graph validator in `framework-map/` is a separate step and is not ported either, so a tool that names a need that does not exist passes, as it does in the Python generator.
- **Values are plain ids.** `used_by` holds role codes (`A`, `D`, `M`, `T`), as the graph does. `kind` and `decision_class` have no ids, so they hold the matrix text.
- **An empty list** is written `needs: []`. Block style has no form for it.
- **Quoting.** A value is quoted when a YAML 1.1 or 1.2 reader could take it for something other than text, or when it has a character outside letters, digits, space and `_ . / ( ) + -`. In the real snapshot that is names such as `/clear` and `W&B Weave`, and the id `e5`.
- **The block** is the start comment, `# name`, the capability sentence, `Repository: [owner/name](https://github.com/owner/name)` when the tool has a repository (351 of 842 have none), and the end comment, with one blank line between each.
- **Skipped notes.** Story 13 is not in this ticket, but the generator needed a safe answer for a note it cannot read. It skips a note with no frontmatter, invalid YAML, or anything other than one pair of fence comments in order, names it on stderr, writes the rest and exits with 1.
- **A note whose id is not in the snapshot** is listed in the report and left as it is.

Open points for the owner:

1. **No vault is committed.** The ticket does not ask for one. `npm run generate` writes 842 notes from the committed snapshot; a test does the same in a temp folder on every run. Say if the first vault should be committed now or after ticket 16 adds the wikilinks.
2. **`generate --check` exits with 0** when it would change something. Exit 1 on pending changes would suit CI but conflicts with "1 means the run refused".
3. **Markdown escaping is the generator's own for now.** Matrix text is escaped by a small function so that it reads as text and uses nothing the closed feature list rejects. Ticket 14's serialiser may escape differently (for example an underscore inside a word). When 14 lands, check that a generated note is a fixed point of it and align one to the other.
4. **Fence comments are found by comparing lines**, because the engine's markdown tree is ticket 14's. A fence comment written inside fenced code counts as a real one, and such a note is skipped as damaged. Move this to the tree walk after ticket 14.
5. **Keys are not reordered.** In a note where a person shuffled the generator's keys, the generator fixes values in place and inserts a missing key after the generator key before it. It does not move keys into normal-form order: that is `normalise` (ticket 20).
6. **`active_declared` is the text `yes` or `no`** in the schema, as the spec says. Obsidian's checkbox property writes `true` and `false`. Settle this before ticket 18 writes the key, since the schema is add-only.

**2026-12-02, review fixes by an agent.** One more commit on `ticket-15`, not merged and not pushed. `npm run typecheck` and the full `npm test` (105 tests) pass. No box changes.

- **Frontmatter the splice cannot change safely is skipped.** `parseNote` took any YAML map, but the splice needs one key to a line. A flow map in braces, indented keys or a key written with `?` was written back as invalid YAML with exit 0. Such a note is now skipped with "its frontmatter is not written one key to a line", also when its values already match, and the run exits with 1. A value on the line after its key and a quoted key are still handled.
- **The planned text is read back before it is written.** If it does not parse, or a generator key does not hold the matrix value, or any other key changed, the note is skipped. One known case: an anchor on a generator value that a partner key refers to.
- **An alias to an anchor that is not there** made the whole run fail (`generate failed: Unresolved alias`). The note is now skipped as not valid YAML and the rest is written.
- **A comment after a generator-owned list.** A frontmatter entry now ends at its value, so a comment after the last item of a block list is kept, as a comment after a flow list or a scalar already was. `aliases: [Old] # c` settles in one run.

Open point for the owner:

7. **A comment inside a generator-owned list is dropped.** In `used_by:` with `- A # architect` followed by `- D`, the comment is inside the text the generator owns, and the next run rewrites the list to normal form without it (one run, then stable). Only a comment after the last item is kept. The README says so. Keeping inner comments would need a splice per list item; say if that is wanted.

### 2026-12-02: cross-check against ticket 14 after both merged

`generate` wrote 842 notes from the committed snapshot into a scratch vault. All 842 pass `checkFeatureList`. 838 are byte-for-byte fixed points of `htmlToMarkdown(markdownToHtml(note))`. The other 4 differ only where the serialiser writes `@` as `\@` in the heading or capability sentence (`Recall@k`, `cc-plugin-you-should-know@builtin`, `Recall@5`). The generator's escaping and the serialiser's normal form must be brought into line, in this ticket's follow-up or in ticket 20.
