# Spec: Jarvis

Status: ready-for-agent
Map: [Agentic OS observability increment](map.md)

This is the Jarvis half of the first observability increment. The other half is the [Markdown Engine spec](spec-markdown-engine.md), and Jarvis reads the vault only through that spec's read module and routes. The decisions come from tickets [03](issues/03-founderos-extraction-audit.md), [04](issues/04-tool-status-ladder.md), [07](issues/07-knowledge-visualizer-data-model.md), [08](issues/08-jarvis-static-layout.md) and [09](issues/09-tool-discovery-and-the-ground-for-jarvis.md), and from [ADR 0005](../../docs/adr/0005-jarvis-is-built-from-the-g-kit-and-wears-the-obelisk-tokens.md). Where this spec and a ticket differ, or where it decides something no ticket settled, the point is listed under Further Notes.

## Problem Statement

Once the vault exists, a partner can learn how far each tool has come into the Agentic OS only by reading notes one at a time or running `lint`. Nothing shows the whole stack at once: which tiers and clusters hold implemented tools, which needs no implemented tool serves, where two running tools do the same job, which tool is the only tie between two parts of the stack. Nothing shows the catalogue and the deployment together either.

The framework map shows the catalogue and does not change: tool status is kept out of it in this increment. The Obsidian Jarvis prototype that once showed the operator's working picture is lost. FounderOS has the parts that would show it (the Knowledge Visualizer, Usage, the skills catalogue, the brain observatory), but they are tied to its business domains, its database and its own look.

## Solution

Jarvis is one page in the Agentic OS repo, read-only, built from the G kit and wearing the Obelisk tokens. It lays out seven regions as the reference grid settled in ticket 08:

- a top strip of counts;
- section tabs;
- a focus panel on the left;
- the Knowledge Visualizer in the centre;
- the top stack findings on the right;
- a lower row with Usage, the skills catalogue and the brain observatory;
- a row of eight tier cards.

The centre draws every tool in the catalogue as a star in a nested radial: a galaxy per tier and a constellation per cluster. A catalogued star is small and faint. Implemented, retired and attention marks are drawn over it, so on day one the galaxy is the whole catalogue, dimmed.

A partner clicks a star, a need, a cluster, a tier card or a finding, and the focus panel says what it is and where it stands. From there the partner opens its note in the centre, rendered by the Markdown Engine and with links that work, or opens the framework map in a new tab focused on the same thing.

Every number on the page comes from a read-only route and is computed on request. Nothing on the page acts, writes or asks a person to type markdown.

## User Stories

### Seeing the whole stack

1. As a partner, I want one page that shows the catalogue and the deployment together, so that I can see the state of the stack without opening notes one by one.
2. As a partner, I want the top strip to show how many tools are catalogued, implemented and retired, so that I know how far the Agentic OS has come.
3. As a partner, I want the top strip to show the lint grade as errors, findings and to-dos, so that I know whether the vault is sound before I trust the numbers.
4. As a partner, I want the top strip to show the number of uncovered needs, so that I see at once how much of the framework no implemented tool serves.
5. As a partner, I want the top strip to show the number of unlinked tools, so that I know how much of the catalogue has no cross-reference.
6. As a partner, I want the top strip to show the snapshot's matrix commit, so that I know which matrix the page describes.
7. As a partner, I want the in-attention count in the top strip to say "not checked" while health checks do not exist, so that the page never shows a number it cannot know.
8. As a partner, I want the eight tier cards along the bottom, T0 to T7, each with its catalogued, implemented and retired counts, so that I can compare tiers at a glance.
9. As a partner, I want a tier card to carry an attention mark when any tool in the tier is in attention, so that trouble shows at the tier level once health checks exist.
10. As a partner, I want the page laid out for 1440 pixels and wider, with a two-column layout down to 1024, so that it works on my screens.

### The galaxy

