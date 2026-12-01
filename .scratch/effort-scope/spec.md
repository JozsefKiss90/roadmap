# Spec: scope pages for an effort

Status: ready-for-agent

This spec covers a set of small, on-demand views over one effort in the local issue tracker: its tickets, map, specs and the skills that work them. Graphify finds what is related, Archify draws it, and one helper command keeps both honest. The work under `.scratch/agentic-os-observability/` is the macro view of the Agentic OS; this is the micro view of the work in front of the person right now. It will be cut into tickets, and each ticket lands as part of a skill.

Three terms are used throughout. `GLOSSARY.md` defines them, in its "Scope pages" section, and is the authority if the wording here drifts:

- **Effort**: one piece of work in the issue tracker, with its tickets, specs, wayfinding map and research. In this tracker it is one feature directory.
- **Scope packet**: the facts the helper command reads from an effort, the same on every reading. It is printed as JSON.
- **Scope page**: a disposable page or list drawn from a scope packet, and optionally a graph, to answer one question about an effort.

The file this spec calls an effort's "map" is its **wayfinding map** in the glossary, where "map" alone means the framework map.

## Problem Statement

An effort grows quickly. The observability effort has ten tickets, a map, a research file and a spec, and its decisions refer to each other across all of them. Before working one ticket, the person or the agent has to rebuild the same picture by hand: what blocks this ticket, which decisions it rests on, which spec sections quote it, and what else moves if its answer changes. That reading is repeated in every session and is easy to get subtly wrong.

Nothing in the repo gives a quick view of that. The framework map and the planned Jarvis show the tool framework, not the work in progress. A hand-drawn diagram is out of date by the next ticket. A page written freely by an agent looks convincing whether or not its boxes and arrows match the files, and there is no way to tell which it is.

The person wants an immediate, narrow view that can be thrown away after use, and can still be trusted: every item on it traceable to a file and heading, and nothing on it invented.

## Solution

One skill, invoked by the person, with a branch for each kind of scope page. The person names an effort and, where it applies, a ticket or a concept. They never type markdown.

Each run has the same three steps:

1. **Read.** The helper command reads the effort and prints a scope packet. Ticket numbers, titles, types, statuses, blockers, headings and links come from a plain parse of the files, so they are the same on every run.
2. **Relate.** Where the page needs more than the packet holds, the skill queries a Graphify graph built over that effort alone. Every edge it takes carries Graphify's confidence tag.
3. **Draw and check.** The skill writes an Archify candidate, the helper command checks it against the packet and the graph, and Archify's `finalize` delivers it. A page that fails either check is not delivered.

The six scope pages:

| Scope page | Question it answers | Needs a graph | Output |
|---|---|---|---|
| Frontier map | Where does this effort stand, and what can be picked up next? | No | Archify workflow diagram |
| Ticket scope page | What do I need in my head before working this ticket? | Yes | Archify explainer |
| Decision trace | How did this decision travel from a ticket answer to the map and the spec? | Yes | Archify timeline |
| Blast radius | If this concept changes, what must be re-read? | Yes | Archify explainer |
| Skill chain | Which skills hand work to which, and what does each read and write? | Yes | Archify workflow diagram |
| Glossary drift | Which terms do the tickets use that the glossary does not define? | Yes | A list in the terminal |

Outputs are written to a folder git ignores. Each one records the commit it was drawn from, so an old page is recognisably old.

## User Stories

### Starting a scope page

1. As a partner, I want to ask for a scope page by naming an effort, so that I do not have to point at individual files.
2. As a partner, I want to name a ticket by its number alone, so that I can ask for its scope page in a few words.
3. As a partner, I want the skill to list the efforts it can see when I name none, so that I can pick one without looking up its folder name.
4. As a partner, I want the skill to tell me which scope pages exist and what each answers, so that I can choose the right one without reading the skill.
5. As a partner, I want never to type markdown to get a scope page, so that the rule the Agentic OS already follows holds here too.
6. As a partner, I want a scope page in well under the time it takes to read the effort myself, so that asking for one is worth it.

### Reading an effort

7. As a partner, I want ticket numbers, titles, types, statuses and blockers read by a program and not by a model, so that the same effort always gives the same facts.
8. As a partner, I want both ticket header styles in this repo understood, the plain `Status:` lines of wayfinder tickets and the bold `**Status:**` lines of implementation tickets, so that every existing effort can be read.
9. As a partner, I want `Blocked by: none` and `Blocked by: None (can start immediately)` both read as no blockers, so that wording differences do not create false blockers.
10. As a partner, I want an effort with several spec files read as having several specs, so that an effort like the observability one is not misread.
11. As a partner, I want an effort without a map read without complaint, so that implementation efforts that never had a map still work.
12. As a partner, I want each heading in the packet to carry its file and line range, so that anything drawn can point at its exact source.
13. As a partner, I want links between tickets, the map and the specs read from the markdown links themselves, so that "which spec section cites this ticket" is a fact and not a guess.
14. As a partner, I want the frontier computed the way the tracker defines it (open, unblocked, unclaimed, lowest number first), so that the page and wayfinder never disagree.
15. As a partner, I want non-markdown files in an effort listed but not parsed, so that PDFs and images are neither lost from view nor a cause of failure.

