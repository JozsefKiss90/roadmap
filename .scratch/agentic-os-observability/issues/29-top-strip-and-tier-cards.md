# 29: The top strip and the tier cards

**What to build:** The top strip says how far the Agentic OS has come and whether the vault is sound, and the eight tier cards compare the tiers at a glance. The page keeps these numbers current without a server process watching files. See the [Jarvis spec](../spec-jarvis.md), sections "Layout", "What Jarvis shows for the three axes" and "Read-only routes", stories 2–9, 62 and 63.

**Blocked by:** 26, 27

**Status:** ready-for-agent

- [ ] The strip shows catalogued, implemented and retired counts, the lint grade as errors, findings and to-dos, uncovered needs, unlinked tools and the snapshot's matrix commit, from the summary and graph routes.
- [ ] The in-attention slot reads "not checked", never a count.
- [ ] Eight tier cards, T0 to T7 left to right, each show catalogued, implemented and retired counts. A click on a card focuses its tier. No attention mark is drawn while no health route exists.
- [ ] The page polls the summary and graph routes when the window regains focus and on a slow interval. There is no file watcher and no server push.
- [ ] Nothing on the page writes, runs a command or calls anything that acts.
- [ ] Playwright: the strip and cards on the fixture vault and the day-one fixture, with "not checked" in the strip; a changed fixture shows on the next poll; a tier card focuses from the keyboard. Alfa passes.
