# Skill chain

One Archify `workflow` diagram of the project's skills: which skill names which, and what each does with the tracker files. Where every other scope page asks about one effort, this one asks about the skills folder, and its packet is the **skills packet**, which the helper reads off the skill files.

Before the first candidate of a session, read Archify's workflow schema and common schema (`schemas/workflow.schema.json`, `schemas/common.schema.json` in the Archify skill) for field shapes.

## The skills packet

In step 2 of the skill, the effort in the folder name is `skills` and the packet comes from:

```bash
node <skill>/scripts/scope.mjs read --skills > <folder>/packet.json
```

A folder other than `.claude/skills` is given after `--skills`. The packet holds:

| Field | Holds |
|---|---|
| `skills_folder`, `commit`, `dirty`, `uncommitted` | what was read, as in an effort's packet; `uncommitted` lists skill files only |
| `skills[]` | every skill: `name`, `file`, `description`, `header` (its frontmatter lines), `names`, `tracker_paths`, `named_by` |
| `names[]` | a skill this one names: `skill`, `line` (the first line that names it), `lines`, `installed` |
| `tracker_paths[]` | a mention of `.scratch`, `GLOSSARY.md`, `docs/adr`, `docs/agents` or "the issue tracker": `path`, `line`, `root`, `access` |
| `chain`, `outside_chain` | the skills that name a skill, are named, or mention a tracker file; and the rest |
| `faults[]` | `missing-skill`: a skill names a skill that is not installed. Each has a `message` |

Two things in it are read by rule, and the page says so:

- **Naming.** A skill names another by a slash command of an installed skill (`/tdd`), in a sentence about the Skill tool (`Skill tool with "tdd"`), as "the `tdd` skill", or by a path to its file (`../tdd/SKILL.md`). Code blocks, HTML comments and a skill's own name are not counted. Every form but the slash command can show a skill that is not installed.
- **Tracker files.** The four paths, and the words "issue tracker": a skill that says them means wherever the project keeps its tickets, which here is `.scratch/` (`docs/agents/issue-tracker.md`).
- **Access.** `access` is `read` or `write` by the nearest such word before the path in its sentence, else `mention`. A line that names another skill before the path is about that skill, so it is a `mention`. It is a reading of one sentence, not of what the skill does.

## The candidate

`schema_version` 2, `diagram_type` `workflow`.

**Meta.** `title` is `Skill chain`. `quality_profile` is `standard` and `animation` is `none`. `output` is `<folder>/skill-chain.html`. `subtitle` reads `Skills <skills_folder> · commit <first seven> · <no uncommitted changes | uncommitted changes in the skills> · drawn <YYYY-MM-DD>`; `repository` follows the skill's Grounding. Rename the legend:

```json
"legend": { "entries": {
  "frontend": { "label": "Named by no skill" }, "backend": { "label": "Names and is named" },
  "messagebus": { "label": "Names no skill" }, "security": { "label": "Index skill" } } }
```

**Index skills.** A skill that names more than ten installed skills is an index of the others. It keeps its node; its arrows are left out, and a card says so.

**Nodes.** One per skill in the packet's `chain` and no other node.

| Field | Value |
|---|---|
| `id` | `s-<name>` |
| `type` | `security` for an index skill; else `frontend` when `named_by` is empty, `messagebus` when it names no installed skill, `backend` otherwise |
| `label` | the name; a name over 24 characters is its first 23 and `…` |
| `sublabel` | `names <count of installed skills it names> · named by <count>`, with `fault · ` before it when a fault names the skill, and `uncommitted · ` before that when its file is uncommitted |
| `explanation` | the description (`No description.` for none; cut to about 300 characters, the cut marked with `…`), then `Hands to: <skill> (line <line>), ….` for every installed skill it names in the packet's order, then `Tracker: <words> <root> (<place>); ….` in the Tracker files card's order and words, each part present only when it has entries, and nothing else: `check` reads it word for word |
| `sources` | the skill's `file` with its `header` range, labelled `skill <name>`; then up to two of the lines that name a skill, labelled `names <skill>` (Archify takes three sources at most; see Uncommitted tracker files in the skill, which holds for skill files too) |

**Edges.** One per installed skill a skill names, except from an index skill: `{ "id": "h-<from>--<to>", "from": "s-<from>", "to": "s-<to>" }`. No labels and no other edges. An arrow cannot carry a source, so its ground is the `(line <line>)` in the explanation of the skill it leaves: `check` refuses an arrow the packet lacks, a naming with no arrow, and a hand-off whose line is not stated.

**Lanes.** Layout is yours. Place a skill below the skills whose arrows enter it, so that most arrows run downward, breaking a cycle wherever it reads best; put the skills with no arrow drawn (named only by an index skill, or only mentioning tracker files) in the last lanes. Six nodes to a lane at most (`col` 0 to 5); a seventh starts a further lane.

**Cards.**

- `How to read this` (cyan): "An arrow runs from the skill that names another to the skill it names", "Each skill states the line that names the other, and what it does with the tracker files", and "Reads, writes and mentions are read off the nearest such word on the cited line".
- `Drawn from` (amber): the commit, the uncommitted skill files by skill name or "nothing", and `<n> of <total> skills take no part in the chain and are left out`, from `outside_chain` and `skills`.
- `Tracker files` (emerald), when any skill of the chain mentions one: one item per root, in the order `.scratch/`, `GLOSSARY.md`, `docs/adr/`, `docs/agents/`, `the issue tracker`, and within it one entry per skill in the packet's order, joined by `; `:

  `<root>: <name> <words> (<place>); …`

  `<words>` is `reads`, `writes` or `reads and writes` when any of the skill's mentions of that root has that `access`, else `mentions`. `<place>` is `line <n>`: the first line that reads it, or that writes it, or with neither the first mention. With both it is `lines <n>, <m>`, lower first.
- `Index skills` (violet), when there is one: `<name> names <count> skills: its arrows are left out, and its explanation lists them`.
- `Faults (<count>)` (rose), when the packet has faults: one item, `Skill not installed (<count>): ` and each fault's `message` joined by `; `; past five, the first five and `and <n> more`.

## A graph

The page needs no graph, and none is built for it: [graph.md](graph.md) says why. If a graph of the skills is given to `check` as a third path, an arrow the packet does not state is held to "Relations from the graph" in the skill, and the ambiguous note goes in the `Drawn from` card.

## Deliver

```bash
node <skill>/scripts/scope.mjs check <folder>/candidate.json <folder>/packet.json --page skill-chain
node <archify>/bin/archify.mjs finalize workflow <folder>/candidate.json <folder>/skill-chain.html --repo-root . --quality standard --json
```

`check` first; `finalize` only once it exits 0 with every warning displayed. Drop `--repo-root .` when no node has `sources`. Delivered means all four gates pass and, with `--repo-root`, `repositoryReferences.status` is `verified` with a count equal to the `sources` entries in the candidate.

## Report

Name the skills that start a chain (named by no skill), the index skills, the count of hand-offs drawn, the skills that write tracker files, the faults with their messages, how many skills were left out, and the page's path as a link.
