# Decision trace

One Archify `timeline` of one decision: the answer of the ticket that settled it, its line on the wayfinding map, each spec section that links to the ticket, the specs and ADRs the ticket itself links to, and the spec sections and ADR paragraphs only the graph relates to it. Each step carried beyond the map says whether it restates the decision, differs from it, states something this ticket's answer does not settle, or only touches it. It needs the packet; the graph adds the steps no link states.

A decision is named by the ticket that settled it. Before the first candidate of a session, read Archify's timeline schema and common schema (`schemas/timeline.schema.json`, `schemas/common.schema.json` in the Archify skill) for field shapes.

## The trace

When the partner names no ticket, list the decisions and ask which:

```bash
node <skill>/scripts/scope.mjs trace <folder>/packet.json
```

It prints the map's "decisions so far" lines with their tickets, and `answered`: the number of every ticket that has an answer, on the map or not.

Settle the graph as [graph.md](graph.md) says. With no graph, or one with the structure layer alone, the trace is drawn from the packet's links only, and the "Drawn from" card says so. Then, from the repository root:

```bash
node <skill>/scripts/scope.mjs trace <folder>/packet.json <number> [<graph>/graphify-out/graph.json] > <folder>/trace.json
```

Exit code 2 means there is nothing to trace: no such ticket, a ticket with no answer yet, or a packet or graph that cannot be read. Report the `error` and stop. Exit code 3 means several tickets share the number: show the partner the `candidates` it prints, ask which, and run again with that ticket's `file` in place of the number, here and for `check`'s `--ticket`.

| Field | Holds |
|---|---|
| `ticket` | number, title, type, status, state, file, header |
| `steps` | the steps in the order below; each has `id`, `kind`, `place`, `at` and `uncommitted`, then what its kind adds |
| `absent` | what the trace lacks, in words to copy: no wayfinding map, or no line on it for the ticket |
| `graph` | null without a graph; otherwise `ambiguous`, how many ambiguous relations were left off |
| `faults` | the packet's faults that name the ticket |

| Step `kind` | `id` | The place | Adds | From |
|---|---|---|---|---|
| `answer` | `answer` | the ticket's Answer section | | the packet |
| `map` | `map` | the ticket's "decisions so far" line | `title` | the packet |
| `spec` | `spec-1`, `spec-2` … | a spec section that links to the ticket; for a link above the first section, the spec's opening | `links` | the packet's links |
| `linked` | `linked-1` … | a spec section or an ADR the ticket itself links to; an ADR is the whole file | `links` | the packet's links |
| `related` | `related-1` … | a spec section or ADR paragraph the graph relates to the ticket by a relation it read directly | `via`, `no_ticket_linked` | the graph |
| `inferred` | `inferred-1` … | the same, by inference only | `via`, `no_ticket_linked` | the graph |

A place the packet links with the ticket, in either direction, is never a step of the graph: the packet states it. `no_ticket_linked` is true for a spec section from which the packet has no link to any ticket at all: the spec says something there that it traces to no ticket.

`at` is when the place's lines were last changed: the latest commit that wrote one of them, or, for an uncommitted file, when the file was last saved. `uncommitted` is true for a file in the packet's `uncommitted` list, for a file outside the effort that git reports as changed or never committed, and for every file outside git. A step whose `at` is null could not be timed: run the command from the repository root.

The times are not when the decision travelled. A place written before the ticket was answered, or several places committed together, stand where their lines put them. The page says so, and the order to read the steps in is the order of the lanes.

## The candidate

`schema_version` 1, `diagram_type` `timeline`.

**Meta.** `title` is `Decision trace: <number> <title>`. `evidence` is `observed`: the times are git's and the files'. `timezone` is `UTC`, `quality_profile` is `standard`, `animation` is `none`, `output` is `<folder>/trace.html`. `subtitle` and `repository` follow the skill's Grounding.