11. As a partner, I want every tool in the catalogue drawn as a star whatever its status, so that the galaxy is never empty and the deployment is seen against the whole catalogue.
12. As a partner, I want catalogued stars drawn small and faint, so that implemented tools stand out without the catalogue disappearing.
13. As a partner, I want implemented, retired and attention drawn as marks over the star, so that a tool's status reads without hiding where it sits.
14. As a partner, I want a wedge per tier divided into arcs for its clusters, with free notes in a ninth wedge, so that the radial keeps the framework map's identities.
15. As a partner, I want a star's size and its distance from the centre set by its authority, so that the tools the catalogue leans on sit near the middle and the unlinked tools form the rim.
16. As a partner, I want needs drawn in their home cluster, hollow when uncovered and filled when covered, so that I can see which needs the deployment serves.
17. As a partner, I want ribbons between constellations that share cross-references, so that I can see how clusters depend on each other.
18. As a partner, I want a focused node to show its two-hop neighbourhood, so that I can see what a tool touches without the rest of the graph in the way.
19. As a partner, I want each node kind to differ by shape as well as by colour, so that the drawing reads without colour.

### The other sections

20. As a partner, I want a Matrix section of cluster by cluster, with the 12 most connected clusters inline and all 57 in full screen, so that I can read the relations between clusters as numbers.
21. As a partner, I want a matrix cell to show its per-kind counts as evidence, so that I know what a relation is made of.
22. As a partner, I want a Timeline of moves per month stacked by tier, read from the move log, so that I can see when the stack changed.
23. As a partner, I want the Timeline to say plainly that there are no moves yet when the log is empty, so that an empty chart is not mistaken for a fault.
24. As a partner, I want a Ranking of every node with its kind, tier, cluster, status, degree, authority, betweenness and days since its last move, sortable by each column, so that I can find the most central or the most neglected tools.
25. As a partner, I want a Stack findings section that lists all five rules with their targets, so that I can see everything the stack lacks or doubles up on.
26. As a partner, I want the upper-right panel to show the top five stack findings with a link to the full section, so that the worst problems are always in view.
27. As a partner, I want the section I am on to be in the page address, so that a reload or a shared link opens the same section.

### Stack findings

28. As a partner, I want an uncovered-need finding listing every need no implemented tool serves, so that I know where the stack has nothing.
29. As a partner, I want a single-tool-need finding listing every need exactly one implemented tool serves, so that I know where one failure leaves a gap.
30. As a partner, I want a running-duplicates finding for every overlap group with two or more implemented tools, so that I can retire what doubles up.
31. As a partner, I want a bridge finding for the top 12 articulation points by betweenness, so that I know which tools hold the stack together.
32. As a partner, I want a possible-overlap finding for similar tools that share no overlap group, so that the matrix can gain an overlap group it lacks.
33. As a partner, I want each finding to say how it is fixed, in the matrix or by a promote or a retire, so that a finding never asks me to write a note.
34. As a partner, I want stack findings kept apart from lint findings, so that "the vault disagrees with the matrix" and "the stack lacks something" are never confused.
35. As a partner, I want a click on a finding's target to focus it, so that I can go from the problem to the thing.

### Focus

36. As a partner, I want a click on a star, a need, a cluster mark, a tier card, a ranking row or a finding target to fill the focus panel, so that every way into a thing leads to the same place.
37. As a partner, I want the focus panel to show the node's kind, name, id, tier and cluster, so that I know exactly what I am looking at.
38. As a partner, I want the focus panel to show a tool's status, and its active and health readings as "not checked" until health checks exist, so that the three axes are always shown apart.
39. As a partner, I want the focus panel to show a tool's presence, best fit, decision class and days since its last move, so that I can judge it without opening the note.
40. As a partner, I want the focus panel to show a cluster's or a tier's counts, so that a group reads the same way as a tier card.
41. As a partner, I want the focus panel to show a need's serving tools, with best fit marked, so that I see who covers it.
42. As a partner, I want the focused node in the page address, so that a reload or a shared link keeps it.
43. As a partner, I want the focus panel to say what to click when nothing is focused, so that the empty panel is not a dead end.

### Moving from a star

