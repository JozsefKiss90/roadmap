# 26: Metrics and stack findings in the graph route

**What to build:** The knowledge-graph route also returns each node's authority, betweenness and whether it is an articulation point, and the five stack findings that say what the stack lacks or doubles up on. See the [Jarvis spec](../spec-jarvis.md), sections "Metrics", "Stack findings", the `similar` kind under "Knowledge Visualizer graph" and "Day-one state", stories 28–34, 60 and 61.

**Blocked by:** 25

**Status:** ready-for-agent

- [ ] PageRank (returned as authority), betweenness and articulation points are computed with FounderOS's own code, kept with its MIT notice. They run over the whole catalogue whatever a tool's status, over the six cross-reference kinds, undirected and unweighted.
- [ ] `similar` is computed from each tool's capability sentence. It enters no metric and no cluster relation, and is off in the drawing by default. Its thresholds start at FounderOS's values.
- [ ] The five stack findings follow the spec's table: uncovered need, single-tool need, running duplicates, bridge (top N by betweenness, N a setting defaulting to 12) and possible overlap. Each finding is one entry with its rule, severity, targets and how it is fixed.
- [ ] Findings are sorted by severity, then by number of targets. Stack findings are returned apart from the lint grade.
- [ ] Route tests against fixtures: each finding with its targets and none when its rule does not hold; the three metrics on a graph small enough to work out by hand; unchanged metrics and changed findings after a promote; the day-one fixture, where every need is uncovered.
- [ ] The `similar` thresholds are run once against the real catalogue and the result recorded in the Agentic OS repo. If that run is mostly noise, `similar` and the possible-overlap finding are cut, and the cut is recorded there.