**Lanes.** Those in use and no other, from this list, in this order, under these labels: `ticket` (`Ticket`), `map` (`Wayfinding map`), `spec` (`Specs`), `linked` (`Linked from the ticket`), `graph` (`Related by the graph`), `inferred` (`Inferred by the graph`).

**Events.** One per step and no other.

| Field | Value |
|---|---|
| `id` | the step's `id` |
| `at` | the step's `at`, as printed |
| `lane` | by the step's `kind`: `answer` → `ticket`, `map` → `map`, `spec` → `spec`, `linked` → `linked`, `related` → `graph`, `inferred` → `inferred` |
| `kind` | `action` for the answer, `alert` for a step whose title begins `Differs · ` or `Not settled · `, otherwise `default` |
| `title` | see below; keep it under 40 characters |
| `detail` | one or two sentences from the cited lines. For a step whose `no_ticket_linked` is true it also holds, word for word, "No ticket is linked from this section."; no other step says so |
| `sources` | the step's `place`: `path`, `line`, `end_line`, labelled by its heading (see Uncommitted tracker files in the skill) |

For the title, read the ticket's answer and the step's lines, and no further:

- `answer`: `Answered: <the decision in a few words>`. `map`: `On the map: <a few words>`.
- `spec`, `linked`, `related` and `inferred`: the title begins with one of four verdicts.
  - `Restates · ` when the place says what the answer says, or only names the ticket.
  - `Differs · ` when it says something the answer contradicts. The `detail` gives both statements, the ticket's first.
  - `Not settled · ` when it states something on the decision's matter that this ticket's answer does not settle. Another ticket may settle it: the verdict is about this answer alone.
  - `Touches · ` when it is about something else and only shares a tool or a term with the decision. Say in the `detail` what it is about.
- An `inferred` step puts `Inferred · ` before its verdict, as the skill's "Relations from the graph" says for an explainer item, and sits in the `inferred` lane.

An event that begins `Differs · ` or `Not settled · ` cites two sources: its own place and the ticket's answer (the `answer` step's place), so both sides can be opened.

A step whose `uncommitted` is true carries no entry in `sources` for that file. Its `detail` holds `Source: <path>:<line>-<end_line> (uncommitted)` instead, once for each uncommitted place it cites, and the "Drawn from" card lists the file. A `linked` step whose place has `line` null is a file that is not where the helper runs: its `detail` names the file in backticks and it cites nothing.

**Cards.**

Only these, once each.

- `How to read this` (cyan): word for word, "Each event stands at the time its cited lines last changed, not when the decision reached that place"; then "Read the lanes top to bottom for the way the decision is carried", "Restates, Differs, Not settled and Touches are a reading of the cited lines against this ticket's answer", and, when the page has an inferred step, the sentence the skill gives for inferred relations on an explainer.
- `Drawn from` (amber): the commit, the uncommitted files of the effort by name or "nothing uncommitted", the graph's path or "no graph: links only", every entry of `absent` word for word, the ambiguous note when `graph.ambiguous` is above zero, and every warning `check` prints, word for word.
- `Faults (<count>)` (rose): each fault's `message`. Present exactly when `faults` is not empty.

## Deliver

```bash
node <skill>/scripts/scope.mjs check <folder>/candidate.json <folder>/packet.json [<graph>/graphify-out/graph.json] --page decision-trace --ticket <number>
node <archify>/bin/archify.mjs finalize timeline <folder>/candidate.json <folder>/trace.html --repo-root . --quality standard --json
```

Give `check` the graph exactly when `trace` was given it. `check` first; `finalize` only once it exits 0 with every warning displayed. Drop `--repo-root .` when no event has `sources`.

Run both from the repository root. `check` holds the page to the steps, their times, lanes, kinds and places, the lanes and cards themselves, the form of each verdict, that a differing place cites both sides, and the sentence for a section no ticket is linked from. The verdict itself is your reading: it is not checked.

## Report

Say in one line what was decided and where it is carried, count the steps by kind, name every step that differs or was not settled, and every section no ticket is linked from, with its place, give the count of ambiguous relations left off, and the page's path as a link.
