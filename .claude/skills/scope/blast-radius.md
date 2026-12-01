# Blast radius

One Archify `explainer` about one concept of an effort: first every place whose text writes the concept's name, then the tickets, spec sections, ADR paragraphs and glossary terms the graph relates to it, closest first, to re-read before changing it. It needs the packet and the effort's graph with its concepts layer.

The partner names the concept in their own words. Before the first candidate of a session, read Archify's explainer schema (`schemas/explainer.schema.json` in the Archify skill) for field shapes. The candidate is written as JSON, not as an Archify markdown draft, so that `check` can read it.

## The radius

Settle the graph first as [graph.md](graph.md) says. A graph with the structure layer alone cannot answer: the page needs the model pass.

Then let the helper work out what belongs on the page, from the repository root:

```bash
node <skill>/scripts/scope.mjs blast <folder>/packet.json <graph>/graphify-out/graph.json "<concept>" > <folder>/blast.json
```

| Exit code | Means | Do |
|---|---|---|
| 0 | the radius is printed | draw the page |
| 3 | the name matches several concepts; `candidates` lists each with its `id`, `label`, file and line | show the candidates to the partner, ask which, and run again with that `id` as the concept. Draw no page until one is chosen |
| 4 | no concept of the graph matches and no file writes the name | tell the partner so in the words of `error`, and that this is not "nothing depends on it". Draw no page |
| 2 | the request could not be answered | report the `error` and stop |

A name is matched against the graph's concepts: an `id` first, then a label written exactly as given, then a concept's whole name (a note in brackets does not count, nor do case, plural, `_` or `-`), then the concepts whose name holds the words in a row. A name no concept matches is still answered when a file writes it: `concept.in_graph` is then false and only `named` is filled.

| Field | Holds | Read from |
|---|---|---|
| `concept` | `id`, `label`, `in_graph`, and `place`: where the concept stands (null when `in_graph` is false) | the graph |
| `named` | each place whose text writes the concept's name, with the `lines` that write it; the concept's own place (`concept.place`) is left out, since the `concept` panel already cites it | the files: the effort's markdown, the glossary and the ADRs |
| `direct` | each further place one relation from the concept, read directly | the graph |
| `indirect` | each further place two relations away, the whole way read directly | the graph |
| `inferred` | each further place the graph reaches only by a way with an inferred relation on it | the graph |
| `ambiguous` | how many ambiguous relations were not followed and would have added a place; they are not listed | the graph |
| `faults` | the packet's faults that name a ticket on the page | the packet |

An item is `{ place, kind, ticket? }`, with `lines` under `named` and `distance` and `via` under the graph's three. `kind` is `ticket`, `spec`, `wayfinding-map`, `adr`, `glossary`, `markdown` or `other`. A place is a passage of an effort file (a section, down to its first subsection) or a paragraph of a file outside the effort. A place is listed once: one that writes the name is under `named` and in no later list. Each list is in the order to draw: `named` by kind in the order just given, then file and line; the other three by distance first.

`via` gives the last relation of each shortest way, as `from`, `relation`, `to`, in the direction the graph stores it. Word a relation in that direction and no other: "`from` `relation` `to`".

The graph keeps no direction of dependence: it relates a place to the concept, and either may depend on the other. A place two relations away is related to something related to the concept, no more. Say "depends on" only where the cited lines say so. Read no further than the cited lines for the wording.

## The candidate

`schema_version` 1, `diagram_type` `explainer`.

**Meta.** `id` is `blast-radius-<effort>-<concept in lower case with hyphens>`, `title` is `Blast radius: <concept.label>`, `output` is `blast-radius.html`, `locale` is `en`. Set `repository` as the skill's Grounding says for a page with sources.

**Answer.** `summary` says in one or two sentences how many places write the concept and how many more the graph relates to it. `scope` is the line Grounding gives for `meta.subtitle`.

**Sources.** One entry per place cited: `{ "id", "title", "path", "lines": [line, end_line] }`, the title `<file name> · <heading>`. An item cites its source by ending with `[](source:<id>)`. A file in the packet's `uncommitted` list is cited the same way, and the "drawn-from" panel names it.

**Panels.** Only these ids, once each, in this order, each with only the blocks given. Leave out a panel that would be empty, except `concept` and `drawn-from`.

| `id` | Title | Blocks |
|---|---|---|
| `concept` | `What is <label>?` | `prose` blocks saying what the concept is, from the lines of `concept.place`, each citing that place and no other. When `in_graph` is false: one `prose` block that cites nothing and holds, word for word, "The graph names no such concept: the places listed are those whose text writes the name." |
| `named` | `Where is it written?` | one `list`; an item per entry of `named`, in its order: `**<what the place is>**: <what the place says of the concept, from the lines in `lines`>` |
| `direct` | `What does the graph relate to it directly?` | one `list`; an item per entry of `direct`, in its order: `**<what the place is>**: <the relation in `via`, in its direction>` |
| `indirect` | `What is related through one other concept?` | one `list`; an item per entry of `indirect`, in its order, naming the concept it goes through |
| `inferred` | `What does the graph only infer?` | as the skill's "Relations from the graph" says: its `callout`, then one `list`; an item per entry of `inferred`, in its order |
| `faults` | `Faults (<count>)` | one `list`; each fault's `message` as the packet prints it. Present exactly when `faults` is not empty |
| `drawn-from` | `What was this drawn from?` | one `list`: the commit, the uncommitted files of the effort by name or "nothing uncommitted", the graph's path, the ambiguous note when `ambiguous` is above zero, every warning `check` prints, word for word, and, when the page lists a place under `direct`, `indirect` or `inferred`, word for word: "The graph keeps no direction: a place it relates to the concept may depend on it, or the concept on the place." |

"What the place is" names the ticket by number and heading (`Ticket 05 · Generator and lint`), or the file and heading for any other kind. Every list item is plain text and cites one place, its own, once. Every entry of the four lists has its item, in its own panel and in the helper's order: `check` reports a place left off, added, listed twice, out of order or in the wrong panel, and a block of any other kind.

## Deliver

```bash
node <skill>/scripts/scope.mjs check <folder>/candidate.json <folder>/packet.json <graph>/graphify-out/graph.json --page blast-radius --concept "<concept.id, or the name when in_graph is false>"
node <archify>/bin/archify.mjs finalize explainer <folder>/candidate.json <folder>/blast-radius.html --repo-root . --json
```

`check` first, from the repository root; `finalize` only once it exits 0 with every warning displayed. Drop `--repo-root .` and `meta.repository` outside a git repository. A writing warning from `finalize` is repaired when the repair keeps the meaning; it does not stop delivery.

## Report

Name the concept and where it stands, give the count of places that write it, of direct, indirect and inferred places and of ambiguous relations not followed, name the tickets among the places that write it, and give the page's path as a link.