44. As a partner, I want "Open note" in the focus panel to show the node's note in the centre in place of the current section, so that I can read it without leaving Jarvis.
45. As a partner, I want the opened note to show its frontmatter, the generated block and the free notes below it, rendered by the Markdown Engine, so that I see exactly what the vault holds.
46. As a partner, I want a wikilink in the opened note to open the linked note in the same place and focus it, so that I can follow the vault's links inside Jarvis.
47. As a partner, I want a link to a heading to open the note at that heading, so that a precise link stays precise.
48. As a partner, I want a back link above the note that returns to the section I came from, so that opening a note never loses my place.
49. As a partner, I want "Open in Obsidian" in the note header, so that I can use Obsidian when I want it.
50. As a partner, I want the opened note in the page address, so that a reload or a shared link reopens it.
51. As a partner, I want a note that fails its schema to show what is wrong, worded as lint words it, so that a broken note is reported, not half drawn.
52. As a partner, I want "Show in framework map" to open the map in a new tab, focused on the tier, the cluster, the tool or the traced need, so that I can see where the thing sits in the catalogue.
53. As a partner, I want the framework map left unchanged by any of this, so that the map stays its own build.

### Usage, skills and brain

54. As a partner, I want the Usage panel to show token burn per plan, per model and per machine from local logs, so that I see what the agents cost without a paid API.
55. As a partner, I want a plan no source reported to read "not reported", never zero, so that missing data is not mistaken for no use.
56. As a partner, I want the skills catalogue to list the skills installed on this machine, grouped, with each skill's description, so that I know what the agents can call.
57. As a partner, I want to open a skill's full text from the catalogue, read-only, so that I can check what it does.
58. As a partner, I want the brain observatory to show the radial of the markdown store it is pointed at, so that the agents' memory is visible beside the tools.
59. As a partner, I want a panel whose source is missing or unconfigured to say so, so that an empty panel always has a reason.

### Day one and trust

60. As a partner, I want the page to work on the first day, when every tool is catalogued, every need is uncovered and the move log is empty, so that Jarvis is useful before the first promotion.
61. As a partner, I want the day-one uncovered-need finding to list all of the framework's needs, so that the first promotions have a list to work from.
62. As a partner, I want the page to refresh its numbers when the vault or the snapshot changes, without a server process watching files, so that what I see is current after a commit.
63. As a partner, I want nothing on the page to change the vault, run a command or call anything that acts, so that opening Jarvis is always safe.
64. As a partner, I want every action on the page to work from the keyboard, with focus visible, so that Jarvis is usable without a mouse.
65. As a partner, I want the page to pass an automated accessibility check, so that contrast and labels are checked by the build, not by eye.

### Building it

66. As a developer, I want every panel built from the G kit, so that a FounderOS G page fits into Jarvis without rework and a Jarvis part fits back.
67. As a developer, I want the G kit's palette slots mapped to Obelisk tokens in one place, so that the look is changed by one file.
68. As a developer, I want one registry for every node and edge kind (label, colour slot, shape, hint, draw order, whether it enters the metrics), so that adding a kind is one change.
69. As a developer, I want the Knowledge Visualizer's graph built through the Markdown Engine's read module, so that a derived index can replace the in-memory parse later without touching Jarvis.
70. As a developer, I want the MIT notice kept with every module copied from FounderOS, so that the licence is honoured.

## Implementation Decisions

### Ground

- Jarvis lives in the Agentic OS repo, beside the Markdown Engine, on the same stack: Next.js 14, React 18, TypeScript, Tailwind 3, zod and Vitest. It is the repo's root page.
- Everything runs on Linux and Node 22.
- Nothing on the page acts or writes. Server code is read-only GET routes. There are no forms, no buttons that change state, and no write route copied from FounderOS.
- Nothing depends on a person typing markdown. No panel, finding or empty state asks a partner to write a note or a link.
- The G kit is the only component kit. Nothing in Jarvis imports a component from outside it; a part the kit lacks is added to the kit (ADR 0005).
- The G kit is re-skinned to the Obelisk tokens. The Agentic OS repo holds a copy of the tokens that is checked against this repo's `DESIGN.md`, as the matrix snapshot is checked against the matrix.
- There is no three.js in this increment. The centre is the Knowledge Visualizer's SVG radial.

### What is copied from FounderOS

Per the extraction audit (ticket 03), read against FounderOS commit e26392c. Each copied file keeps the MIT notice.

