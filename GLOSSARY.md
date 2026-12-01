# Agentic OS tool framework

The language for the Agentic OS tool discovery framework and the map that shows it: what was catalogued, how it is classified, and how it is looked at.

## Language

### Framework

**Tool**:
Any one of the catalogued entries in the framework, whether it is a skill, a model, a standard, an app or an internal build.
_Avoid_: Item, entry, component

**Kind**:
What sort of thing a tool is, such as a skill, an MCP server, a library or a model.
_Avoid_: Type, category

**Tier**:
One of the eight abstraction levels, T7 down to T0, each built from the tiers below it.
_Avoid_: Layer, level

**Cluster**:
A capability family inside one tier; every tool belongs to exactly one.
_Avoid_: Group, category, family

**Need**:
One of the 33 capability needs taken from the AI 2027 roadmap, which tools are mapped to.
_Avoid_: Requirement, capability, gap

**Role**:
One of the four working positions in the partnership: Architect, Designer, Analyst or Trader.
_Avoid_: Persona, user type

**Partner**:
A person who holds a role.
_Avoid_: User, member, teammate

### Agentic OS

**Agentic OS**:
The whole system being built on top of the framework, in which agents and their tools are tracked, monitored and run.
_Avoid_: AI OS, Hermes OS

**Markdown Engine**:
The governance layer of the Agentic OS, in which markdown is the source of truth and translates to HTML and back without loss.
_Avoid_: Wiki, vault engine

**Jarvis**:
The live dashboard of the Agentic OS, from which a partner oversees its tools, their status and their health.
_Avoid_: Obsidian Jarvis (that was the lost prototype), Jarvis UI, console, cockpit

**Obsidian Jarvis**:
The first prototype of Jarvis, which no longer exists. Nothing is built from it; the Jarvis references take its place.

**Jarvis references**:
The three reference images that stand in for the lost prototype. They give Jarvis its panel arrangement and density, and nothing of its colour, type or wording.
_Avoid_: Jarvis prototype, mock-up

**G kit**:
The set of panel and chart parts taken from FounderOS, and the only one Jarvis is built from, so that a FounderOS page fits into Jarvis and a Jarvis part fits back.
_Avoid_: Component library, design system

**Knowledge Visualizer**:
The panel of Jarvis that draws the tiers as galaxies, the clusters as constellations and the tools as stars, and the main place where cross-references are followed.
_Avoid_: Graph view, brain view

**FounderOS**:
The outside business command centre whose working parts are taken into the Agentic OS, copied and adapted rather than merged.
_Avoid_: Upstream, base

### Tool state

**Status**:
How far a tool has come into the Agentic OS: catalogued, implemented or retired. Every tool holds exactly one.
_Avoid_: State, stage, lifecycle

**Catalogued**:
The status of a tool that is in the framework and nothing more; every tool starts here.
_Avoid_: Planned, candidate, evaluated

**Implemented**:
The status of a tool a partner can find, reach, invoke and use in the Agentic OS today.
_Avoid_: Installed, adopted, operational

**Retired**:
The status of a tool that was implemented and has been taken out. Its record is kept.
_Avoid_: Deprecated, removed, deleted

**Promote**:
To move a tool from catalogued or retired to implemented. Only a partner promotes.
_Avoid_: Upgrade, advance, approve

**Retire**:
To move a tool from implemented to retired. Only a partner retires.
_Avoid_: Demote, deprecate, remove

**Standing tool**:
A tool that runs continuously once started, such as a service or a provider.
_Avoid_: Service (that is a kind), daemon, long-running tool

**Triggered tool**:
A tool that runs only when it is called, such as a skill, a command or a library.
_Avoid_: On-demand tool, passive tool

**Active**:
Seen running now. Only an implemented standing tool can be active; for a triggered tool the question does not apply.
_Avoid_: Running, live, enabled, online

**Health**:
Whether an implemented tool can still be found, reached and invoked, as checked at the moment of asking.
_Avoid_: Status (that is how far a tool has come), uptime

**Attention**:
What Jarvis shows for an implemented tool whose health check fails or could not be run.
_Avoid_: Error, warning, unhealthy, down

**Idle**:
What Jarvis shows for an implemented tool that is healthy and not active.
_Avoid_: Inactive, off, stopped

### Vault

**Vault**:
The markdown store of the Agentic OS: a folder of notes kept under git, which Obsidian can also open.
_Avoid_: Wiki, knowledge base, brain

**Tool note**:
The one note that stands for a tool in the vault. A cluster, a tier and a need each have theirs in the same way: a cluster note, a tier note, a need note.
_Avoid_: Page, doc, card

**Generated block**:
The fenced part of a note that is written from the tool matrix and rewritten on every run. Everything outside it belongs to the partners.
_Avoid_: Auto section, managed block

**Presence**:
Whether a tool is a standing tool or a triggered tool. It is derived from the tool's kind and can be set by hand on the tool note.
_Avoid_: Mode, run type

