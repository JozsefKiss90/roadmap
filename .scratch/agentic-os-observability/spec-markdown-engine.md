# Spec: the Markdown Engine

Status: ready-for-agent
Map: [Agentic OS observability increment](map.md)

This is the Markdown Engine half of the first observability increment. Jarvis gets its own spec once [ticket 08](issues/08-jarvis-static-layout.md) is resolved. The decisions come from tickets [01](issues/01-markdown-html-round-trip.md), [04](issues/04-tool-status-ladder.md), [05](issues/05-vault-note-schema.md), [06](issues/06-operational-state-write-back.md), [09](issues/09-tool-discovery-and-the-ground-for-jarvis.md) and [10](issues/10-outside-search-for-the-five-gaps.md); where this spec and a ticket differ, the difference is listed under Further Notes.

## Problem Statement

The tool matrix says what each tool is and where it is classified. It cannot say how far a tool has come into the Agentic OS: whether a partner can find it, reach it and use it today, who promoted it and on what evidence, or what replaced it when it was retired. There is nowhere to record that, so "which of our tools are implemented?" has no answer a partner can trust or trace.

The two obvious places are both wrong. A column in the tool matrix would mix facts about the catalogue with facts about one deployment, and the matrix is edited by hand. A database would lose review by diff, moves by commit and the Obsidian view. And whatever holds the state has to stay in step with a matrix that keeps changing, without either side overwriting what the other owns, and without any partner having to type markdown.

## Solution

The Markdown Engine keeps a vault: one note per tool, cluster, tier and need, under git in the new Agentic OS repo, which Obsidian can also open. Each note is generated from a matrix snapshot and regenerated safely, because every frontmatter key and every part of the body has one owner. The generator writes its keys and its generated block and leaves every other byte alone.

A partner changes a tool's status with a command. `promote` and `retire` write the move to the tool note and to the move log; the partner commits. One `lint` command reports every disagreement between the vault and the matrix in three grades. `export-state` writes the tool state file for the roadmap repo, and a guard on each side stops a tool whose note holds state from being removed from the matrix.

The engine translates a note to HTML and back so that nothing is lost: a note that passes lint reaches a fixed point after one normalising pass, with its meaning unchanged, and an edit is spliced into the source so untouched bytes never change. Jarvis reads notes and the vault summary through read-only routes. Nothing in the engine acts on its own.

## User Stories

### Taking the matrix into the Agentic OS repo

1. As a partner, I want to take a matrix snapshot from a roadmap checkout with one command, so that the Agentic OS repo works from a known, committed copy of the tool matrix.
2. As a partner, I want the snapshot to record the roadmap commit it was taken from, so that I can tell how current it is.
3. As a partner, I want `sync-matrix` to refuse a roadmap checkout with uncommitted changes, so that the recorded commit is true.
4. As a partner, I want `sync-matrix` to refuse an incoming matrix that lacks the id of a tool whose note holds state, naming each one and copying nothing, so that operational state is never orphaned.
5. As a partner, I want continuous integration to need only the Agentic OS repo, so that a check never depends on a second checkout.

### Generating the vault

6. As a partner, I want every tool in the snapshot to have a tool note from the first generator run, with the status catalogued, so that no tool is missing from the vault.
7. As a partner, I want a cluster note, a tier note and a need note for each cluster, tier and need, so that every place in the framework can be opened and linked to.
8. As a partner, I want each note named by its immutable matrix id, so that renaming a tool never moves a file or breaks a link.
9. As a partner, I want a tool that moves between clusters to change only generated text, so that a reclassification never touches what a partner wrote.
10. As a partner, I want the generator to refuse to write anything when the snapshot fails matrix validation, so that a bad matrix never reaches the vault.
11. As a partner, I want the generator to leave every byte outside its own keys and its generated block as it was, so that my notes and my status survive every run.
12. As a partner, I want a second generator run to change no byte, so that a diff after `generate` shows only what the matrix changed.
13. As a partner, I want a note whose fence comments are missing, duplicated or out of order to be skipped and reported while the rest is written, so that one damaged note does not block the vault.
14. As a partner, I want an edit to a generated key or inside the generated block to be reported and then restored on the next run, so that the matrix stays the owner of its own facts.
15. As a partner, I want check mode to list every note and key the generator would change and write nothing, so that I can see a run before I make it.
16. As a partner, I want the generator never to delete a note, so that nothing I wrote disappears as a side effect.
17. As a partner, I want the vault index to record the snapshot's matrix commit and nothing time-based, so that it changes only when the matrix does.

