# 05: A graph for one effort

**What to build:** The skill can build, update and query a Graphify graph that covers one effort alone, so that later scope pages can ask what relates to what without the other efforts diluting the answer. See "Graphs" in the [scope pages spec](../spec.md).

A graph covers the effort's markdown, the root glossary and the ADRs. It is kept in an ignored folder and named explicitly on each query, leaving the project's default graph location free. The first build is confirmed with the partner.

This is also where the spec's three unverified points are settled. Build a graph over the observability effort and record what happened in a comment on this ticket: whether a graph can be built to and queried from a non-default location, whether markdown headings arrive as nodes with usable source locations, and what the build cost. If any of the three fails, say what the later page tickets must do differently before they start.

**Blocked by:** 02

**Status:** ready-for-agent

- [x] The skill builds a graph for a named effort, covering its markdown, the glossary and the ADRs
- [x] PDFs, images and exports are left out unless the partner asks for them
- [x] Before a first build the partner is shown the number of files and can decline
- [x] A later run re-reads only files that changed
- [x] The graph is stored where git ignores it and does not occupy the project's default graph location
- [x] A query, a path and an explain each run against the per-effort graph
- [x] A page that needs a graph and finds none says so and offers to build it
- [x] The skill can tell when a graph is older than the newest file in its effort
- [x] The three unverified points are answered in a comment on this ticket, with the build cost for the observability effort
- [x] A small graph file holding edges of all three confidence tags is saved with the helper's tests for later tickets to use

## Comments

### 2026-12-01: done

The skill's graph instructions are `graph.md` beside `SKILL.md`. A graph for an effort lives in `.scope-graphs/<effort>/`, which git now ignores. The status stays `ready-for-agent`, as on other finished implementation tickets.

**How a graph is laid out.** Graphify scans one folder and writes `graphify-out/` inside it. So the folder `.scope-graphs/<effort>/` holds a copy of the files the graph covers at their repository paths (the effort's markdown, `GLOSSARY.md`, `docs/adr/`), made with `rsync`, and Graphify runs on that folder. Every source path in the graph is then a path from the repository root, other efforts are never read, and binaries stay out because they are never copied.

**The three unverified points, on the observability effort** (19 files, about 27,000 words).

1. **A graph can be built to and queried from a non-default location: yes.** `graphify update .scope-graphs/<effort>` builds there, and `query`, `path`, `explain` and `section` all answer with `--graph <path>` from the repository root. No `graphify-out/` appeared at the root. An unknown name exits 4 and an ambiguous one 3, as Graphify documents.
2. **Markdown headings arrive as nodes with usable source locations: yes, and without a model.** Graphify's structural pass makes one node per file and per heading, with the file and the line of the heading, plus `contains` and markdown-link `references` edges, all tagged `EXTRACTED`. For this effort that is 184 nodes and 187 edges in a third of a second. Two limits: a heading node has its start line and no end line, and the graph is undirected with one edge between two nodes, so it cannot say which file links to which or on what line. The packet has both, which fits the spec's rule that nothing the packet states is taken from the graph.
3. **Cost.** The structural layer is free. The model pass, which adds named concepts and the inferred relations, took one subagent 175,346 tokens and six and a half minutes for the 19 files. It added 86 nodes and 169 edges: 158 `EXTRACTED`, 10 `INFERRED`, 1 `AMBIGUOUS`. The graph now has 270 nodes and 356 edges. Graphify dropped 8 edges whose ends it could not find and merged 13 that joined the same two nodes.

**What later page tickets must do differently.**

- **Two layers, asked for separately.** The spec assumed every graph needs a model pass. Pages that need only "which heading is in which file, and which file links to which" (much of the ticket scope page and the decision trace) can use the free layer or the packet's own links. Only pages that need concepts (blast radius, glossary drift) need the model pass. The first-build question to the partner therefore offers both layers, structure only, or nothing.
- **Inferred edges are few.** Ten in this effort. A page built around inferred relations will be thin; plan on the extracted ones.
- **The model pass is a custom route through the Graphify skill.** Its normal build passes only code files to the structural step, which would leave the headings out of the merged graph, so `graph.md` says to pass the markdown files there too. This was done once, by hand, for this build.
- **Glossary terms are headings.** Each glossary term is a heading node with its line, which is what ticket 09 needs for the defined terms, though that ticket asks the helper to read them.

**Checked.**

- A later structural run re-read 1 of 19 files after one file changed, added its new heading and kept all 169 model edges.
- For the model layer, Graphify's change detection named the one changed file. Its cache would also resend two files that produced no concept of their own in the first pass (the wayfinding map and the research file), so an update costs a little more than the changed files alone. The full incremental model run was not carried out, only its detection step.
- The staleness test (`find … -newer graph.json`) prints nothing for the fresh graph and every file against an older marker.
- The first build here was not put to the partner as a question, since this ticket asked for it; the skill asks from now on.
- Community labels were skipped. Scope pages do not use them.

**Sample graph.** `tests/graph/trail.json` is the structural graph Graphify builds over the `wayfinder` sample effort, with three concept nodes and three edges added by hand, one per confidence tag, in the shape the model pass writes. `tests/graph/README.md` says which is which.