### Faults in an effort

16. As a partner, I want a blocker that names a ticket that does not exist reported as a fault, so that a typo does not silently unblock or block work.
17. As a partner, I want a blocking cycle reported with the tickets in it, so that I can break it.
18. As a partner, I want two tickets with the same number reported, so that references to that number are not ambiguous.
19. As a partner, I want a ticket with no status line, or a status outside the known set, reported, so that it does not vanish from the frontier.
20. As a partner, I want a link to a file or heading that does not exist reported, so that stale references surface.
21. As a partner, I want faults shown on the scope page itself and not only in the terminal, so that I see them where I am looking.
22. As a partner, I want a scope page still drawn when the effort has faults, so that a broken effort is easier to fix, not harder to see.

### Frontier map

23. As a partner, I want one diagram of an effort's tickets with resolved, claimed, blocked and open told apart, so that I see its state at a glance.
24. As a partner, I want the blocking arrows to match the `Blocked by` lines exactly, so that the diagram is a faithful view of the tracker.
25. As a partner, I want the tickets on the frontier marked, so that I know what can be picked up next.
26. As a partner, I want the frontier map to work with no graph at all, so that the most common page has no model cost and no setup.
27. As a partner, I want each ticket on the diagram to open its file, so that I can go from the picture to the text.

### Ticket scope page

28. As a partner, I want one page for a ticket showing its question, its blockers and their answers in brief, so that I start work with the decisions it rests on.
29. As a partner, I want the page to list the spec sections, map lines, ADRs and glossary terms the ticket touches, so that I know what else to read.
30. As a partner, I want each listed item to name its file and heading, so that I can check it in one step.
31. As a partner, I want items found only by inference shown as such and kept apart from linked ones, so that I do not mistake a guess for a reference.
32. As an agent, I want the same content as compact structured data, so that I can load a ticket's scope without reading every file in the effort.

### Decision trace

33. As a partner, I want to follow one decision from the ticket that settled it to the map line and the spec sections that carry it, so that I can see where it is restated.
34. As a partner, I want places where the spec states something no ticket settled called out, so that undocumented decisions are visible.
35. As a partner, I want places where the spec and a ticket differ shown side by side with their sources, so that I can decide which is right.

### Blast radius

36. As a partner, I want to name a concept and get the tickets, spec sections and ADRs that depend on it, so that I know what to re-read before changing it.
37. As a partner, I want the result ordered by how directly each item depends on the concept, so that I read the closest ones first.
38. As a partner, I want to be told when a concept name matches several things, with the candidates listed, so that I do not get a page about the wrong one.
39. As a partner, I want to be told plainly when nothing matches, so that an empty page is never mistaken for "nothing depends on it".

### Skill chain

40. As a partner, I want a diagram of which project skills hand work to which, so that I understand the workflow I am inside.
41. As a partner, I want each skill shown with the tracker files it reads and writes, so that I know what running it will touch.
42. As a partner, I want a skill that refers to another skill that is not installed reported, so that a broken chain is visible.

### Glossary drift

43. As a partner, I want a list of terms the tickets and specs use that `GLOSSARY.md` does not define, each with where it appears, so that I can decide whether to define or rename it.
44. As a partner, I want glossary terms that no ticket or spec uses listed separately, so that dead vocabulary can be pruned.
45. As a partner, I want the list marked as advisory, so that I treat it as a prompt for the domain-modeling skill and not as a verdict.

### Trust and grounding

46. As a partner, I want every box, row and arrow on a scope page to cite a file and heading that exist, so that nothing on the page is invented.
47. As a partner, I want a page whose candidate cites a missing source refused before it is delivered, so that I never see an ungrounded page.
48. As a partner, I want statuses and blockers on a page checked against the packet, so that the model cannot restate them wrongly.
49. As a partner, I want edges Graphify marked as inferred drawn differently from edges it read directly, so that I can weigh them.
50. As a partner, I want edges Graphify marked as ambiguous left off the page and counted in a note, so that the page stays clean without hiding that they exist.
51. As a partner, I want each page to state the commit it was drawn from and whether the effort had uncommitted changes, so that I know what it reflects.
52. As a partner, I want a page drawn from a graph older than the effort's files to say so, so that stale relations are not presented as current.
53. As a partner, I want Archify's own delivery checks to pass before a page counts as delivered, so that the page also renders correctly.

