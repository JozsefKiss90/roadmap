# 22: The tool state file and the JSON Schema export

**What to build:** A partner writes the tool state file for the roadmap repo with one command, so the inventory can see which tools are not catalogued. The note schemas and the file's shape are also available as JSON Schema for tools outside TypeScript. See the [Markdown Engine spec](../spec-markdown-engine.md), sections "Note schema", "Lint" and "Tool state file" (stories 38, 43–46, 55). The roadmap side is ticket 11.

**Blocked by:** 17, 19

**Status:** ready-for-agent

- [x] `export-state --out <path>` writes one JSON file with an entry per tool that is not catalogued, keyed by id, in id order, each holding `status`, `moved_on`, the effective presence and `replaced_by` where set.
- [x] The file also holds a `version` number, the vault commit and the matrix commit, and nothing time-based.
- [x] Health and active readings, partner handles, `evidence`, `invoke` and `probe` are left out.
- [x] It runs lint first and writes nothing on an error.
- [x] It refuses uncommitted changes in the vault.
- [x] A second export changes no byte.
- [x] The file it writes is accepted by the roadmap repo's guard from ticket 11.
- [x] The note schemas and the tool state file's shape are exported as JSON Schema and committed; a test fails when the committed export is not what the schemas produce.
- [x] `lint --roadmap <path>` reports as findings how far the snapshot and the tool state file are behind that checkout.

## Comments

**2026-12-02, built by an agent.** One commit, `8b0c891`, on branch `ticket-22` of the Agentic OS repo, merged into `main` (merge `d6ee670`). Not pushed. The review found only nits, so no fix commit was made. The full suite passes on `main` after both merges (1400 tests). All nine boxes are met.

Where things are:

- `engine/commands/export-state.ts`: `export-state --out <path>`. It refuses uncommitted changes in the vault, untracked files included, and runs lint first. It writes through `writeFiles`, and skips the write when the bytes would not change.
- `engine/note/tool-state.ts` builds the entries and bytes. `engine/schema/tool-state.ts` holds the shape (`version` 1, loose objects so it can only grow). `engine/read/tool-state.ts` holds the reads.
- `vault_commit` is the last commit that changed `vault/`, not HEAD, so a commit elsewhere in the repo does not change the file.
- `engine/commands/export-schemas.ts` and `engine/schema/json-schema.ts` write `engine/schema/json/*.schema.json` (draft 2020-12). `tests/json-schema-export.test.ts` fails when the committed files are out of date.
- `engine/commands/lint-roadmap.ts`: `lint --roadmap <path>`. It reads only the checkout's HEAD.
  - It reports a matrix input that differs from the snapshot, and how many commits behind the snapshot is.
  - It reports a committed `tool-discovery/tool-state.json` that differs from what an export would write now.
- Roadmap guard: an export was run through copies of `generate_graph.py` placed outside the repo. The guard accepted the committed vault's empty export. With a fixture that listed `beta` and `gamma`, the guard accepted it when the rows had both ids and refused it, naming both, when they did not. The guard's contract is also covered by a test in `tests/export-state.test.ts`.

Open points (review nits, not fixed):

1. **Newer file reported as behind.** `checkToolState` compares whole entries, so an extra key written by a later version makes `lint --roadmap` say the file is behind the vault. Comparing only the known keys would fix it.
2. **Checkout older than the snapshot.** It is reported as "not in the history … cannot be told" instead of "the checkout is behind the snapshot".
3. **Small duplication.** `readFileToReplace` is a general helper but lives in the tool-state read module. `lint --roadmap` parses the tool notes a second time.
