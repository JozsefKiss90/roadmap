# 31: The Matrix section

**What to build:** The Matrix section reads the relations between clusters as numbers: a cluster-by-cluster grid with the most connected clusters inline and all of them in full screen. See the [Jarvis spec](../spec-jarvis.md), the cluster relation under "Knowledge Visualizer graph", stories 20 and 21.

**Blocked by:** 27

**Status:** ready-for-agent

- [ ] The section shows the N most connected clusters inline, N a setting defaulting to 12, and every cluster in a full-screen view.
- [ ] A cell shows the relation's total and its per-kind counts as evidence.
- [ ] A click on a row or column label focuses the cluster.
- [ ] `section=matrix` survives a reload.
- [ ] Playwright: the grid on the fixture vault, the full-screen view opened and closed from the keyboard. Alfa passes.