### Promoting and retiring

18. As a partner, I want to promote a tool with one command that takes its evidence, its side-effect-free call and my attestation of real use, so that I never type frontmatter.
19. As a partner, I want `promote` to refuse when a required key is missing or malformed, saying which, so that an implemented tool always has what a health check will need.
20. As a partner, I want to give a standing tool either a probe or a declared activity when I promote it, and never both, so that the note says how its activity is known.
21. As a partner, I want to retire a tool with a written reason and, where one exists, the tool that replaces it, so that the record explains why it left.
22. As a partner, I want a retired tool to be promotable again and an implemented tool never to return to catalogued, so that the status holds what happened.
23. As a partner, I want each move to record who made it, when, from which status and on what evidence, in the note and as one line in the move log, so that every status can be traced.
24. As a partner, I want the commands to name me by my handle from the partner list, taken from my git identity, so that emails stay out of the notes.
25. As a partner, I want `promote` and `retire` to leave the commit to me, so that a move is still made by a partner's commit.
26. As a partner, I want a move made by someone who is not on the partner list to be refused by the command and reported by lint, so that an agent can propose a move and not make one.
27. As a partner, I want two branches that each add a move to merge without a conflict in the move log, so that partners can work in parallel.
28. As a partner, I want lint to fail when a line of the move log that existed at the merge base was changed or removed, so that the log stays append-only.
29. As a partner, I want to override a tool's derived presence on its note by a command, so that a tool the kind family misjudges can be corrected.

### Linting

30. As a partner, I want one `lint` command for me and for continuous integration, so that there is one answer to "is the vault sound?".
31. As a partner, I want lint to grade what it reports as an error, a finding or a to-do count, with only errors failing, so that advice never blocks work.
32. As a partner, I want lint to fail on a matrix row with no note, a note that fails its schema, an unknown frontmatter key, an id that exists twice and a wikilink that resolves to nothing, so that the vault cannot drift into a broken state.
33. As a partner, I want lint to report a markdown construct outside the closed feature list with its line and column, so that every note stays within what the round trip preserves.
34. As a partner, I want lint to report as findings a tool that is implemented while its decision class says out of scope, unverified, reference or guarded, so that intent and fact are reconciled by a person.
35. As a partner, I want lint to count the "Core v1" tools that are still catalogued, so that I see the work ahead without being failed for it.
36. As a partner, I want lint to check that a note's last-move keys match its last line in the move log, so that the two records cannot disagree.
37. As a partner, I want lint to report a note that is not in normal form, and a command that puts it into normal form, so that an edit made in Obsidian is brought back without anyone typing.
38. As a partner, I want lint, given a roadmap checkout, to say how far the snapshot and the tool state file are behind, so that staleness is caught.
39. As a partner, I want lint to print the snapshot's matrix commit, so that every report says what it was checked against.
40. As a partner, I want lint to run under pre-commit, so that a broken note is caught before it is committed.

### Pruning

41. As a partner, I want `prune` with no id to list every note that qualifies, so that I can see what has left the matrix.
42. As a partner, I want `prune <id>` to delete a note only when it has left the snapshot and holds nothing a partner wrote and nothing links to it, and otherwise to say which condition failed, so that pruning cannot lose work.

### Writing state back

43. As a partner, I want `export-state` to write the tool state file for the roadmap repo, so that the inventory can see which tools are not catalogued.
44. As a partner, I want `export-state` to run lint first and write nothing on an error, so that a broken vault is never exported.
45. As a partner, I want `export-state` to refuse uncommitted changes in the vault, so that the vault commit it records is true.
46. As a partner, I want a second export to change no byte, so that the tool state file changes only when a status does.
47. As a partner working in the roadmap repo, I want the graph generator to refuse a matrix that lacks an id the tool state file lists, so that I cannot delete the row of a tool that holds state.
48. As a partner working in the roadmap repo, I want a missing tool state file to mean that no tool holds state, so that the roadmap repo works before the first export.
49. As a partner working in the roadmap repo, I want the tool matrix to gain no new column, so that it stays a hand-edited catalogue.

