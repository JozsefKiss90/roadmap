# 07: Blast radius and decision trace pages

**What to build:** Two more scope pages on the ground the ticket scope page laid. See "Blast radius" and "Decision trace" in the [scope pages spec](../spec.md).

- **Blast radius.** A partner names a concept and gets an explainer page of the tickets, spec sections and ADRs that depend on it, closest first, so they know what to re-read before changing it.
- **Decision trace.** A partner names a decision and gets a timeline of how it travelled from the ticket that settled it to the map line and the spec sections that carry it, with the places where the spec says something no ticket settled.

Both reuse the grounding rules and the treatment for inferred relations unchanged.

**Blocked by:** 06

**Status:** ready-for-agent

- [x] Blast radius lists what depends on the named concept, each item with its file and heading
- [x] The list is ordered by how directly each item depends on the concept
- [x] A concept name that matches several things lists the candidates and draws no page
- [x] A concept name that matches nothing says so plainly and draws no page
- [x] Decision trace follows a decision from its ticket answer to its map line and to each spec section that links to the ticket
- [x] The ticket, map and spec steps of a trace come from the packet's links; only further relations come from the graph
- [x] A spec statement that no ticket settled is called out on the trace
- [x] A place where the spec and a ticket differ shows both with their sources
- [x] Each page is its own branch of the skill, loaded only when chosen
- [x] One blast radius page and one decision trace for the observability effort each pass `check` and `finalize`, and read correctly against the files

## Comments

Built on 2026-12-01 on the pattern ticket 06 set, then reworked the same day after the two reviews: the helper works out each page's content, `check` holds the page to it, and the model supplies wording only.

**Blast radius**

- **Command:** `scope.mjs blast <packet.json> <graph.json> <concept>`, run from the repository root. Exit 0 prints the radius, 3 lists the candidates when the name matches several concepts, 4 says no concept matches and no file writes the name (and that this is not "nothing depends on it"), 2 is a request it cannot answer.
- **What the files state comes first.** `named` lists every place whose text writes the concept's name: passages of the effort's markdown and paragraphs of the glossary and the ADRs. It is a plain search of the files with the glossary drift matcher (any case, plural, `_` or `-`), not a reading of the graph. A place listed there is in no later list.
- **Then the graph, in three tiers:** `direct` (one relation, read directly), `indirect` (two relations, the whole way read directly) and `inferred` (only reachable by a way with an inferred relation on it). A place with a directly read way is never in `inferred`, however short an inferred way is. Ambiguous relations are not followed; those that would have added a place are counted.
- **The graph cannot say which way dependence runs.** It is walked in both directions, and each relation is printed as the graph stores it (`from`, `relation`, `to`). The panels are titled "Where is it written?", "What does the graph relate to it directly?" and "What is related through one other concept?", and a page with graph places must carry a fixed sentence saying so.
- **Naming a concept:** an id, then a label exactly as given (with its note in brackets), then a whole name, then the words in a row. A name the graph has no concept for is still answered when a file writes it; the page then says the graph names no such concept.
- **Places:** a passage of an effort file is a section down to its first subsection. A place in a file outside the effort is the paragraph the graph or the search points at, so a glossary term is cited with its definition. This also changed the ticket scope page of ticket 06, whose two delivered pages were redrawn with the wider citations.
- **`check --page blast-radius --concept <name>`:** fixed panels once each and in order, fixed kinds of block, plain-text items, one place per item, each place once, the helper's order, the callout of the inferred panel. The structure rules are shared with the ticket scope page.

**Decision trace**

