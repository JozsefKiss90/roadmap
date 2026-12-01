# Frontier map

One Archify `workflow` diagram of an effort's tickets: where each stands, what blocks what, and what can be picked up next. It needs the packet alone.

Before the first candidate of a session, read Archify's workflow schema and common schema (`schemas/workflow.schema.json`, `schemas/common.schema.json` in the Archify skill) for field shapes.

## The candidate

`schema_version` 2, `diagram_type` `workflow`.

**Meta.** `title` is `Frontier map: <effort>`. `quality_profile` is `standard` and `animation` is `none`: a blocker graph is dense, and the showcase profile's crossing rules refuse it. `output` is `<folder>/frontier.html`. `subtitle` and `repository` follow the skill's Grounding. Rename the legend to the states:

```json
"legend": { "entries": {
  "backend": { "label": "Resolved" }, "messagebus": { "label": "Claimed" },
  "security": { "label": "Blocked" }, "frontend": { "label": "Open" } } }
```

**Depth.** A ticket's depth is 0 when it has no blockers, otherwise one more than the deepest of its blockers. A blocker that names no ticket in the packet is left out of the depth and gets no arrow. Tickets that block each other in a cycle (a `blocking-cycle` fault names them) have no depth: put them in a last lane, `Blocking cycle`, with their arrows drawn as usual. A ticket that waits on a cycle without being in it goes in a lane of its own after that, `Behind a cycle`.

**Lanes.** One lane per depth, top to bottom: `No blockers`, then `Blockers 1 deep`, `Blockers 2 deep` and so on. A lane holds six tickets at most (`col` 0 to 5); a seventh starts a further lane with the same label and ` (continued)`.

**Nodes.** One per ticket in the packet and no other node, in number order within its lane, `col` counting from 0.

| Field | Value |
|---|---|
| `id` | `t<number>`; when a `duplicate-number` fault names the number, the tickets sharing it take `t<number>-1`, `t<number>-2` in the order of the fault's `files`, and an arrow to or from that number uses the first |
| `type` | by the ticket's `state`: `resolved` → `backend`, `claimed` → `messagebus`, `blocked` → `security`, `open` → `frontend` |
| `label` | `<number> <title>`; a title over 22 characters is cut at the last whole word that fits and ends with `…` |
| `sublabel` | `<type> · <status>`, with `ticket` standing for the type `implementation`, `no status` for a ticket with none, and ` · frontier` added when the number is in the packet's `frontier` |
| `emphasis` | `true` when the number is in the frontier |
| `explanation` | the full title |
| `sources` | one entry: the ticket's `file`, with `line` and `end_line` from its `header`, labelled `ticket <number>` (see Uncommitted tracker files in the skill) |

**Edges.** One per blocker of each ticket, from the blocker to the ticket it blocks: `{ "id": "b<blocker>-<ticket>", "from": "t<blocker>", "to": "t<ticket>" }`. No labels, routes or other edges: `check` refuses an edge the packet lacks and a blocker pair with no edge.

**Cards.** Two, and a third when the packet's `faults` is not empty:

- `How to read this` (cyan): "An arrow runs from a blocker to the ticket it blocks" and "Frontier: open, unblocked and unclaimed, lowest number first".
- `Drawn from` (amber): the commit, the uncommitted files of the effort by name or "nothing uncommitted".
- `Faults (<count>)` (rose): one item per fault kind present, in the packet's order: the kind in plain words, its count, then each fault's `message` as the packet prints it, joined by `; `. Past five faults of one kind, give the first five messages and `and <n> more`. An effort with faults is still drawn and delivered; a fault is never a reason to stop.

Every ticket a fault names in its `tickets` also begins its `sublabel` with `fault · `, after `uncommitted · ` when both apply, so a fault past the first five is still marked on its ticket.

## Deliver

```bash
node <skill>/scripts/scope.mjs check <folder>/candidate.json <folder>/packet.json --page frontier-map
node <archify>/bin/archify.mjs finalize workflow <folder>/candidate.json <folder>/frontier.html --repo-root . --quality standard --json
```

`check` first; `finalize` only once it exits 0 with every warning displayed. Beyond the skill's Grounding, `--page frontier-map` holds the page to the packet: every ticket has its node, in its state's `type`, the frontier marks are the packet's `frontier`, and the edges are exactly the blocker pairs.

Drop `--repo-root .` when no node has `sources`. Delivered means all four gates pass and, with `--repo-root`, `repositoryReferences.status` is `verified` with a count equal to the nodes that carry `sources`.

## Report

Name the frontier tickets by number and title, the count in each state, the faults by kind with their counts, and the page's path as a link.