### Reading and translating

50. As a partner, I want to open any note in Obsidian with no community plugin, so that the vault is readable outside Jarvis.
51. As a partner, I want a note to render as HTML in Jarvis with its wikilinks working, so that I can read it without leaving the dashboard.
52. As a partner, I want a note that goes to HTML and back to keep its meaning, and to stop changing after one normalising pass, so that the translation can be trusted in both directions.
53. As a partner, I want a change made through the engine to alter only the text that changed, so that a diff shows my edit and nothing else.
54. As an agent, I want to read any note through one schema, so that I never parse frontmatter by guesswork.
55. As an agent, I want the note schemas exported as JSON Schema, so that tools outside TypeScript can check a note.
56. As an agent, I want to write a free note under the free-notes folder within the closed feature list, so that what I add is linted and linked like everything else.
57. As Jarvis, I want a read-only route that returns one note as validated frontmatter and rendered HTML, so that a star can open its note.
58. As Jarvis, I want a read-only route that returns the vault summary: the counts by status for the whole vault and for each tier and cluster, the lint grade and the snapshot's matrix commit, so that the top strip shows true numbers.
59. As a partner, I want every route to report and never to change anything, so that this increment cannot act on its own.

## Implementation Decisions

### Ground

- The Markdown Engine lives in the new Agentic OS repo, which this work creates on the settled stack: Next.js 14, React 18, TypeScript, Tailwind 3, zod and Vitest. No SQLite in this increment; notes are parsed in memory.
- Everything runs on Linux and Node 22.
- Nothing in the design depends on a person typing markdown. Every change a partner makes to a note has a command. Editing by hand stays valid and is checked by the same lint.
- Every command is run by hand. There are no hooks that act, no watchers and no scheduled runs. The only hook is pre-commit running lint, which writes nothing.
- The engine is one deep module with a small interface: the note schemas, the read module, the translate functions, and the commands built on them. Every read of the matrix snapshot or the vault goes through the read module, so a derived index can replace the in-memory parse later.

### Matrix snapshot

- A committed copy of the five matrix inputs (the tool matrix CSV and the cluster, need, overlap and vocabulary files) with the roadmap commit it was taken from.
- `sync-matrix --from <roadmap checkout>` takes it. It refuses a checkout with uncommitted changes, and refuses an incoming matrix that lacks the id of any note that holds state.
- The generator and lint read only the snapshot.

### Vault layout

- The vault is one folder at the root of the Agentic OS repo:

```
vault/
  index.md      generated; lists the tiers
  log.md        the move log
  tools/        <id>.md, one per tool
  clusters/     7A.md …
  tiers/        T7.md …
  needs/        N01.md …
  notes/        free notes
  .obsidian/
```

- Folders are flat by note type. Tier and cluster are frontmatter and wikilinks, never folders.
- The identity key is the matrix id as it stands. It is immutable. Ids are compared without regard to case.
- Only the Obsidian settings the schema depends on are committed: wikilinks on, new links by shortest path, new notes created in the free-notes folder.

### Note schema

- One zod schema per note type (tool, cluster, tier, need, free note) is the single declaration. The generator, lint, the commands and the routes all read notes through it. It is add-only: keys are added, never renamed or removed. An unknown key is a lint error.
- Tool note, generator-owned keys in this order: `type`, `id`, `name`, `aliases`, `kind`, `tier`, `cluster`, `needs`, `used_by`, `decision_class`. Values are plain ids. Nothing volatile or descriptive is copied.
- Tool note, partner-owned keys in this order:

| Key | Holds | Required when |
|---|---|---|
| `status` | catalogued, implemented or retired | always |
| `evidence` | one prefixed string: `path:…`, `config:…` or `url:…` | implemented |
| `invoke` | the side-effect-free call, as a list of arguments | implemented |
| `usable_by`, `usable_on` | the handle of the partner who attested real use, and the date | implemented |
| `presence` | standing or triggered, overriding the derived value | never |
| `probe` | one prefixed string: `process:…`, `port:…`, `http:…` or `file:…` | see below |
| `active_declared` | yes or no | see below |
| `moved_by`, `moved_on`, `moved_from` | the last move | not catalogued |
| `retired_reason`, `replaced_by` | why, and the id of the replacing tool | retired (`replaced_by` optional) |

