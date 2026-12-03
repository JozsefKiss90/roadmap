# 17: Lint with three grades

**What to build:** One `lint` command, for partners and for continuous integration, answers "is the vault sound?". It grades what it reports as an error, a finding or a to-do count, and only errors fail. See the [Markdown Engine spec](../spec-markdown-engine.md), section "Lint" (stories 30–35, 39, 40, 56). The move-log checks come in ticket 19, normal form in ticket 20 and `--roadmap` in ticket 22.

**Blocked by:** 14, 16

**Status:** ready-for-agent

- [x] `lint` exits non-zero on an error and zero otherwise, and prints the snapshot's matrix commit.
- [x] Errors: a matrix row with no note; a note that fails its schema; an unknown frontmatter key; an id that exists twice, compared without regard to case; a wikilink that resolves to nothing; a free note named like an id, the index or the log.
- [x] A construct outside the closed feature list is an error, reported with its line and column, using the check from ticket 14.
- [x] A link to a heading resolves on the note part only, and a hand-written link that shows an old name is not reported.
- [x] Findings: everything check mode reports (an edit to a generated key or block, a note awaiting prune); a tool that is implemented while its decision class says out of scope, unverified, reference or guarded; an alias that equals another note's id.
- [x] To-do count: "Core v1" tools still catalogued.
- [x] A free note under the free-notes folder, with `type: note` and a `title`, is linted and its links resolved like any other note.
- [x] `lint` runs under pre-commit and writes nothing.
- [x] `test.each` runs the round trip of ticket 14 over every note of the committed vault.
- [x] Command tests cover one case per check and each of the three grades.

## Comments

**2026-12-02, built by an agent.** Two commits on branch `ticket-17-lint` of the Agentic OS repo (worktree `/home/jozsef/Code/agentic-os-t17`), `5d55ed8` and `7bb1f1e` (review fixes), not merged into `main` and not pushed. `npx tsc --noEmit` and the full `npx vitest run` pass (1177 tests, 3 corpus tests skipped). All ten boxes are met, and a test checks each one. Lint on the committed vault gives 0 errors, 1 finding (the `agent-reach-2` alias) and 162 to do.

Where things are:

- `engine/commands/lint.ts`: the command. `gradePlan` grades check mode's plan (from `planGenerate` in `generate.ts`). After that, lint checks the schemas, the names, the bodies (the feature list and the wikilinks), the vault layout and the advice.
- `engine/schema/tool-note-status.ts`: the keys each status requires.
- `engine/translate/wikilinks.ts`: `readWikilinks`, read through the one parse configuration.
- `engine/read/vault.ts`: `readStrayMarkdownPaths`, `stem` and `MOVE_LOG_FILE`. `engine/command-result.ts`: the shared `count`.
- `.githooks/pre-commit`: the hook, installed by the `prepare` script. CI runs lint after the tests.
- Tests: `tests/lint.test.ts` (one case per check and per grade), `tests/pre-commit.test.ts`, and the `test.each` round trip in `tests/committed-snapshot-vault.test.ts`.

What the boxes do not say, and how I read them:

- **A note outside the snapshot that cannot be read** fails its schema. Before the review it got only the "awaiting prune" finding. A note check mode already skipped is not reported a second time.
- **The vault layout.** The spec says "folders are flat by note type", so these are errors ("a file the vault layout does not have"):
  - any markdown file at the root other than `index.md` and `log.md`;
  - any file in a subfolder of `notes/` or of a note folder;
  - any file in a folder the layout does not have.
  Folders whose name starts with a dot (`.obsidian`, `.trash`) are passed over. Only the index and the move log are link targets at the root.
- **Wikilinks resolve as Obsidian resolves them**: by file name or by path inside the vault, with or without `.md`, without regard to case. The note part only is checked, so a heading or an old-name alias is never reported.
- **Nothing is reported twice.**
  - A link to a note the vault lacks is not reported, because the missing note already is.
  - Generated notes whose paths differ only in case are left to check mode's "more than one note is named" error.
  - Two free notes that differ only in case are an error of their own.
- **Hold-back classes** match whole words, without regard to case. "Reference / concept", "Delay / guarded", "Unverified" and "Out of scope" (a class in `vocabulary.json`) count. "Unguarded" does not.
- **The hook lints the working tree, not what is staged.** The README says so and suggests `git stash --keep-index`. Linting a checkout of the index would mean resolving the vault and snapshot paths inside the hook, which seemed too much for this ticket.
- **`prepare`** does nothing outside a git checkout, so `npm install` works in a Docker build or a tarball.

Open points for the owner:

1. **"Awaiting prune" goes on every note outside the snapshot**, including one that holds state, which prune would refuse. The wording should follow prune's conditions once ticket 21 builds them. A comment in `gradePlan` records this.
2. **`replaced_by` naming an existing tool other than the note's own** is not checked yet. It is left to the retire move (ticket 19), and a comment in `tool-note-status.ts` records that.
3. **`core.hooksPath` is shared repo config.** `git config core.hooksPath .githooks` writes to the common `.git/config`, so the main checkout `/home/jozsef/Code/agentic-os` now has it set too. Until this branch merges, `main` has no `.githooks/` folder, so no hook runs there.
4. **The move log's own body** is not linted (no feature-list or link check). Ticket 19 owns the log and its checks.
5. **Shared files with ticket 18.** `MOVE_LOG_FILE` now lives in `engine/read/vault.ts`, and the required-keys table is in `tool-note-status.ts`. Both overlap promote, so expect a small merge there.
