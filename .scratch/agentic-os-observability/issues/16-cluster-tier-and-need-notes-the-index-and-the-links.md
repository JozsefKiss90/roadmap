# 16: Cluster, tier and need notes, the index and the links

**What to build:** Every place in the framework can be opened and linked to: each cluster, tier and need has a note, the vault has an index, and generated blocks link notes to each other. The vault opens in Obsidian with no community plugin. See the [Markdown Engine spec](../spec-markdown-engine.md), sections "Vault layout", "Note schema", "Note bodies and links" and "Generator" (stories 7, 9, 13, 14, 17, 50).

**Blocked by:** 15

**Status:** ready-for-agent

- [x] Schemas for cluster, tier, need and free notes exist; cluster, tier and need notes have generated frontmatter only.
- [x] `generate` writes a note per cluster, tier and need in flat folders, each listing its members as wikilinks, with best fit marked on a need's tools. No status count is written to a note.
- [x] A tool note's block gains wikilinks to its tier, cluster, needs and the fellow members of its overlap group.
- [x] A wikilink is a bare id with a display alias, and the alias pipe is escaped inside a table.
- [x] The index lists the tiers and records the snapshot's matrix commit, with nothing time-based.
- [x] A tool moved between clusters changes the tool note and the two cluster notes, all in generated text.
- [x] A cluster, tier or need removed from the snapshot keeps its note, and the note is reported.
- [x] A note whose fence comments are missing, duplicated or out of order is skipped and reported while the rest is written.
- [x] An edit to a generated key or inside the generated block is reported by check mode and restored on the next run.
- [x] Only the Obsidian settings the schema depends on are committed: wikilinks on, new links by shortest path, new notes in the free-notes folder.
- [x] The vault generated from the real snapshot is committed, and every note of it passes the round trip of ticket 14 when that ticket is done.

## Comments

**2026-12-02, built by an agent.** Two commits on `main` of the Agentic OS repo, `981fef7` and `55c6354` (review fixes), not pushed. `npm run typecheck` and the full `npm test` pass (1147 tests, 3 corpus tests skipped). All eleven boxes are met, and a test checks each one.

Where things are:

- `engine/schema/place-notes.ts` and `engine/schema/free-note.ts`: the four new schemas. The generator writes each note's keys in the order its schema declares.
- `engine/note/`: the text the generator writes. `place-notes.ts` builds the cluster, tier and need notes, `links.ts` the wikilinks, `text.ts` the frontmatter and markdown pieces, and `vault-notes.ts` every note plus the index.
- `engine/commands/generate.ts`: one plan for every kind of note, so a move, a removal, damaged fence comments and hand edits behave the same for place notes as for tool notes.
- `vault/`: 941 generated notes (842 tools, 57 clusters, 8 tiers, 33 needs, and the index), `vault/notes/.gitkeep` and `vault/.obsidian/app.json`. Obsidian's other files are ignored by git.
- Tests: `tests/generate-places.test.ts`, `tests/place-note-schema.test.ts`, and `tests/committed-snapshot-vault.test.ts`. The last one checks that the committed vault is what `generate` makes of the committed snapshot, and runs ticket 14's round trip over every note.

What the boxes do not say, and how I read them:

- **Block layout.**
  - A tool note: the heading, the capability sentence, then one paragraph each for `Tier:`, `Cluster:`, `Needs:` and `Overlap group <name>:`, then the repository link.
  - A cluster note: a `Tier:` link and a `## Tools` list.
  - A tier note: a `## Clusters` list.
  - A need note: a `Home cluster:` link and a `## Tools` table with a `Best fit` column.
  - Members are listed in id order, so a rename never moves a line.
  - The links go in paragraphs, not a list, because the serialiser splits text and a following wikilink in a list item onto two lines. The meaning is unchanged, but the note would not be a byte fixed point.
- **The index** has no frontmatter. Only its block is generated, and text a partner writes around it is kept. It records the commit as "Generated from the matrix snapshot of roadmap commit `<sha>`".
- **Aliases.** An alias cannot spell `[`, `]`, `|` or `\`, so those are shown as `(`, `)` and `/`. No name in the real snapshot has one.
- **The table is written padded**, as the serialiser pads it, so need notes are byte fixed points.
- **Obsidian settings:** `useMarkdownLinks: false`, `newLinkFormat: shortest`, `newFileLocation: folder`, `newFileFolderPath: notes`. These key names were written from knowledge of Obsidian, not read from a vault, because the local check vault's `app.json` was empty. Worth one look in Obsidian's settings.
- **Round trip:** all 941 notes pass. 937 are also byte fixed points. The other 4 are the `@` notes ticket 15 recorded (`recall-k`, `retrieval-harness`, `w-b-weave`, `cc-plugin-you-should-know-builtin`); the links added none.
- **A need without a `label`** is named by its id, since the roadmap generator does not require the label.

Open points for the owner:

1. **Best fit is per tool, not per need.** The matrix's `Best fit` is one flag on the row, so a tool marked best fit is shown so on every need it serves (22 tools serve several needs). This matches `generate_graph.py`. If "best fit marked on a need's tools" meant per need, the matrix needs a new shape.
2. **Unknown keys and clashing ids are not reported by `generate`.**
   - A partner key added to a cluster, tier or need note is kept silently.
   - A tool id that equals a place id apart from case (for example a future tool `t0`) would make a bare-id link ambiguous. The real snapshot has no such clash today.
   - Both are lint errors in the spec, so they are left to ticket 17.
3. **Schema tests** in `tests/place-note-schema.test.ts` call the schemas directly, following the precedent of `tool-note-schema.test.ts`, which is outside the four seams of the Testing Decisions. Say if they should move behind the JSON Schema export of ticket 22.