- An implemented standing tool has exactly one of `probe` and `active_declared`. Either key on a triggered tool is a finding.
- `replaced_by` holds the id of an existing tool other than the note's own.
- The generator writes `status: catalogued` once, when it creates a note, and never touches the key again.
- Cluster, tier and need notes have generated frontmatter only (`type`, `id`, `name`, `aliases` and the parent: `tier` on a cluster, `home_cluster` and `phase` on a need).
- A free note has `type: note` and a `title`. The generator never touches it.
- Frontmatter is flat: no nested maps. The schema enforces this.
- Normal form: generator keys first, then partner keys, each in the order above; lists in block style; dates as `YYYY-MM-DD`.
- Presence is derived from the kind family: standing for platform or infrastructure, model and MCP server; triggered for every other family. Three kinds are standing whatever their family: self-hosted app, agent runtime and messaging gateway. The table is data beside the schemas.
- The partner list is data beside the schemas: a short handle mapped to the git author emails that count as that partner.
- The schemas and the tool state file's shape are exported as JSON Schema. A test fails when the committed export is not what the schemas produce.

### Note bodies and links

- Every note has one generated block between `<!-- generated:start -->` and `<!-- generated:end -->`. Everything outside it belongs to the partners.
- A tool note's block holds a heading with the name, the capability sentence, wikilinks to its tier, cluster, needs and the fellow members of its overlap group, and the repository link.
- A cluster, tier or need note's block lists its members as wikilinks, with best fit marked on a need's tools. Status counts are never written to a note.
- A wikilink is a bare id with a display alias. Inside a table the alias pipe is escaped. A link to a heading is allowed and lint resolves the note part only.
- A hand-written link that shows an old name still resolves and is not a finding.

### Closed markdown feature list

- Allowed: flat YAML frontmatter, headings, paragraphs, emphasis and strong emphasis, lists, task lists, tables, code spans and fenced code, links, wikilinks with an alias or a heading, and the two fence comments.
- Rejected by lint, with line and column: embeds, block links, callouts, raw HTML other than the two fence comments, footnotes, hard line breaks, block quotes, images, thematic breaks, strikethrough, highlights, tags, math, comments, and fenced code whose language marks a plugin block (Dataview and Tasks).
- The owner confirmed on 2026-12-01 that the eight constructs ticket 05 named in neither list are rejected. The list is closed; allowing one later is an add-only change.
- The rule is an allow-list of node types walked over the engine's own tree. No second markdown parser is used anywhere.

### Translation

- The pipeline is unified with remark and rehype. `@quartz-community/remark-obsidian`, pinned to an exact version and in its strict preset, reads and writes Obsidian syntax between markdown and the tree. The engine's own handlers carry wikilinks, frontmatter and the fence comments through HTML and back as data attributes.
- One parse configuration serves lint, rendering and serialising, with every syntax lint has to see switched on. The parse lint checks is the parse the serialiser writes from.
- The round-trip guarantee is stated for notes that pass lint: markdown to HTML to markdown reaches a fixed point after one normalising pass, and the parsed meaning (frontmatter values, tree shape, link targets) is unchanged. This is tested under the exact options the engine ships.
- If the one-pass property does not hold on lint-clean notes under that configuration, the fallback is a lint-only configuration of the same parser, with the serialiser's configuration narrowed. That choice is recorded as an ADR in the Agentic OS repo. A second parser or serialiser is never the answer.
- Frontmatter is read with the `yaml` package's document mode and changed by splicing new text into the original string at the node's range. It is never re-printed whole. Adding a first list item, removing a key and inserting a key in normal-form position each have their own splice rule.
- An edit to the body is applied by splicing only the changed text into the original source.
- Rendered HTML marks a wikilink with its target id, alias and heading, so Jarvis decides where it leads.

### Generator

- `generate` first validates the snapshot with the same rules the roadmap repo's graph generator applies, and writes nothing if validation fails.
- It creates missing notes, rewrites its keys and its block in every note, and writes the index. Its output is already in normal form.
- It never deletes a note and never edits a tool note whose id is missing from the snapshot.
- `generate --check` is check mode.
- What a matrix change does:

