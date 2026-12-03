# 33: The Ranking section

**What to build:** The Ranking lists every node with its kind, tier, cluster, status, degree, authority, betweenness and days since its last move, sortable by each column, so a partner can find the most central or the most neglected tools. See the [Jarvis spec](../spec-jarvis.md), section "Metrics", stories 24 and 36.

**Blocked by:** 26, 27

**Status:** done

- [x] The table holds every node with the columns above. Days is empty for a catalogued tool.
- [x] Each column sorts both ways, from the mouse and from the keyboard, and the sorted column is announced.
- [x] A click on a row focuses the node.
- [x] `section=ranking` survives a reload.
- [x] Playwright: sorting by authority and by days on the fixture vault; a row focuses from the keyboard. Alfa passes.

## Comments

**2026-12-03, built by an agent.** On branch `jarvis-29-33` of the Agentic OS repo (worktree `/home/jozsef/Code/agentic-os-int`), not merged into `main` and not pushed. Tickets 29 to 33 were built in parallel on branches `ticket-29` to `ticket-33`, all cut from `ticket-28`, then merged into `jarvis-29-33`. That branch has three commits of its own: `18ab312`, the last merge, which covers every section in the centre; `1329940`, a CSS block fix after the merge; and `35a6394`, the review fixes. `jarvis-29-33` contains `ticket-28`, so merging it brings 24 to 28 with it.

After the review: `npm run typecheck` passes, `npm test` passes (1540 passed, 4 skipped), and Playwright passes 88 of 88 on the whole suite. The vault lint is unchanged: 0 errors, 1 finding, 162 to do.

Built in `05183c3`. Main files: `RankingSection.tsx` (checked strictly) and `ranking-rows.ts`. Degree now comes from the graph route: `engine/graph/metrics.ts` computes it, and it is a required field on each node. Days comes from the route's `days`. Tests: `tests/ranking-rows.test.ts`, the degree case in `tests/graph-route.test.ts`, and `tests/browser/ranking.spec.ts`.

For the owner to confirm:
- The default sort is authority, highest first.
- The sort is not kept in the address.
- Authority shows 3 decimals and betweenness 1.
- The kit's `GTable` was not used, because it keeps its own sort and makes every row a tab stop.
