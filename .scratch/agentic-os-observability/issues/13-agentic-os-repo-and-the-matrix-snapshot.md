# 13: Agentic OS repo and the matrix snapshot

**What to build:** The new Agentic OS repo exists on the settled stack, and a partner can take a matrix snapshot from a roadmap checkout with one command. See the [Markdown Engine spec](../spec-markdown-engine.md), sections "Ground" and "Matrix snapshot" (stories 1–3, 5).

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [x] The repo is created with Next.js 14, React 18, TypeScript, Tailwind 3, zod and Vitest, with no SQLite, and runs on Linux and Node 22.
- [x] Vitest follows the FounderOS setup: tests under one folder, Node environment, hermetic environment variables.
- [x] `sync-matrix --from <roadmap checkout>` copies the five matrix inputs (the tool matrix CSV and the cluster, need, overlap and vocabulary files) and records the roadmap commit they came from.
- [x] `sync-matrix` refuses a roadmap checkout with uncommitted changes and copies nothing.
- [x] A first snapshot is committed.
- [ ] Continuous integration runs the tests with only the Agentic OS repo checked out.
- [x] Command tests build a fixture roadmap checkout in a temp folder and check the files written, the exit code and the report.
- [x] No hook, watcher or scheduled run acts on its own.