- **Command:** `scope.mjs trace <packet.json> [<number>] [<graph.json>]`, run from the repository root. Exit 2 for an unknown ticket or one with no answer, 3 when several tickets share the number (they are listed; one is named by its file). `ticket` and `check --ticket` behave the same way now.
- **Steps from the packet:** the answer, the map line, each spec section that links to the ticket, and each spec or ADR the ticket itself links to (`linked`, a lane of its own). **Steps from the graph:** spec sections and ADR paragraphs the packet links with the ticket in neither direction.
- **"No ticket settled" is defined as "no ticket is linked from this section".** A spec section the graph relates to the decision, from which the packet has no link to any ticket, carries `no_ticket_linked`, and its event must say "No ticket is linked from this section." word for word. This is narrower than the criterion: it is found only in sections the graph relates to the ticket, and a section can state something unsettled and still link to a ticket. The verdict `Not settled` remains the model's reading and now means "this ticket's answer does not settle it".
- **Times:** a step stands at the time its cited lines last changed (`git blame` at the packet's commit, or the file's save time when uncommitted, which now covers ADRs that were changed or never committed, and everything outside git). The page must carry a fixed sentence that these are not the times the decision reached each place.
- **`check --page decision-trace --ticket <number>`:** steps, times, places and the form of each citation (one rule shared with the frontier map), the lanes and cards as fixed sets, each event's kind, the verdict's form, both sources for `Differs` and `Not settled`, and the no-ticket sentence.

**Acceptance**

- **Blast radius of "Decision class":** 15 places write it (seven ticket sections in tickets 04, 05, 06, 07 and 09, three sections of the Markdown Engine spec, three ADRs, two glossary terms); the graph adds 2 direct, 8 through one other concept and 2 inferred. `check` printed no findings; `finalize explainer` passed validate, deliver and check with no diagnostics (Archify runs no browser gate for explainers). Page: `.archify/explainer-blast-radius-agentic-os-observability-decision-class-20261201-202342/blast-radius.html`. Every item was read against its cited lines, and the page was viewed as a screenshot.
- **Decision trace of ticket 09:** six steps: answer, map line 38, the spec's opening, ADR 0005 as a linked step, the spec's "Read-only routes" (not settled, no ticket linked, both sources) and ADR 0002 from the graph. One ambiguous relation is counted. `check` printed no findings; `finalize timeline` passed all four gates with 4 sources verified. Page: `.archify/timeline-decision-trace-agentic-os-observability-09-20261201-202342/trace.html`.
- **Helper tests:** 256 pass across all suites; 41 are for `blast` and its page and 34 for `trace` and its page.

**Boxes**

- **"Ordered by how directly each item depends on the concept" is left open.** The order is: places that write the concept, then one relation away, then two, then inferred. That is closeness of relation, not of dependence, which the graph does not record. On the real page seven of the eight places "through one other concept" hang on the vault lint command, so that panel is closer to "what the lint touches". Tick it if this order is what was meant.
- **"A spec statement that no ticket settled" is ticked** on the narrower definition above.
- **"A place where the spec and a ticket differ shows both"** is ticked on the rule and its tests: no place of the observability effort differs from ticket 09, so no real page shows one.

**Open question for the owner**

A timeline places events by time, and Archify's timeline has no other order. The answer and ADR 0005 share one commit time, the map and the spec share one save time, and ADR 0002 was written two weeks before the answer it touches. The lanes are in the order the decision is carried and the page says how to read them, but the axis does not show the travel. An ordered workflow diagram (answer → map → specs → linked → graph) would. Which should the decision trace be?

**Left as is**

- Reach is fixed at two relations. A hub such as "Jarvis" gives a long page.
- The search for a name is line by line: a name broken across two lines is not found, and irregular plurals are not matched.
- A step's time is the last change of any of its lines, so a later edit elsewhere in a section moves the step.
- The wording of items and details is unchecked, as on every scope page.
- The rework was written code first for `blast` and `trace`, with the regression tests added straight after; they were not each seen failing against the old code.
- **After a verification pass over the fixes (2026-12-02):** the claimed fixes were reproduced on the real pages. One more crash was fixed with a test: a packet whose `specs` or `wayfinding_map` are malformed is now exit 2. Still open, all on wording `check` does not read: panel titles are not held to the branch file's (the delivered blast radius page titles its first panel "What is the decision class?"), `answer.summary` and `answer.reasons` are free text, an extra uncited item in "drawn-from" passes, and a decision trace event may cite an extra in-packet source. `trace`'s `via` names the two concepts without the graph's direction. A place two relations away stays in `inferred` even when a fully direct route of three relations exists, since reach is capped at two.
