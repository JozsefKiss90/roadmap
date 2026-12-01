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

**Depth.** A ticket's depth is 0 when it has no blockers, otherwise one more than the deepest of its blockers. A blocker that names no ticket in the packet is left out of the depth and gets no arrow; name it in the "Drawn from" card. Tickets that block each other in a cycle have no depth: put them in a last lane, `Blocking cycle`, and name the cycle in the same card.

**Lanes.** One lane per depth, top to bottom: `No blockers`, then `Blockers 1 deep`, `Blockers 2 deep` and so on. A lane holds six tickets at most (`col` 0 to 5); a seventh starts a further lane with the same label and ` (continued)`.

**Nodes.** One per ticket in the packet, in number order within its lane, `col` counting from 0.

| Field | Value |
|---|---|
| `id` | `t<number>` |
| `type` | by the ticket's `state`: `resolved` → `backend`, `claimed` → `messagebus`, `blocked` → `security`, `open` → `frontend` |
| `label` | `<number> <title>`; a title over 22 characters is cut at the last whole word that fits and ends with `…` |
| `sublabel` | `<type> · <status>`, with `ticket` standing for the type `implementation`, and ` · frontier` added when the number is in the packet's `frontier` |
| `emphasis` | `true` when the number is in the frontier |
| `explanation` | the full title |
| `sources` | one entry: the ticket's `file`, with `line` and `end_line` from its `header`, labelled `ticket <number>` (see Uncommitted tracker files in the skill) |

**Edges.** One per blocker of each ticket, from the blocker to the ticket it blocks: `{ "id": "b<blocker>-<ticket>", "from": "t<blocker>", "to": "t<ticket>" }`. No labels, routes or other edges. Done when the edge ids are exactly the packet's blocker pairs: none added, none dropped.

**Cards.** Two:

- `How to read this` (cyan): "An arrow runs from a blocker to the ticket it blocks" and "Frontier: open, unblocked and unclaimed, lowest number first".
- `Drawn from` (amber): the commit, the uncommitted files of the effort by name or "nothing uncommitted", and any blocker that names no ticket.

## Deliver

```bash
node <archify>/bin/archify.mjs finalize workflow <folder>/candidate.json <folder>/frontier.html --repo-root . --quality standard --json
```

Drop `--repo-root .` when no node has `sources`. Delivered means all four gates pass and, with `--repo-root`, `repositoryReferences.status` is `verified` with a count equal to the nodes that carry `sources`.

## Report

Name the frontier tickets by number and title, the count in each state, and the page's path as a link.
