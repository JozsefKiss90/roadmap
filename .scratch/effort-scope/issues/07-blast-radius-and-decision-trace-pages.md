# 07: Blast radius and decision trace pages

**What to build:** Two more scope pages on the ground the ticket scope page laid. See "Blast radius" and "Decision trace" in the [scope pages spec](../spec.md).

- **Blast radius.** A partner names a concept and gets an explainer page of the tickets, spec sections and ADRs that depend on it, closest first, so they know what to re-read before changing it.
- **Decision trace.** A partner names a decision and gets a timeline of how it travelled from the ticket that settled it to the map line and the spec sections that carry it, with the places where the spec says something no ticket settled.

Both reuse the grounding rules and the treatment for inferred relations unchanged.

**Blocked by:** 06

**Status:** ready-for-agent

- [ ] Blast radius lists what depends on the named concept, each item with its file and heading
- [ ] The list is ordered by how directly each item depends on the concept
- [ ] A concept name that matches several things lists the candidates and draws no page
- [ ] A concept name that matches nothing says so plainly and draws no page
- [ ] Decision trace follows a decision from its ticket answer to its map line and to each spec section that links to the ticket
- [ ] The ticket, map and spec steps of a trace come from the packet's links; only further relations come from the graph
- [ ] A spec statement that no ticket settled is called out on the trace
- [ ] A place where the spec and a ticket differ shows both with their sources
- [ ] Each page is its own branch of the skill, loaded only when chosen
- [ ] One blast radius page and one decision trace for the observability effort each pass `check` and `finalize`, and read correctly against the files
