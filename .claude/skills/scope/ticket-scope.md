# Ticket scope page

One Archify `explainer` about one ticket, to read before working it: its question, its blockers with their answers in brief, the tickets that rest on it, and the places in the effort, the ADRs and the glossary it is linked or related to. It needs the packet and the effort's graph.

The partner names the ticket by its number, with or without its leading zero; the page's folder carries the number after the effort. Before the first candidate of a session, read Archify's explainer schema (`schemas/explainer.schema.json` in the Archify skill) for field shapes. The candidate is written as JSON, not as an Archify markdown draft, so that `check` can read it.

## The ticket's scope

The page needs a graph of the effort: settle that first as [graph.md](graph.md) says. A graph with the structure layer alone is enough to draw the page; the `related` and `inferred` panels then stay empty, and the page says in its "drawn-from" panel that the graph has no concepts layer.

Then let the helper work out what belongs on the page:

```bash
node <skill>/scripts/scope.mjs ticket <folder>/packet.json <number> <graph>/graphify-out/graph.json > <folder>/ticket.json
```

Exit code 2 means the request could not be answered (no such ticket in the packet, or a packet or graph that cannot be read): report the `error` and stop. Exit code 3 means several tickets share the number, a `duplicate-number` fault: show the partner the `candidates` it prints, ask which, and run again with that ticket's `file` in place of the number, here and for `check`'s `--ticket`. `ticket.json` is also the page's content as compact data for an agent: hand it over as it is when an agent asks for a ticket's scope.

| Field | Holds |
|---|---|
| `ticket` | number, title, type, status, state, and `question`: the place of its question |
| `blockers` | each blocker's number, title, status, and `cite`: the place of its answer, or of its header when `answered` is false |
| `dependents` | each ticket the packet says is blocked by this one: number, title, status, and `cite`: the place of its header |
| `linked` | each place the packet links the ticket to (`out`) or from (`in`), with the links |
| `graph.related` | each place only the graph relates to the ticket, read directly; `via` names the two concepts and the relation |
| `graph.inferred` | the same, for places the graph relates only by inference |
| `graph.ambiguous` | how many ambiguous relations the graph has for the ticket to places nothing above puts on the page; they are not listed |
| `faults` | the packet's faults that name the ticket |

A place is `{ file, heading, line, end_line }`. In a file of the effort it is a whole section; in a file outside it (an ADR, the glossary) that the graph relates, it is the paragraph the graph points at (a glossary term with its definition, a sentence of an ADR), under the nearest heading above. Run the helper from the repository root: where the file cannot be read, the place is the one line alone. A file the ticket links to whose lines the packet does not hold (one outside the effort, a PDF, an image) is a place with `line` null: it is named, not cited.

What blocks the ticket and what it blocks are the packet's to state. A place the graph relates that only repeats one of those, or a link, is not listed again under `graph`.

Every place on the page is one of these. You read the cited lines and supply the wording: the question in a sentence, each answer in brief, and what each related place has to do with the ticket. Read no further than the cited lines for that.

## The candidate

`schema_version` 1, `diagram_type` `explainer`.

**Meta.** `id` is `ticket-scope-<effort>-<number>`, `title` is `Ticket <number>: <title>`, `output` is `ticket-scope.html`, `locale` is `en` (without it the page's own controls follow the system language). Set `repository` as the skill's Grounding says for a page with sources.

**Answer.** `summary` says in one or two sentences where the ticket stands: its state, what it waits on (`blockers`) and what waits on it (`dependents`), and nothing those fields do not hold. `scope` is the line Grounding gives for `meta.subtitle`; an explainer has no subtitle.

**Sources.** One entry per place cited: `{ "id", "title", "path", "lines": [line, end_line] }`. The title is `<file name> · <heading>`. An element cites a source by ending with `[](source:<id>)`. A file in the packet's `uncommitted` list is cited the same way, as the skill's "Uncommitted tracker files" says for explainers.

**Panels.** Only these ids, once each, in this order, each with only the blocks its row names: `check` refuses any other panel or block, so that nothing is stated where no rule reads it. Leave out a panel that would be empty, except `question` and `drawn-from`. Every list item is plain text.

| `id` | Title | Blocks |
|---|---|---|
| `question` | `What does ticket <number> ask?` | a `facts` block with exactly the entries `Type` and `Status`, in that order, as the packet has them (`no status` for none), then a `prose` block with the question in brief, citing `ticket.question` |
| `blockers` | `What does it rest on?` | one `list`; an item per blocker, `**<number> <title>** · <status>: <its answer in brief>`, citing the blocker's `cite`. For a blocker with `answered` false, the brief is `not answered yet` |
| `dependents` | `What rests on it?` | one `list`; an item per entry of `dependents`, `**<number> <title>** · <status>: <what it needs from this ticket, in brief>`, citing its `cite`. Take the brief from the dependent's header lines; when they do not say, write `waits on this ticket` |
| `linked` | `What links to it, and what does it link to?` | one `list`; an item per entry of `linked`, saying which way the link runs and what the place is, citing its `place`. A place with `line` null has no source: its item names the file in backticks, exactly as `place.file` has it |
| `related` | `What else does the graph relate it to?` | one `list`; an item per entry of `graph.related`, naming the concepts in `via` and citing its `place` |
| `inferred` | `What does the graph only infer?` | the `callout` the skill's "Relations from the graph" gives, word for word and with no title, then one `list`; an item per entry of `graph.inferred`, beginning `Inferred · ` and citing its `place` |
| `faults` | `Faults (<count>)` | one `list`; each fault's `message` as the packet prints it, one item each and nothing else. Present exactly when `faults` is not empty |
| `drawn-from` | `What was this drawn from?` | one `list`: the commit, the uncommitted files of the effort by name or "nothing uncommitted", the graph's path, the ambiguous note when `graph.ambiguous` is above zero, and every warning `check` prints, word for word |

Every item of the first six panels cites a source, but for a linked file with no lines. Every entry of `blockers`, `dependents`, `linked`, `graph.related` and `graph.inferred` has its one item, in its own panel and no other: `check` reports a place left off as well as one added, and a second item for one ticket.

## Deliver

```bash
node <skill>/scripts/scope.mjs check <folder>/candidate.json <folder>/packet.json <graph>/graphify-out/graph.json --page ticket-scope --ticket <number>
node <archify>/bin/archify.mjs finalize explainer <folder>/candidate.json <folder>/ticket-scope.html --repo-root . --json
```

`check` first; `finalize` only once it exits 0 with every warning displayed. Drop `--repo-root .` and `meta.repository` outside a git repository. A writing warning from `finalize` is repaired when the repair keeps the meaning; it does not stop delivery.

## Report

Say where the ticket stands in one or two lines, name its blockers and the tickets that rest on it with their statuses, give the count of linked, related and inferred places and of ambiguous relations left off, and the page's path as a link.
