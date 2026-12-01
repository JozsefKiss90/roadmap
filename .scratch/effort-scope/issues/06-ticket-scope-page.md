# 06: Ticket scope page

**What to build:** A partner names a ticket by its number and gets one explainer page to read before working it: the ticket's question, its blockers with their answers in brief, and the spec sections, map lines, ADRs and glossary terms it touches. Every item names its file and heading. See "Ticket scope page" in the [scope pages spec](../spec.md).

This is the first page that draws relations from the graph, so it also brings the graph rules into `check` and fixes the one visual treatment for inferred relations that every later page reuses.

**Blocked by:** 03, 04, 05

**Status:** ready-for-agent

- [x] The page shows the ticket's question and, for each blocker, its status and a brief of its answer
- [x] Items the ticket links to directly come from the packet's links, not from the graph
- [x] Items found through the graph are listed with their file and heading
- [x] Items found only by inference are marked and kept apart from linked ones
- [x] `check` accepts a graph file; an edge not in the packet must be in the graph, or it is a fault
- [x] An edge the graph marks inferred and the candidate does not mark inferred is a fault
- [x] An edge the graph marks ambiguous and the candidate draws is a fault
- [x] Ambiguous edges are left off the page and counted in a note on it
- [x] A graph older than the newest file in the effort is a warning shown on the page
- [x] Tests cover an unmarked inferred edge and a drawn ambiguous edge, using the saved graph file
- [x] The treatment for inferred relations is defined once in the skill
- [x] The same content is available as compact structured data for an agent
- [x] A ticket scope page for a ticket of the observability effort passes `check` and `finalize`, and reads correctly against the files

## Comments

Built on 2026-12-01.

**Decisions**

- **The helper works out the page's content.** A new subcommand, `scope.mjs ticket <packet.json> <number> [<graph.json>]`, prints the ticket's question, its blockers with the place of each answer, the tickets that rest on it (`dependents`), the places the packet links it to and from, and the places only the graph relates it to, split into `related` (read directly) and `inferred`, with a count of ambiguous relations. This output is the compact data for an agent, and `check` holds the page to it. The model supplies wording only.
- **Only the concept layer counts as a graph relation.** The structure layer repeats headings and markdown links, which the packet states. A graph place that the packet already covers (a blocker's answer, a dependent's file as a whole, a linked place) is left out of the graph lists. What a ticket blocks is a packet fact: the first page took it from the graph, and the review caught that.
- **A place** is a section of an effort file, or the paragraph the graph points at in a file outside the effort (a glossary term with its definition, a sentence of an ADR), under the nearest heading the graph has above it. It was one line until ticket 07's review, which found wording drawn from the uncited definition line.
- **The page is an explainer written as JSON**, not as an Archify markdown draft, so `check` can read it. Panels have fixed ids, a fixed order and fixed kinds of block: `question`, `blockers`, `dependents`, `linked`, `related`, `inferred`, `faults`, `drawn-from`. `check` refuses any other panel or block, a second panel of one id and a list item that is not plain text, so nothing can be stated where no rule reads it. `answer.scope` stands for the subtitle.
- **`check` takes the graph as a third path.** New rules: `graph/relation-missing`, `graph/inferred-unmarked`, `graph/ambiguous-drawn`, `graph/ambiguous-note`, and the warning `graph/stale`. The ticket scope page adds `ticket-scope/title`, `/panel`, `/question`, `/block`, `/blocker-dropped`, `/blocker-added`, `/dependent-dropped`, `/dependent-added`, `/not-linked`, `/item-dropped`, `/faults`, and is run with `--page ticket-scope --ticket <number>`.
- **Inferred relations, defined once** in the skill under "Relations from the graph": on a diagram the edge label begins with `inferred` and the variant is `dashed`; on an explainer the items sit in their own `inferred` panel and each begins with `Inferred · `. The ambiguous note is fixed: `Ambiguous relations left off this page: <count>`.
- **Completeness is checked.** A blocker, dependent, link or graph place left off the page is a fault, as is one added or a second item for one ticket. The faults panel must carry the packet's messages word for word.
- **A linked file with no lines** (an ADR, the glossary, a PDF, an image) stays in `linked` as a place with `line` null. Its item names the file in backticks and cites no source, since the packet holds no lines to check a citation against.
- **An explainer is checked only as the page it is.** Without `--page`, `check` exits 2 for an explainer: its text is free, and only a page's rules say whether it is grounded.
- **The subtitle is compared whole**, part for part with the date last, on every page. A line that only contained the right parts used to pass, including "no uncommitted changes in the effort" for a changed effort.
- **The ambiguous count** leaves out a relation to a place the page already shows through the packet or a stronger relation.
- **`graph/stale` covers every file the graph covers**: the effort's files and the glossary and ADR files its nodes name.
- **Ticket numbers** are accepted without the leading zero, by `ticket` and by `--ticket`.
- **Malformed input is exit 2**: a packet whose tickets lack their fields, and an explainer whose panels, blocks, items or entries are not lists.