### Graphs

54. As a partner, I want one graph per effort, so that a query about one effort is not diluted by the others.
55. As a partner, I want PDFs, images and exports left out of an effort's graph unless I ask, so that a graph is quick and cheap to build.
56. As a partner, I want to be told the size of the build before a graph is made for the first time, so that I can decline the model cost.
57. As a partner, I want an existing graph updated only for files that changed, so that keeping it current is cheap.
58. As a partner, I want the pages that need a graph to say so and offer to build it when it is missing, so that I am never left with a silent partial page.

### Disposal and housekeeping

59. As a partner, I want every scope page and graph written where git ignores it, so that disposable output never appears in a commit.
60. As a partner, I want each page in its own dated folder, so that an older page is not overwritten and I can compare two.
61. As a partner, I want to delete all scope output at any time without losing anything, so that it is truly disposable.
62. As a partner, I want the skill to change no tracker file, so that looking at an effort can never alter it.

### Building and maintaining the skill

63. As an agent implementing a ticket from this spec, I want the helper command's inputs and outputs fixed here, so that the skill text and the command can be built in separate tickets.
64. As an agent, I want one skill description in context and each scope page's instructions loaded only when chosen, so that six pages do not cost six descriptions on every turn.
65. As a maintainer, I want the helper command to have no dependencies beyond the runtime, so that it runs wherever the skill is installed.
66. As a maintainer, I want the command's tests to need neither Graphify nor Archify, so that they run fast and anywhere.

## Implementation Decisions

### Shape

- **One skill, six branches.** A single user-invoked router skill holds the shared steps (read, relate, draw and check) and the grounding rules. Each scope page is a branch disclosed in its own sibling file. This follows the writing-for-agents guidance on context load.
- **One helper command** ships with the skill as its script. It is the only code in this feature. It has no runtime dependencies and reads files only.
- **The skill never writes to the tracker.** It writes only to the ignored output folders.
- **Two outside tools, used as they are.** Graphify (installed for this project) supplies relations; Archify (installed as a user skill) supplies rendering and delivery checks. Neither is modified or wrapped beyond the helper's checks.

### The helper command

Two subcommands, both printing JSON and using the exit code to signal a result.

- **`read`** takes an effort and prints its scope packet. A second input kind takes a skills folder and prints the skills, their descriptions, the skills each one names and the tracker paths each one mentions, for the skill chain page.
- **`check`** takes an Archify candidate, a scope packet and optionally a graph file, and prints findings. It exits non-zero when any finding is a fault.

The scope packet holds:

- the effort's name, the commit it was read at, and whether any file in it differs from that commit;
- the map, if present: its sections, and each "decisions so far" line with the ticket it links to;
- each spec file: its status, headings and outgoing links;
- each ticket: number, slug, title, type, status, blockers, headings and outgoing links;
- every heading with its file and line range;
- the frontier, computed by the tracker's rule;
- other files, listed by path and kind only;
- faults: missing blocker target, blocking cycle, duplicate number, missing or unknown status, dead link.

Parsing rules:

- A header field is read from the lines before the first second-level heading, in either the plain form or the bold form.
- A blocker list is a comma-separated list of ticket numbers. `none`, in any case and with any trailing text in brackets, means no blockers.
- Known statuses are the wayfinder states (`open`, `claimed`, `resolved`) and the five triage roles. Anything else is kept verbatim and reported as a fault.
- A ticket with no type line is an implementation ticket.
- Links are standard markdown links. A relative link is resolved against the file it is in; a fragment is matched against the target's headings.

The `check` subcommand enforces the grounding rules:

- Every primary element of the candidate cites at least one source, and every source is a path and line range that exists in the packet.
- A ticket's status, type and blockers, where the candidate states them, equal the packet's.
- On a frontier map, the set of blocking edges equals the packet's, with none added and none dropped.
- An edge that is not in the packet must be in the graph. If the graph marks it inferred, the candidate must mark it inferred. If the graph marks it ambiguous, it must not appear.
- The packet's commit matches the current one, and the graph is not older than the newest file in the effort. A mismatch is a warning the page must display, not a refusal.

### Graphs

- One graph per effort, built over that effort's markdown plus the root glossary and the ADRs. The skill chain page uses a separate graph over the project skills.
- Binary and exported files are excluded by default.
- Graphs are kept in an ignored folder and passed to Graphify's query commands explicitly, so the project's default graph location is left free for a whole-repo graph.
- Graphify reads markdown with a model pass, so a graph is not reproducible the way the packet is. For that reason nothing the packet can state is ever taken from the graph.
- The first build of a graph is confirmed with the person, with the file count shown. Later runs update changed files only.

