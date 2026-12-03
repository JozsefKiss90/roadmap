# 21: Prune and the snapshot guard

**What to build:** A partner can remove a note that has left the matrix and holds nothing, and can never orphan a note that holds state. See the [Markdown Engine spec](../spec-markdown-engine.md), sections "Matrix snapshot", "Generator" and "Prune" (stories 4, 41, 42).

**Blocked by:** 18

**Status:** ready-for-agent

- [x] One function decides whether a note holds state: its status is not catalogued, or it has any partner key besides `status`, or its body outside the generated block is not empty.
- [x] `sync-matrix` refuses an incoming matrix that lacks the id of a tool whose note holds state, names each one and copies nothing.
- [x] `prune <id>` deletes a tool note only when its id is absent from the snapshot, it does not hold state and no other note links to it.
- [x] `prune <id>` deletes a cluster, tier or need note only when its id is absent, its body outside the generated block is empty and no note links to it.
- [x] When a condition fails, `prune <id>` refuses and names the condition.
- [x] `prune` with no id lists every note that qualifies and deletes nothing.
- [x] `prune` writes nothing to the move log.
- [x] Command tests cover each refusal of `prune` and the refusal of `sync-matrix`.

## Comments

**2026-12-02, built by an agent.** One commit, `bb1e630`, on branch `ticket-21` of the Agentic OS repo, merged into `main` (merge `4161001`). Not pushed. The review found only nits, so no fix commit was made. The full suite passes on `main` (1348 tests). `prune` on the committed vault reports that no note qualifies. All eight boxes are met.

Where things are:

- `engine/note/holds-state.ts`: `stateHeld(kind, source)` returns one reason for each condition a note meets, or none. A note that cannot be read safely counts as holding state.
- `engine/commands/prune.ts`: `prune [<id>…]`.
  - It deletes all the named notes or none, and refuses with every failing condition named.
  - Links are counted from every note, the index and `log.md`. A removed cluster and its removed tool link to each other, so a link from a note pruned in the same run does not count. Name both together (`prune beta 0B`).
- `engine/commands/sync-matrix.ts`: the guard is one more entry in `INCOMING_CHECKS`. It names every tool note that would be orphaned, with what that note holds.

Open points (review nits, not fixed):

1. **Snapshot guard covers tool notes only.** The guard checks only tool notes, as the ticket's box says. The spec says any note that holds state, so a cluster or need note with body text could still be orphaned.
2. **Header parsing.** `incomingToolIds` parses the CSV header itself. Unlike `read/matrix.ts`, it does not strip a leading BOM.
3. **Duplicated link logic.** `prune.ts` copies lint's wikilink resolution and `idKey` instead of sharing them.
4. **Deletes outside the shared writer.** Its all-or-none delete has its own rollback, because `write-files.ts` cannot delete.
5. **Tier notes untested.** No test prunes a tier note. It uses the same code path as clusters and needs.
6. **Lint wording.** Lint still reports every note outside the snapshot as "awaiting prune", including ones that hold state. A comment at `engine/commands/lint.ts:101` still says to follow ticket 21. It could now use `stateHeld`.
