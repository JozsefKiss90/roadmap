# 06: Ticket scope page

**What to build:** A partner names a ticket by its number and gets one explainer page to read before working it: the ticket's question, its blockers with their answers in brief, and the spec sections, map lines, ADRs and glossary terms it touches. Every item names its file and heading. See "Ticket scope page" in the [scope pages spec](../spec.md).

This is the first page that draws relations from the graph, so it also brings the graph rules into `check` and fixes the one visual treatment for inferred relations that every later page reuses.

**Blocked by:** 03, 04, 05

**Status:** ready-for-agent

- [ ] The page shows the ticket's question and, for each blocker, its status and a brief of its answer
- [ ] Items the ticket links to directly come from the packet's links, not from the graph
- [ ] Items found through the graph are listed with their file and heading
- [ ] Items found only by inference are marked and kept apart from linked ones
- [ ] `check` accepts a graph file; an edge not in the packet must be in the graph, or it is a fault
- [ ] An edge the graph marks inferred and the candidate does not mark inferred is a fault
- [ ] An edge the graph marks ambiguous and the candidate draws is a fault
- [ ] Ambiguous edges are left off the page and counted in a note on it
- [ ] A graph older than the newest file in the effort is a warning shown on the page
- [ ] Tests cover an unmarked inferred edge and a drawn ambiguous edge, using the saved graph file
- [ ] The treatment for inferred relations is defined once in the skill
- [ ] The same content is available as compact structured data for an agent
- [ ] A ticket scope page for a ticket of the observability effort passes `check` and `finalize`, and reads correctly against the files
