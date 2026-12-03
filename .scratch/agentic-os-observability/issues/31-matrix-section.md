# 31: The Matrix section

**What to build:** The Matrix section reads the relations between clusters as numbers: a cluster-by-cluster grid with the most connected clusters inline and all of them in full screen. See the [Jarvis spec](../spec-jarvis.md), the cluster relation under "Knowledge Visualizer graph", stories 20 and 21.

**Blocked by:** 27

**Status:** done

- [x] The section shows the N most connected clusters inline, N a setting defaulting to 12, and every cluster in a full-screen view.
- [x] A cell shows the relation's total and its per-kind counts as evidence.
- [x] A click on a row or column label focuses the cluster.
- [x] `section=matrix` survives a reload.
- [x] Playwright: the grid on the fixture vault, the full-screen view opened and closed from the keyboard. Alfa passes.

## Comments

**2026-12-03, built by an agent.** On branch `jarvis-29-33` of the Agentic OS repo (worktree `/home/jozsef/Code/agentic-os-int`), not merged into `main` and not pushed. Tickets 29 to 33 were built in parallel on branches `ticket-29` to `ticket-33`, all cut from `ticket-28`, then merged into `jarvis-29-33`. That branch has three commits of its own: `18ab312`, the last merge, which covers every section in the centre; `1329940`, a CSS block fix after the merge; and `35a6394`, the review fixes. `jarvis-29-33` contains `ticket-28`, so merging it brings 24 to 28 with it.

After the review: `npm run typecheck` passes, `npm test` passes (1540 passed, 4 skipped), and Playwright passes 88 of 88 on the whole suite. The vault lint is unchanged: 0 errors, 1 finding, 162 to do.

Built in `07798ec`. Main files: `MatrixSection.tsx` and `cluster-matrix.ts`. Full screen is the kit's `GSheet`. N is the setting `AGENTIC_OS_MATRIX_INLINE_CLUSTERS`, default 12, and the browser fixture sets it to 2. Tests: `tests/jarvis-cluster-matrix.test.ts` and `tests/browser/matrix.spec.ts`.

For the owner to confirm:
- "Most connected" is the sum of a cluster's relation totals.
- The clusters chosen are shown in matrix order.
- A label click in full screen focuses the cluster and closes the sheet.
- Whether full screen is open is not kept in the address.