| Change | What happens in the vault |
|---|---|
| Tool added | Its note is created with `status: catalogued`. |
| Tool renamed | `name` and `aliases` change. `aliases` holds the current name only. |
| Tool moved between clusters | The tool note and the two cluster notes change, all generated. |
| Tool removed, note catalogued and empty | The note is kept and reported until a partner prunes it. |
| Tool removed, note holds state | Refused by the two guards. |
| Id cell changed | One removal and one addition. There is no re-key command. |
| Cluster, tier or need removed or re-keyed | Its note is pruned if it holds nothing, and reported otherwise. |

- A note holds state when its status is not catalogued, or it has any partner key besides `status`, or its body outside the generated block is not empty.

### Moves

- `promote <id>` takes the evidence, the invoke call, the attestation and, for a standing tool, a probe or a declared activity, as arguments. It moves a tool from catalogued or retired to implemented.
- `retire <id>` takes a reason and an optional replacing tool. It moves a tool from implemented to retired.
- Both write the partner keys to the note by splice, append one line to the move log, and leave the commit to the partner. Both refuse when the git identity is not on the partner list, when a required value is missing or fails the schema, or when the move is not allowed from the tool's status.
- A command sets or clears the `presence` override in the same way.
- A move log line: date, wikilink to the tool, from and to, partner handle, evidence or reason. Newest last. The log has a union merge, so its order is merge order.
- `promote` records what the partner supplies and checks its shape. It does not run the findable, available and invokable checks; those belong to the health-check effort. Until then a promoted tool reads as "not checked".

### Lint

- `lint` is check mode plus the schema, feature-list, link and move-log checks.

| Grade | Exit | Examples |
|---|---|---|
| Error | non-zero | A matrix row with no note; a note that fails its schema; an unknown key; a construct outside the feature list; an id that exists twice; a link that resolves to nothing; a free note named like an id, the index or the log; a changed or removed move log line; last-move keys that disagree with the log |
| Finding | zero | A note awaiting prune; an edit to a generated key or block; a note not in normal form; the decision-class conflicts; a move whose commit author does not map to its handle; an alias that equals another note's id; a probe or declared activity on a triggered tool; staleness against a roadmap checkout |
| To-do count | zero | "Core v1" tools still catalogued |

- Lint prints the snapshot's matrix commit. Given `--roadmap <path>` it compares the snapshot and the tool state file against that checkout.
- `normalise <id>` puts one note into normal form by splice; with no id it lists the notes that are not in it.

### Prune

- `prune <id>` deletes a tool note only when its id is absent from the snapshot, its status is catalogued, it has no other partner key, its body outside the generated block is empty and no other note links to it. For a cluster, tier or need note: an absent id, an empty body and no incoming links. Otherwise it refuses and names the condition.
- `prune` with no id lists every note that qualifies. It writes nothing to the move log.

### Tool state file

- `export-state --out <path>` writes one generated JSON file: an entry per tool that is not catalogued, keyed by id, in id order, each holding `status`, `moved_on`, the effective presence and `replaced_by` where set; plus a `version` number, the vault commit and the matrix commit it was built against. Nothing time-based.
- Left out: health and active readings, partner handles, `evidence`, `invoke` and `probe`.
- It runs lint first and writes nothing on an error. It refuses uncommitted changes in the vault. Its shape is add-only.

### Roadmap repo

- The graph generator gains one validation rule: it refuses a matrix that lacks an id the tool state file lists. It reads only `id` and `status`, ignores keys it does not know, treats a missing file as "no tool holds state", and stops with a clear message on a `version` it cannot read.
- The graph JSON does not depend on the tool state file, so the committed-graph test is unchanged.
- The tool state file is listed in the tool-discovery README as generator-owned. The tool matrix CSV and the spreadsheet export gain nothing.

### Read-only routes

- Two GET routes, both built in memory on request through the read module:
  - one note by id: its validated frontmatter, its rendered HTML and its vault path;
  - the vault summary: counts of catalogued, implemented and retired for the vault and for each tier and cluster, the lint grade with its three counts, and the snapshot's matrix commit.
- The read module caches on the snapshot's matrix commit plus the vault's file count and newest modification time.
- No route writes, runs a command or calls anything outside the repo.

## Testing Decisions

A good test here states what a partner or Jarvis can observe: the files a command wrote, its exit code and its report, the HTML a note became, the JSON a route returned. It does not reach into the parse tree, the splice helpers or the order of internal calls, so the pipeline can be rearranged without rewriting tests.