**Evidence**:
The pointer on a tool note that shows where an implemented tool is found: a path, a config entry or a URL.
_Avoid_: Proof, source, location

**Move**:
One promotion or retirement of a tool, recorded with who made it, when, from which status and on what evidence.
_Avoid_: Transition, change, event

**Move log**:
The append-only list of every move, one line each, kept at the root of the vault.
_Avoid_: History, changelog, audit trail

**Partner list**:
The closed list of partners who may make a move, each known by a short handle.
_Avoid_: Users, authors, contributors

**Check mode**:
A run of the generator that writes nothing and reports every note it would change.
_Avoid_: Dry run, diff mode, verify

**Matrix snapshot**:
The committed copy of the tool matrix and its companion files that the Agentic OS repo holds, marked with the roadmap commit it was taken from.
_Avoid_: Mirror, cache, vendored matrix

**Tool state file**:
The generated record of every tool that is not catalogued, written from the vault for the roadmap repo to read.
_Avoid_: Sidecar, write-back column, status export

**Prune**:
To delete the note of a tool, cluster, tier or need that has left the tool matrix and held nothing written by a partner.
_Avoid_: Clean up, purge, remove

**Finding**:
A disagreement between the vault and the tool matrix that lint reports without failing.
_Avoid_: Warning, issue, stack finding (that is about the tools, not the notes)

### Knowledge Visualizer

**Galaxy**:
A tier as the Knowledge Visualizer draws it.
_Avoid_: Sector, wedge, ring

**Constellation**:
A cluster as the Knowledge Visualizer draws it, inside the galaxy of its tier.
_Avoid_: Group, arc, community

**Star**:
A tool as the Knowledge Visualizer draws it. A need and a free note are drawn too, and keep their own names.
_Avoid_: Node, dot, planet

**Cross-reference**:
A stated tie between two things in the Knowledge Visualizer: a tool serves a need, overlaps another tool, implements a cluster or replaces a tool, a need has its home in a cluster, or one note links to another. Belonging to a cluster or a tier is not one.
_Avoid_: Edge, relation, connection

**Unlinked**:
Said of a tool that has no cross-reference.
_Avoid_: Orphan, isolated

**Stack finding**:
Something the Knowledge Visualizer reports that the tools lack or double up on, such as a need that no implemented tool serves.
_Avoid_: Finding (that is the lint grade), insight, alert

### Map

**Map**:
The interactive 3D presentation of the framework.
_Avoid_: Graph, visualisation, viewer

**Plate**:
The flat rectangle that stands for one tier in the map. It is drawn as a face over an underside, which gives it its thickness.
_Avoid_: Plane, layer, disc

**Cell**:
The rectangle on a plate that stands for one cluster and holds its tools.
_Avoid_: Sector, wedge, region

**Mark**:
The small shape that stands for one tool in its cell.
_Avoid_: Node, dot, point

**Distance**:
One of the three zoom steps of the map: stack, tier or cluster.
_Avoid_: Zoom level, level of detail

**Role lens**:
The lens that brings forward the tools one role uses.

**Reach**:
The tools the lens that is on brings forward, across all eight tiers; under the role lens, the tools one role uses, and under the need trace, the tools that serve the need. With no lens, every tool is in reach.
_Avoid_: Scope, coverage

**Emphasised**:
Drawn at full strength: a tool that is in reach under the lens and passes the filters. Every other tool is faded.
_Avoid_: Highlighted, active

**Need trace**:
The lens that shows one need and the tools that serve it.

**Traced**:
Serving the need the need trace shows, or a need scheduled in the phase the phase scrub shows; a traced tool's mark takes the selected fill. A selected need is always the traced need. While tools are traced, the selection is marked by an `ink` ring or outline, not by the selected fill.
_Avoid_: Highlighted, linked

**Best fit**:
A traced tool the framework recommends for the need; its mark takes a ring.
_Avoid_: Recommended, primary

**Home cell**:
The cell of the cluster a need belongs to; the lines of a need trace start from it.
_Avoid_: Source, origin

**Need list**:
The needs in the rail, grouped by phase, shown while the need trace is on; a partner picks the need to trace there. Under the phase scrub it holds the needs of the phase shown, and no other. While it is shown, the filters and the outline fold to their headings.

**Phase scrub**:
The lens that steps through the roadmap phases and shows the needs and tools each one calls for. A step shows its own phase only, and moves by hand only.
_Avoid_: Time slider, timeline

**Phase strip**:
The five steps of the phase scrub, P0 to P4, at the bottom of the map; each gives its phase's number of needs and of tools. It is on the page only while the phase scrub is on.
_Avoid_: Timeline, slider, stepper

**Depth blur**:
The slight blur on the plates under the focused one, at the tier and cluster distances. The focused plate is never blurred. The dark skin has none, so it is switched off.
_Avoid_: Depth of field, bokeh, defocus

