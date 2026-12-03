# 33: The Ranking section

**What to build:** The Ranking lists every node with its kind, tier, cluster, status, degree, authority, betweenness and days since its last move, sortable by each column, so a partner can find the most central or the most neglected tools. See the [Jarvis spec](../spec-jarvis.md), section "Metrics", stories 24 and 36.

**Blocked by:** 26, 27

**Status:** ready-for-agent

- [ ] The table holds every node with the columns above. Days is empty for a catalogued tool.
- [ ] Each column sorts both ways, from the mouse and from the keyboard, and the sorted column is announced.
- [ ] A click on a row focuses the node.
- [ ] `section=ranking` survives a reload.
- [ ] Playwright: sorting by authority and by days on the fixture vault; a row focuses from the keyboard. Alfa passes.