Four seams, confirmed by the owner on 2026-12-01:

1. **The commands.** Each test builds a small fixture snapshot and vault in a temp folder (with a git repo where the command needs one), runs a command, and checks the files, the exit code and the report. This covers generation, ownership and splicing, the moves, lint's three grades, prune, the two refusals of `sync-matrix`, and `export-state`. "Writes nothing on failure" and "a second run changes no byte" are asserted for every command they apply to.
2. **The translate functions.** The fixed point and the unchanged meaning are tested twice: with `test.each` over every note of a vault generated from the real snapshot, and with `fast-check` over generated notes (frontmatter drawn from the schema, a generated block, a free body within the feature list). `fast-check` is called from plain Vitest tests. The splice edit is tested by the property that bytes outside the changed range are identical. The `obsidian-help` vault is a corpus the parse and the lint must never crash on.
3. **The read-only routes.** The route handlers are called directly against a fixture vault and the returned JSON is checked, including a note with every allowed construct and the summary counts after a promote and a retire.
4. **The roadmap repo's graph generator command.** The new guard is tested in the existing command-level tests: a matrix lacking a listed id fails with the id named and writes nothing; a missing file passes; an unknown key is ignored; an unreadable version stops with its message.

Prior art:

- The roadmap repo's graph generator tests, especially the command class: run the command on fixture inputs, check the output, "a bad CSV fails with the problem and writes nothing", and the committed-output drift test. The JSON Schema export test follows that drift pattern.
- FounderOS's Vitest setup: tests under one folder, Node environment, hermetic environment variables pointing at paths that do not exist, and route handlers imported and called directly.

Not tested here: accessibility (it belongs to Jarvis, with Siteimprove Alfa under Playwright), and anything that needs a browser.

## Out of Scope

- Jarvis: the layout, the G kit, the Knowledge Visualizer's graph, metrics, stack findings and its route. The graph builder reads through this spec's read module.
- Health checks: the probe for each kind of evidence, the allow-list that limits what `invoke` may run, the route that runs them, and the 30-day flag for a standing tool not seen active.
- Active agents and partner access, the event log, and anything that acts or writes on its own.
- The SQLite index and file watching.
- A status lens on the 3D framework map. The map does not read the tool state file in this increment.
- Editing a note from Jarvis. The splice edit exists as a function and is used by the commands only.
- Embeds, callouts and block links, and the plugins that would carry them through HTML.
- Splitting the vault into its own repo.
- Copying FounderOS modules. The Markdown Engine takes none; the markdown reader in FounderOS's connector is not used.

## Further Notes

- **Where this spec goes beyond the tickets.** Four things are derived, not settled by a ticket, and are worth a look before the work is cut into tickets:
  - the `normalise` command, added so that a note out of normal form can be fixed without typing;
  - the command that sets the `presence` override, for the same reason;
  - the two routes and their payloads, drawn from what ticket 09's top strip and opened note need;
  - the grade of each lint check where a ticket named the check and not the grade.
- **Ticket 10's open points.** The feature list is settled above. The conflict between what lint must parse and what the fixed point tolerates is settled as one configuration, with a named fallback, and must be proved in the first implementation ticket before anything is built on it. The activity clause is read as applying to the `unified` row as a whole, by its core repositories.
- **Still unverified.** That Obsidian's Properties editor writes lists in block style. If it does not, the normal form for lists changes and nothing else does. Check it before the schema is written.
- **Counts.** Ticket 05 gives 805 tool notes; the matrix held 842 tools on 2026-12-01. No count is pinned in the engine or its tests, apart from a drift test against the committed snapshot.
- **Known finding on day one.** The tool named "Agent-Reach" has an alias that equals another tool's id. It is fixed by renaming in the matrix.
- **First promotions.** The tools adopted in ticket 09 and ticket 10 (among them `unified`, `zod`, `yaml`, `fast-check`, `vitest`, `pre-commit`, `json-schema`) are the first moves once the vault exists.
- **MIT notice.** Nothing is copied from FounderOS for the engine, so no notice is owed by this half.
- **Suggested order.** The repo and the snapshot; the schemas and the generator with check mode; the translate functions with the fixed-point proof; lint; the moves; prune; the tool state file and the roadmap guard; the routes.
