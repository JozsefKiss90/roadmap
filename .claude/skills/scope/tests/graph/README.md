# Sample graph

`trail.json` stands in for Graphify in the helper's tests, which never run it.

It is the graph Graphify 0.9.124 builds, without a model, over the `wayfinder` sample effort (`graphify update` on a folder holding `samples/wayfinder` as `.scratch/`): one node per file and per heading, with `contains` and `references` edges tagged `EXTRACTED`. Three concept nodes and three edges were then added by hand in the shape Graphify's model pass writes (`"_origin": "semantic"`), one edge per confidence tag:

| Edge | Tag |
|---|---|
| `Answer` of ticket 01 → `Trailhead` | `EXTRACTED` |
| `Climb` (ticket 03) → `Trailhead` (ticket 01) | `INFERRED`, score 0.75 |
| `Trail end` (map) → `Climb` (ticket 03) | `AMBIGUOUS`, score 0.2 |

Community fields were removed; nothing reads them.
