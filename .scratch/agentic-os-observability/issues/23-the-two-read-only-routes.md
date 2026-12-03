# 23: The two read-only routes

**What to build:** Jarvis can open one note and show true numbers in its top strip, through two GET routes that report and never change anything. See the [Markdown Engine spec](../spec-markdown-engine.md), sections "Translation" and "Read-only routes" (stories 51, 54, 57–59).

**Blocked by:** 14, 19

**Status:** ready-for-agent

- [x] One route returns a note by id: its validated frontmatter, its rendered HTML and its vault path.
- [x] In the rendered HTML a wikilink carries its target id, alias and heading.
- [x] An unknown id and a note that fails its schema each return a clear error, not a partial note.
- [x] The other route returns the vault summary: counts of catalogued, implemented and retired for the vault and for each tier and cluster, the lint grade with its three counts, and the snapshot's matrix commit.
- [x] Both routes are built in memory on request through the read module, which caches on the snapshot's matrix commit plus the vault's file count and newest modification time.
- [x] No route writes, runs a command or calls anything outside the repo.
- [x] Tests call the route handlers directly against a fixture vault, including a note with every allowed construct and the summary counts after a promote and a retire.

## Comments

**2026-12-02, built by an agent.** Commit `c1a874e`, with review fix `f4645a1`, on branch `ticket-23` of the Agentic OS repo, merged into `main` (merge `5a3d264`). Not pushed. The full suite passes on `main` after both merges (1400 tests). All seven boxes are met.

Where things are:

- `app/api/notes/[id]/route.ts` (`GET /api/notes/<id>`) and `app/api/summary/route.ts` (`GET /api/summary`) are thin handlers. Both are `force-dynamic` and `no-store`. They call `engine/routes/note.ts` (`noteAnswer`) and `engine/routes/summary.ts` (`summaryAnswer`).
- Answers: an unknown id gets 404, and a note that fails its schema gets 422 with problems worded as lint words them. A snapshot that cannot be read gets 500.
- `engine/read/cache.ts`: `cachedOnVault` is keyed on the matrix commit, the file count and the newest modification time. A refused answer is not kept.
- `engine/read/vault-notes.ts`: `checkFrontmatter` is the one schema check per note. Lint, normalise and the routes all use it now; the review found it had three copies.
  - One change in behaviour: `normalise` now refuses a tool whose status lacks keys it requires, as lint does.
- Tests: `tests/routes.test.ts` and `tests/read-cache.test.ts`.

Open points:

1. **Summary lint skips the git checks.** The summary's lint grade runs in process without its two git checks (the move log against a base commit, and each move's commit author), because a route may not run a command. Pre-commit and CI still run them. The README says so.
2. **Renames not seen.** A file renamed inside the vault with no other change does not change the cache key, so the cached answer is served until something else changes.
