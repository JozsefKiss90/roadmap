# 26: Metrics and stack findings in the graph route

**What to build:** The knowledge-graph route also returns each node's authority, betweenness and whether it is an articulation point, and the five stack findings that say what the stack lacks or doubles up on. See the [Jarvis spec](../spec-jarvis.md), sections "Metrics", "Stack findings", the `similar` kind under "Knowledge Visualizer graph" and "Day-one state", stories 28–34, 60 and 61.

**Blocked by:** 25

**Status:** done

- [x] PageRank (returned as authority), betweenness and articulation points are computed with FounderOS's own code, kept with its MIT notice. They run over the whole catalogue whatever a tool's status, over the six cross-reference kinds, undirected and unweighted.
- [x] `similar` is computed from each tool's capability sentence. It enters no metric and no cluster relation, and is off in the drawing by default. Its thresholds start at FounderOS's values.
- [x] The five stack findings follow the spec's table: uncovered need, single-tool need, running duplicates, bridge (top N by betweenness, N a setting defaulting to 12) and possible overlap. Each finding is one entry with its rule, severity, targets and how it is fixed.
- [x] Findings are sorted by severity, then by number of targets. Stack findings are returned apart from the lint grade.
- [x] Route tests against fixtures: each finding with its targets and none when its rule does not hold; the three metrics on a graph small enough to work out by hand; unchanged metrics and changed findings after a promote; the day-one fixture, where every need is uncovered.
- [x] The `similar` thresholds are run once against the real catalogue and the result recorded in the Agentic OS repo. If that run is mostly noise, `similar` and the possible-overlap finding are cut, and the cut is recorded there.

## Comments

**2026-12-03, built by an agent.** Two commits on branch `ticket-26` of the Agentic OS repo (worktree `/home/jozsef/Code/agentic-os-t26`, branched from `ticket-25`, since 26 builds on 25): `365081f` and `e90433e` (review fixes). Not merged into `main` and not pushed. `npx tsc --noEmit` and the full `npx vitest run` pass (1454 tests, 3 skipped). Lint on the committed vault is unchanged (0 errors, 1 finding, 162 to do).

Where things are:

- `engine/graph/metrics.ts` (PageRank as authority, Brandes betweenness, Tarjan articulation points) and `engine/graph/similarity.ts` (tokeniser, stop list, TF-IDF, cosine, the similar pass): FounderOS's own code from commit `e26392c`, each with the full MIT notice and its changes named in the header.
- `engine/graph/findings.ts`: the five stack findings. `engine/graph/settings.ts`: the similar thresholds, the possible-overlap cut-off and the bridge count.
- `engine/core/order.ts`: `pairKey`, shared with ticket 25's relation counts.
- `docs/similar-first-run.md`: the first run against the real catalogue.
- Tests in `tests/graph-route.test.ts`, all through the route handler.

On the real vault: 940 nodes and 495 edges, 110 `similar` pairs, 56 articulation points. Findings: uncovered need (high, all 33 needs), possible overlap (low, 46 pairs), bridge (low, 12: N05, N02, N06, N08, langfuse, 6F, N15, agent-harness, N16, skill-creator-plugin, N18, N25).

**`similar` is kept.** Of the 46 possible overlaps, 24 are real overlaps the matrix lacks a group for (the three rerankers, the three managed embeddings, the three job queues, dagster and prefect, mypy and pyright, and more), 4 are related tools doing different jobs, and 18 are noise: plugins whose capability sentence is the same placeholder ("Listed in claude-plugins-official; contents not inspected"), which score 1.00, so no threshold removes them. The fix for those is in the matrix.

What the boxes do not say, and how they were read:

- `similar` pairs are returned in their own `similar` field, so `edges` stays the six cross-references and no relation or unlinked count can pick them up.
- Running duplicates is one finding, with each overlap group as a target (the spec's "one finding per rule" over story 30's "a finding for every overlap group").
- Each target carries an evidence string; each finding has `rule`, `severity`, `fixedBy` and a `fix` sentence. The registry gains a `drawn` field, off for `similar`.
- Ties after severity and target count fall back to the table's order.
- Tiers stay outside the metrics, as ticket 25's registry already said, and get 0, 0 and false.
- A retire's `replaces` edge changes the metrics; only a promote leaves them alone.

**2026-12-03, review fixes.**
- The similar pair and its shared terms are now one named type.
- A pair of ids is keyed one way, through `pairKey`.
- A finding's evidence numbers go through one formatter that rounds down to two places.
- A node outside the metrics gets a typed zero instead of a cast.
- A pair's shared terms are ordered by what they add, so reordering the matrix rows changes nothing. A test proves it.
- A test shows that a pair at about 0.51 is kept as `similar` but gives no possible-overlap finding.

Open points for the owner:

1. **A possible overlap needs a weight above 0.62.** That is FounderOS's duplicate cut-off, a second threshold the spec doesn't name. It is `possibleOverlapAbove` in `settings.ts`. Below it the pairs are about half noise, but they are only drawn, and the drawing has `similar` off by default.
2. **The bridge count is a named constant** in `settings.ts` (12), with no environment override.
3. **18 placeholder capability sentences** make identical plugins look alike. Writing real sentences for them in the matrix clears that noise.
4. **Merge order:** `ticket-26` contains `ticket-25`, so merging 26 brings 25 with it. The overlaps with `ticket-24` are the same as 25's (the README, `engine/core/`, the JSON Schema export test).