### Drawing

- Native diagrams (frontier map, decision trace, skill chain) are authored as Archify candidates with sources on each primary element, taken from the packet's line ranges.
- Explainers (ticket scope page, blast radius) follow Archify's explainer authoring, with one panel per group of items and the source named beside each item.
- Inferred relations use one consistent visual treatment across all pages, defined once in the skill.
- Every page carries a footer line with the effort, the commit, the dirty flag and the date.
- Delivery order is fixed: helper `check`, then Archify `finalize`. Either failing stops delivery; the skill repairs the candidate and reruns, within Archify's own repair limit.
- Glossary drift prints a list and draws nothing.

### Output and housekeeping

- Scope pages go under Archify's default output folder, one dated folder per page. Graphs go under their own folder. Both are added to the ignore file as part of this work.
- The graph-first rules Graphify's installer added to the project instructions assume one graph for the whole repo. They are left as they are; the skill names its per-effort graph on each query.

## Testing Decisions

A good test here runs the helper command the way the skill does and looks only at what it prints and its exit code. It does not reach into the parser or the checker. If the internals are rewritten, no test should need to change.

- **The seam is the helper command.** Tests run `read` and `check` against small sample efforts and sample candidates kept with the tests.
- **Sample efforts** cover: a wayfinder effort with a map; an implementation effort with bold headers and no map; an effort with two specs; one effort per fault kind; an effort containing a PDF.
- **`read` tests** compare the printed packet with an expected one for each sample, including the frontier and the fault list.
- **`check` tests** pair each sample packet with a passing candidate and with candidates that each break one grounding rule: a missing source, a wrong status, an added blocker, a dropped blocker, an unmarked inferred edge, a drawn ambiguous edge, a stale commit.
- **Graphify is not run in tests.** A small saved graph file with all three confidence tags stands in for it.
- **Archify is not run in tests.** Its `finalize` is the existing delivery gate and is exercised when a page is made.
- **The real tracker as a check.** One test runs `read` over this repo's own efforts and asserts only that it exits cleanly and finds every ticket file, so that a new header style is caught early.
- **The skill text is not tested automatically.** Each scope page is accepted by making it once for the observability effort and reading it against the files.

Prior art: the framework map's graph validator is a script run from the command line and covered by Vitest tests against sample data, with literal expected counts; the tool-discovery generator is covered by Python unit tests in the same spirit. The helper follows the validator's pattern.

## Out of Scope

- **agent-html-kit.** Not used. It is a self-described demo with no tests, Archify already covers component-based pages with validation, and its one distinct feature, a drag-and-drop board with markdown export, would open an unchecked route for changing ticket status.
- **Changing tickets from a page.** Scope pages are read-only. Claiming, resolving and triage stay with the existing skills.
- **A whole-repo graph** and any use of Graphify on the framework map's code.
- **The Agentic OS repo, the vault, Jarvis and the Knowledge Visualizer.** This feature reads the roadmap repo's issue tracker only. Showing efforts in Jarvis is a later question.
- **Hosted Graphify, its MCP server, watch mode and git hooks.**
- **Automatic runs.** Nothing here runs on a schedule or on commit; a person asks for each page.
- **Trackers other than the local markdown one.**
- **Keeping pages.** No page is committed, published or linked from the map.

## Further Notes

- **One skill, not six.** The request was for the ideas to become skills. This spec makes them six branches of one skill, to keep a single description in context. If separate skills are preferred, the branches split cleanly, since all shared behaviour is in the helper command and the grounding rules.
- **Glossary.** Effort, scope packet and scope page are defined in the "Scope pages" section of `GLOSSARY.md` (ticket 01), with wayfinding map beside them so that an effort's map file is not confused with the framework map. "Lens" was avoided because the map already has a role lens.
- **Uncommitted tracker files.** Archify verifies repository sources against a commit, and tracker files are often uncommitted while an effort is active. The first drawing ticket has to settle whether pages use Archify's local-only evidence mode or require a clean effort. The dirty flag in the packet exists to support either.
- **Not yet verified.** No graph has been built over an effort in this repo. Three things should be confirmed by the first ticket that touches Graphify: that a graph can be built to and queried from a non-default location, that markdown headings arrive as nodes with usable source locations, and what a build over the observability effort costs.
- **Suggested order for tickets.** The helper's `read`, then the frontier map (no graph, so it proves the read, draw and check loop end to end), then `check`'s graph rules with the ticket scope page, then the remaining pages. Skill chain and glossary drift are the least certain and can go last.
- **Where the test runner lives.** Vitest is installed only inside the framework map package. The helper's ticket decides whether to reuse that setup or give the skill's script its own.
