# 05: A graph for one effort

**What to build:** The skill can build, update and query a Graphify graph that covers one effort alone, so that later scope pages can ask what relates to what without the other efforts diluting the answer. See "Graphs" in the [scope pages spec](../spec.md).

A graph covers the effort's markdown, the root glossary and the ADRs. It is kept in an ignored folder and named explicitly on each query, leaving the project's default graph location free. The first build is confirmed with the partner.

This is also where the spec's three unverified points are settled. Build a graph over the observability effort and record what happened in a comment on this ticket: whether a graph can be built to and queried from a non-default location, whether markdown headings arrive as nodes with usable source locations, and what the build cost. If any of the three fails, say what the later page tickets must do differently before they start.

**Blocked by:** 02

**Status:** ready-for-agent

- [ ] The skill builds a graph for a named effort, covering its markdown, the glossary and the ADRs
- [ ] PDFs, images and exports are left out unless the partner asks for them
- [ ] Before a first build the partner is shown the number of files and can decline
- [ ] A later run re-reads only files that changed
- [ ] The graph is stored where git ignores it and does not occupy the project's default graph location
- [ ] A query, a path and an explain each run against the per-effort graph
- [ ] A page that needs a graph and finds none says so and offers to build it
- [ ] The skill can tell when a graph is older than the newest file in its effort
- [ ] The three unverified points are answered in a comment on this ticket, with the build cost for the observability effort
- [ ] A small graph file holding edges of all three confidence tags is saved with the helper's tests for later tickets to use