| Part | Taken | Cut or rewritten |
|---|---|---|
| G kit | the 56 files, the CSS it needs cut from the global stylesheet, the Tailwind config, the Geist fonts, the palette and appearance code, the number formatter | the rest of the global stylesheet and the two other UI trees |
| Knowledge Visualizer | the G tree of components and the classic component only as far as the G tree imports it, the views, the metrics, the SVG camera | the index builder, rewritten (below); the business entity kinds and links; Drift |
| Brain observatory | the radial, the brain graph, the markdown reader from the gbrain connector | the `/brain` page, the dock (it writes), the two demo-mode helpers, which are replaced |
| Skills catalogue | the read half of the catalogue | the create and propose routes, the form, the seeded fallback |
| Usage | the line parsers and the summary | the payload builder, rewritten without the database and auth; the push route and its readings; the legacy UI; the sample data |

- `getDb()` and everything behind it stay in FounderOS. No SQLite in this increment.
- The kit's CSS applies under `data-ui="glados"` on `<html>`; Jarvis sets it.
- Usage's lane rules encode the FounderOS operator's own folders. They are reviewed and rewritten for this machine when Usage is copied.

### Layout

Variant A of the ticket 08 prototype, the reference grid:

| Region | Place |
|---|---|
| Top strip | full width |
| Section tabs | full width, under the strip |
| Focus panel | upper left, about 300 px |
| Centre, largest | the current section, or an opened note in its place |
| Stack findings, top five | upper right, about 300 px, with a link to the full section |
| Lower row | Usage, skills catalogue, brain observatory, side by side under the three columns |
| Tier cards | the bottom row, T0 to T7 left to right |

- At 1440 px the page scrolls a little: the lower row and the tier cards sit below the first screen.
- From 1024 px up to the wide layout there are two columns: focus and stack findings stacked on the left, the centre on the right. The lower row keeps Usage and the skills catalogue. Where the brain observatory goes at this width is decided in the design loop's direction stage.
- No phone layout.
- The event log, the run sparklines, the pulse line and the terminal panel of the Jarvis references are left out. Nothing acts in this increment, so they would have nothing true to show.
- The panel arrangement and density come from the dark violet reference, with bar lists from the light one. No text, mark, colour or brand is copied from any of the three.

### Page state in the address

The section, the focused node and the opened note are kept in the page's query string, so a reload or a shared link restores them, and the browser's back button steps through them:

| Parameter | Holds |
|---|---|
| `section` | `network`, `matrix`, `timeline`, `ranking` or `findings`; Network when absent |
| `focus` | a node id, as the graph route gives it |
| `note` | the id of the note open in the centre |

- An unknown section falls back to Network. An unknown focus or note id is dropped, and the page says it was not found.
- Opening a note pushes a history entry. The back link and the browser's back button both return to the section.

### Knowledge Visualizer graph

The model is ticket 07's, built by a rewritten index builder that reads the matrix snapshot and the vault through the Markdown Engine's read module. It reads no database and no file times.

- Five node kinds: tier, cluster, tool, need and note. The id is the bare matrix id, or the file name for a free note.
- Node fields:

| Field | On | Holds |
|---|---|---|
| `id`, `kind`, `label` | all | the id, one of the five kinds, the name |
| `tier`, `cluster` | all but notes | placement; a tier node has neither, a cluster node has `tier` only, a need takes its home cluster's |
| `summary` | all | the capability sentence, the tier description, the need label or a note's title |
| `status`, `presence`, `best_fit`, `decision_class`, `roles` | tool | from the tool note and the snapshot |
| `stream`, `roles` | cluster | filters |
| `phase` | need | filter |
| `days` | tool | days since the last move; empty when catalogued |
| `note` | all | the vault path |

- Membership in a cluster or a tier is a field, never an edge.
- Six cross-reference kinds:

| Kind | From → to | Source |
|---|---|---|
| `serves` | tool → need | the `Needs` column; carries best fit |
| `overlaps` | tool ↔ tool | overlap group; carries the group name |
| `implements` | tool → cluster | the `Implements cluster` column |
| `home` | need → cluster | the need's home cluster |
| `replaces` | tool → tool | `replaced_by` on the tool note |
| `link` | note → note | a wikilink outside the generated block |