**Detail card**:
The panel that describes the selected tool, cluster or need. It stands at the right of the map, and at the bottom in the upright page layout.
_Avoid_: Tooltip, inspector, sidebar, bottom sheet

**Rail**:
The column down the left of the map that holds the title, the search box, the lens switch, the need list, the filters, the outline and the build stamp. In the compact page layout it stands as a column of icons, and in the narrow and the upright one as the bar.
_Avoid_: Sidebar, left panel, navigation

**Bar**:
The row of icons across the top of the map that the rail stands as in the narrow and the upright page layout. An icon opens its own part of the rail over the canvas.
_Avoid_: Toolbar, header, menu, navigation bar

**Page layout**:
How the panels are arranged for the size and shape of the window: full, compact, narrow or upright. The map is drawn in all four.
_Avoid_: Breakpoint, responsive mode, view

**Narrow layout**:
The page layout of a window under 1,024 pixels wide that is wider than it is tall, such as a phone on its side: the bar across the top, with the breadcrumb in its row, and the detail card at the right.
_Avoid_: Landscape mode, tablet view

**Upright layout**:
The page layout of a window under 1,024 pixels wide that is at least as tall as it is wide, such as a phone held upright, and of every window under 480 pixels: the bar across the top, the breadcrumb in a row under it, and the detail card at the bottom.
_Avoid_: Portrait mode, mobile view, phone layout

**Fallback page**:
The page a partner gets in place of the map where the browser has no WebGL: the static picture, a short explanation and a link to the tool matrix.
_Avoid_: Error page, degraded mode, lite version

**Static picture**:
The drawing of the stack at rest that stands in for the map where the browser has no WebGL: each tier's count and name, with a drawing of its plate.
_Avoid_: Screenshot, fallback image, thumbnail

**Build stamp**:
The data date and the build identifier at the foot of the rail, which tell a partner how current their copy of the map is.
_Avoid_: Version, footer, watermark

**Data date**:
The day the framework data in a copy of the map was generated.
_Avoid_: Last updated, timestamp

**Build identifier**:
The short commit a copy of the map was built from; it ends in "+" when the build held changes that commit does not.
_Avoid_: Version number, release, hash

**Outline**:
The tree of tiers, clusters and tools in the rail; it reaches everything the canvas does, by keyboard.
_Avoid_: Tree view, list, index

**Single keys**:
The keys that act anywhere on the page with no other key held: `/`, `?` and `1` to `4`. A partner can switch them off in the list of keys. Escape, Tab and the arrow keys are not single keys.
_Avoid_: Shortcuts, hotkeys

**Hover label**:
The small label that says where a mark stands and names its tool and its decision-class step: beside the pointer for the mark under it, and over a finger for the mark it holds.
_Avoid_: Tooltip, popup

**Hold**:
A finger kept in place on the canvas for half a second. It shows the hover label, as a mouse's hover does, and selects nothing.
_Avoid_: Long press, long tap

**Overlap group**:
A named set of tools that do the same job; the detail card lists a tool's fellow members.
_Avoid_: Duplicate set, alternatives

**Lens**:
A way of re-colouring or filtering the map that leaves every tool where it is.
_Avoid_: Mode, filter (when it means a lens)

**Filter**:
One of the seven ways to narrow the map to the tools that have a chosen value; the tools it leaves out fade in place.
_Avoid_: Lens (when it means a filter)

**Legend**:
The panel at the bottom left of the map that names the four decision-class steps, the states a lens or a filter adds to them, and the mark under the pointer. Under the bar it opens on request, from its icon.
_Avoid_: Key (a key is on the keyboard)

**Skin**:
One of the two sets of colours and line treatments the map can be drawn in, light or dark. The map is drawn in the dark one.
_Avoid_: Theme, mode, colour scheme

**View**:
A distinct spatial arrangement of the map.
_Avoid_: Layout, mode

### Scope pages

**Effort**:
One piece of work in the issue tracker, with everything written for it kept together: its tickets, specs, wayfinding map and research, whichever of them it has. It is not a ticket, which is one unit of work inside it, and not its wayfinding map, which is one file of it.
_Avoid_: Feature, project, epic, initiative

**Wayfinding map**:
The file in which an effort keeps its destination, its decisions so far and what is not yet specified. An effort has one or none. It is not the map.
_Avoid_: Map (that is the presentation of the framework), plan, roadmap

**Scope packet**:
The facts a program reads from one effort, the same on every reading: its tickets with their statuses and blockers, its headings, its links and its faults. Nothing in it comes from a model. It is not a scope page: a partner does not read it, a scope page is drawn from it.
_Avoid_: Context, snapshot (that is the matrix snapshot), bundle, payload

**Scope page**:
A disposable page or list drawn from a scope packet to answer one question about an effort, such as what can be picked up next. It is thrown away after use and changes nothing in the effort. It is not the map or Jarvis, which show the framework and its tools and not the work in progress, and it is not a lens, which re-colours the map.
_Avoid_: Lens, view (that is an arrangement of the map), dashboard, report
