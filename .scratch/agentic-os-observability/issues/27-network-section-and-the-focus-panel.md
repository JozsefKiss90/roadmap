# 27: The Network section and the focus panel

**What to build:** The centre shows the galaxy: every tool in the catalogue as a star in a nested radial, catalogued stars dimmed, with needs, cluster marks and ribbons. A click on any node fills the focus panel with what it is and where it stands, and the section and focus survive a reload. See the [Jarvis spec](../spec-jarvis.md), sections "Drawing status", "What Jarvis shows for the three axes", "Page state in the address" and "Moving from a star", stories 11–19, 27, 36–43 and 60.

**Blocked by:** 24, 26

**Status:** ready-for-agent

- [ ] The Network section draws a wedge per tier divided into arcs for its clusters, with free notes in a ninth wedge. A star's size and distance from the centre are set by its authority.
- [ ] Every tool is drawn whatever its status. A catalogued star is small and faint; implemented and retired are marks drawn over it. Needs sit in their home cluster, hollow when uncovered and filled when covered. A cluster is a mark inside its arc.
- [ ] Ribbons join constellations that share cross-references. A focused node shows its two-hop neighbourhood.
- [ ] Each node kind differs by shape as well as by colour, read from the kind registry. The prototype's placeholder marks are used until ticket 37.
- [ ] The section tabs are shown, with Network live. `section` and `focus` are kept in the query string; an unknown section falls back to Network, and an unknown focus id is dropped with a "not found" message.
- [ ] A click on a star, a need, a cluster mark or a tier label fills the focus panel with kind, name, id, tier and cluster; for a tool, status, presence, best fit, decision class and days since the last move; for a cluster or tier, its counts; for a need, its serving tools with best fit marked. The empty panel says what to click.
- [ ] Active and health read "not checked", and no attention, active or idle mark is drawn. The reading is derived once, by the `reading()` shape in the spec, so a later health route switches it on.
- [ ] Playwright, at 1440 px against the fixture vault and the day-one fixture: catalogued stars are drawn and dimmed; a click on a star fills the focus panel; the section and focus survive a reload; every node can be focused from the keyboard. Alfa passes.