- Each edge carries an evidence string naming the column or the note it came from. Direction is stored. Metrics and drawing treat every edge as undirected. Weights only sort lists.
- Wikilinks inside a generated block are ignored by the builder, so no relation is counted twice.
- `similar` is a seventh kind that is not a cross-reference. It is computed from each tool's capability sentence, is off in the drawing by default, enters no metric and no cluster relation, and feeds only the possible-overlap finding. Its thresholds start at FounderOS's values and are tuned on the first run against the real catalogue. If that run is mostly noise, the kind and its finding are cut, and the cut is recorded in the Agentic OS repo.
- The relation between two clusters is the set of cross-references with one end in each, counted per kind, computed on request and never stored. The relation between two tiers is the same sum one level up.
- The node and edge shapes are one zod schema beside the note schemas, add-only like them, and exported as JSON Schema with them.
- One registry holds every node and edge kind: label, colour slot, shape, hint, draw order and whether it enters the metrics. Every view reads from it.

### Metrics

- PageRank, shown as "authority"; betweenness; articulation points. They are copied with FounderOS's own code.
- They run over the whole catalogue whatever a tool's status, over the six cross-reference kinds, undirected and unweighted. They describe the shape of the catalogue and do not change when a tool is promoted.
- On a graph this sparse, authority mostly restates degree. It is kept because the radial layout is built on it.

### Stack findings

| Stack finding | Rule | Severity | Fixed by |
|---|---|---|---|
| Uncovered need | no implemented tool serves it | high | a promote, or a `Needs` cell in the matrix |
| Single-tool need | exactly one implemented tool serves it | medium | a promote |
| Running duplicates | two or more implemented tools in one overlap group | medium | a retire |
| Bridge | an articulation point, top 12 by betweenness | low | the matrix |
| Possible overlap | a `similar` pair above the threshold that shares no overlap group | low | an overlap group in the matrix |

- One finding per rule, with its targets listed. Findings are sorted by severity, then by number of targets.
- A tool with no cross-reference is unlinked. That is a count in the top strip, not a stack finding.
- On day one every need is uncovered, so the first finding lists all of them.

### Drawing status

- Every tool is drawn as a star in the Network section. A catalogued star is small and faint. Implemented, retired and attention are marks drawn over it; a need is hollow when uncovered and filled when covered.
- The marks used in the ticket 08 prototype are placeholders. The shapes and colours of the five kinds and of the status marks are chosen in the direction stage of the Agentic OS repo's design loop. They may not reuse the four decision-class colours, and each kind differs by shape as well as colour.
- Colour dimensions: kind, status, authority and stack findings. Recency is dropped. The live state (attention, active, idle) joins as a fifth when the health-check effort adds its route. The client joins it in from that route, and the graph never carries it.
- A cluster is drawn as a mark inside its arc. A tier is drawn only as its wedge and label, and is focused from its card or its label.

### What Jarvis shows for the three axes

Jarvis derives its reading from ticket 04's three axes. A tool's status comes from its note. Health and active are live readings that no route in this increment provides, so:

- the focus panel shows status, active and health apart, with active and health reading "not checked";
- the top strip's in-attention slot reads "not checked" rather than a count;
- no attention, active or idle mark is drawn, and a tier card carries no attention mark;
- the derivation is written once, so that the health-check effort's route switches all of it on. This shape comes from the ticket 08 prototype, trimmed:

```ts
type Reading = 'attention' | 'active' | 'idle' | null; // null: catalogued or retired, no state shown
// health: 'pass' | 'fail' | 'not-checked'; active: boolean, standing tools only
function reading(status, presence, health, active): Reading {
  if (status !== 'implemented') return null;
  if (health !== 'pass') return 'attention';
  return presence === 'standing' && active ? 'active' : 'idle';
}
```

A cluster or a tier has no reading of its own. It shows counts, and attention when any tool in it shows attention.

### Moving from a star

- A click on a star, a need, a cluster mark, a tier card or label, a ranking row or a finding target sets the focus.
- "Open note" replaces the current section in the centre with the note, fetched from the Markdown Engine's note route: frontmatter as a key–value list, then the rendered body with the generated block and the free notes below it. Above it are the back link and "Open in Obsidian".
- A wikilink in the rendered HTML carries its target id, alias and heading (the Markdown Engine spec, "Translation"). Jarvis turns a click on one into opening that note and focusing it. A heading scrolls to that heading.
- "Open in Obsidian" is `obsidian://open?vault=<vault>&file=<vault path>`, with the vault name a setting and the path from the note route.
- "Show in framework map" opens the published framework map in a new tab, its address a setting, with the fragment the map already reads:

| Focused | Fragment |
|---|---|
| tier | `#tier=<id>` |
| cluster | `#cluster=<id>` |
| tool | `#cluster=<cluster>&select=tool:<id>` |
| need | `#select=<id>&lens=need&need=<id>` |
| free note | no link |

- Nothing in the framework map changes.

### Read-only routes

All are GET, built in memory on request, and never write, run a command or call anything that acts.

| Route | Returns | Reads |
|---|---|---|
| The Markdown Engine's note route | one note: frontmatter, rendered HTML, vault path | the vault, through the read module |
| The Markdown Engine's summary route | counts per vault, tier and cluster; lint grade; matrix commit | the vault and snapshot, through the read module |
| Knowledge graph | nodes, edges, the three metrics per node, cluster relations, stack findings, the unlinked count | the vault and snapshot, through the read module |
| Usage | burn per plan, per model and per machine, with "not reported" where no source reported | local agent transcripts, and Ollama's status on the loopback address |
| Skills | the installed skills with group and description; one skill's full text by name | the local skills folder |
| Brain | the radial of one markdown store | a markdown store whose path is a setting |

- The knowledge-graph route is cached with the same key as the read module: the snapshot's matrix commit plus the vault's file count and newest modification time.
- Usage keeps FounderOS's 60-second cache, its stale-while-refresh and its per-file offsets, so a request costs a stat.
- The Usage, skills and brain routes read files outside the repo. They are the only routes that do, they only read, and each source path is a setting with an environment-variable override. A missing path gives an answer that says so, not an error.
- The skills route reads a skill's text only by a name it has listed, so it cannot read an arbitrary path.
- The page polls the summary and graph routes on focus and on a slow interval. There is no file watcher and no server push.

### Day-one state

On the first run every tool is catalogued, every need is uncovered, the move log is empty and no free notes exist. The page is built to be correct in that state: the galaxy shows the whole catalogue dimmed, the first finding lists every need, the Timeline says there are no moves yet, the ninth wedge is empty, and the in-attention slot reads "not checked".

### Design loop

- Jarvis is a new page, so the Agentic OS repo's design loop runs on it from the brief, with Hallmark setting the direction. The loop, the Figma blueprint (without the 3D layer), the contrast and accessibility checks and the named-view screenshot script move from this repo, as ticket 09 settled.
- The direction stage decides the five kind colours and shapes, the status marks, and the brain observatory's place at 1024 px.
- The first implementation ticket proves that the G kit carries the reference grid with the Obelisk tokens before any section is built on it.

## Testing Decisions

A good test here states what a partner can observe: the JSON a route returned, or what the page shows and where a click leads. It does not reach into the graph builder, the metric functions, the finding rules or the React tree, so they can be rearranged without rewriting tests.

Two seams, confirmed by the owner on 2026-12-03:

1. **The route handlers.** The knowledge-graph, Usage, skills and brain handlers are imported and called directly against fixtures, and the returned JSON is checked. The graph route is tested against a fixture snapshot and vault built so each case has one answer:
   - every node kind and every cross-reference kind, with the evidence on each edge;
   - membership kept as fields, with no membership edge;
   - no edge from a wikilink inside a generated block, and a `link` edge from one outside it;
   - each of the five stack findings, with its targets, and none when its rule does not hold;
   - authority, betweenness and articulation points on a graph small enough to work out by hand;
   - unchanged metrics after a promote, and changed findings;
   - the day-one fixture: every need uncovered, no moves.

   Usage is tested with fixture transcripts, including a plan no source reported. Skills is tested with a fixture skills folder, including a name it did not list. Brain is tested with a fixture store and with a missing one. "No route writes" is asserted by comparing the fixture folders before and after.
2. **The page in a browser.** Playwright drives the running app against a fixture vault, at 1440 px and at 1024 px. It checks:
   - the seven regions are present, and placed as the layout table says;
   - catalogued stars are drawn, and dimmed;
   - the day-one fixture, with "not checked" in the strip;
   - the click path: a star, then the focus panel, then "Open note", then a wikilink, then back to the section;
   - the section, focus and note survive a reload;
   - the framework-map link carries the right fragment for each focusable kind, and the Obsidian link the right vault path;
   - every control is reachable by keyboard.

   Accessibility is checked with Siteimprove Alfa under Playwright.