**Acceptance**

- After the review fixes, two pages of agentic-os-observability were delivered at commit 84dbd8b, each with no finding from `check` with the graph, and `finalize explainer` passing validate, deliver and check (Archify runs no browser gate for explainers, so that gate reads `not-run`).
  - Ticket 04: one blocker, two dependents (05 and 08, from the packet), three linked places, six related places and one inferred (ADR 0004). `.archify/explainer-ticket-scope-agentic-os-observability-04-20261201-213000/ticket-scope.html`. It replaces the first page of 19:53, which listed tickets 05 and 08 from the graph.
  - Ticket 09: four blockers, two dependents, five linked places of which ADR 0005 is named without lines, nine related places, and the note "Ambiguous relations left off this page: 1". `.archify/explainer-ticket-scope-agentic-os-observability-09-20261201-213000/ticket-scope.html`. This is the first real page that carries the ambiguous note.
- Read against the files: the questions, the answers of the blockers in brief, map lines 34 and 38, the spec's opening lines, the sections of the outside-search research, ADRs 0002 and 0005 and the glossary lines say what the pages say. The dependents' headers say only that they are blocked, so their items read "waits on this ticket".
- Helper tests: 224 pass across all suites, of which 12 are for `ticket` and 37 for the graph rules and the ticket scope page.

**Left as is**

- The wording of an item (the brief of an answer, why a place is related), `answer.summary` and the items of the "drawn-from" panel other than the ambiguous note and warnings are not checked, as on the frontier map.
- `check` enforces the `inferred` label on a diagram edge, not the `dashed` variant.
- A relation the graph read directly but that is marked inferred is reported under `graph/relation-missing`, not a rule of its own.
- For a modified, uncommitted file, Archify shows the committed lines beside the citation, which can differ from the working file. The "drawn-from" panel names such files. The skill's "Uncommitted tracker files" now says this once, for explainers and diagrams apart.
- A link fragment is matched to a heading by a simple slug, not the packet's full anchor rules; a miss falls back to the whole file. A link without a fragment is the whole file too, which is why the spec is cited as lines 1 to 304.
- A source in the glossary or an ADR is accepted where the graph has a node on that line: the packet holds no lines of those files. The `graph/stale` warning is the guard when such a file changed after the graph was built.
- The explainer's browser gate is not run by Archify, so layout is checked by eye only.

**After ticket 07's review**

- Both pages were redrawn with each glossary term cited by its whole entry, and pass `check` and `finalize` again: `.archify/explainer-ticket-scope-agentic-os-observability-04-20261201-202342/ticket-scope.html` and `.archify/explainer-ticket-scope-agentic-os-observability-09-20261201-202342/ticket-scope.html`. The wording is unchanged; the 21:30 folders are superseded.
- A ticket number shared by two tickets is now refused with exit code 3 and the tickets listed; one is named by its file.