The graph builder, the metrics and the stack-finding rules are tested only through the graph route.

Prior art:

- The Markdown Engine's route tests in the Agentic OS repo: handlers imported and called directly against a fixture vault.
- FounderOS's Vitest setup: tests under one folder, Node environment, hermetic environment variables pointing at paths that do not exist. Its Usage and skills tests are the starting point for those two routes.
- This repo's framework-map browser scripts: the shared browser launcher, the page check, the keyboard-only accessibility check, the named-view screenshots and the control and label fault checks. Jarvis adds Siteimprove Alfa beside them; ticket 10 chose it over `axe-core`, which is MPL-2.0.

Not tested: the look (colours, shapes, spacing), which the design loop's pass record and screenshots cover, and the framework map itself, which does not change.

## Out of Scope

- Health checks: the probe for each kind of evidence, the allow-list for `invoke`, the route that runs them, and the 30-day flag for a standing tool not seen active. Jarvis shows "not checked" until they exist.
- The live-state colour dimension and attention marks, which arrive with the health-check route.
- The event log, run sparklines, the pulse line and the terminal panel.
- Active agents and partner access.
- Anything that acts or writes: editing a note, promoting or retiring from the page, Usage's push route, the brain dock, creating or proposing a skill.
- A three.js or particle layer behind the radial.
- Embedding the framework map in Jarvis, and a status lens on the 3D framework map.
- A phone layout.
- The SQLite index and file watching.
- FounderOS's business domains, its Drift section and every database-backed module.
- Changing the Markdown Engine's note schema, routes or commands. Jarvis reads them as they are.

## Further Notes

- **Where this spec goes beyond the tickets.** These are derived, not settled by a ticket, and are worth a look before the work is cut into tickets:
  - "not checked" in the strip and the focus panel, and no attention marks, while no health route exists. Ticket 04 counts "not checked" as attention, which would put every implemented tool in attention from its first promotion. The spec holds the dimension back instead, as ticket 07 did ("joins when the health-check ticket lands").
  - The page state in the query string, with `section`, `focus` and `note`. The prototype used the same parameters.
  - The four new routes and their payloads, and the rule that only Usage, skills and brain read outside the repo. The Markdown Engine's routes may not call anything outside the repo; Usage cannot work under that rule, so it is narrowed to "reads only, and only from a configured path".
  - The brain observatory's store is a setting with no default. Which store it shows (the vault, the operator's memory, or something else) was never settled. Until it is, the panel says it is not configured.
  - Polling on focus and on an interval, rather than a watcher, so that the page stays current with no process acting on its own.
  - The fix column of the stack findings.
- **Correction to ticket 08.** Ticket 08's answer gives the framework-map fragment for a tool or a need as `#cluster=<home>&select=<id>`. The map's own state code selects a tool as `tool:<id>` and opens a need as a need trace, so this spec uses the forms the map writes itself: `#cluster=<cluster>&select=tool:<id>` and `#select=<id>&lens=need&need=<id>`.
- **The ticket 08 prototype** is kept on branch `prototype/08-jarvis-static-layout` (commit `fdf8d89`). It is the reference for region placement and the click path, not for the look. Its catalogue facts and metrics were real on 2026-12-03 (850 tools); its statuses, live readings, Usage, skills and brain were mock.
- **Counts.** No count of tools, needs or clusters is pinned in Jarvis or its tests. "All 33 needs", "57 clusters" and "top 12" in the tickets describe the matrix of the day, except the top 12 for bridges and the 12 inline matrix clusters, which are settings.
- **The Markdown Engine's open point on renames.** A file renamed inside the vault with no other change does not change the read module's cache key (ticket 23). The graph route shares that key and that limit.
- **MIT notice.** Jarvis copies FounderOS modules, so the notice is owed and kept with each copied file and in the repo's licence notices.
- **Suggested order.** The G kit and the Obelisk mapping, proved on the empty grid; the knowledge-graph route; the Network section and the focus panel; the opened note and the two links out; the top strip and the tier cards; the other four sections; Usage, skills and brain; the 1024 px layout; the Playwright and Alfa checks throughout.
