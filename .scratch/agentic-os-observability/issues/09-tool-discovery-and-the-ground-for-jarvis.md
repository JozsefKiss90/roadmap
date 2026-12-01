# 09: Tool discovery and the ground for Jarvis

Type: grilling
Status: resolved
Blocked by: 01, 03, 05, 07
Map: [Agentic OS observability increment](../map.md)

## Question

Before the Markdown Engine and the Jarvis static layout are built, which tools in the tool matrix serve them, and what does Jarvis stand on now that the Obsidian Jarvis prototype is lost?

Settle: how wide the discovery goes and what it changes in the inventory, which of the three Jarvis references leads, whose tokens and whose parts Jarvis is made of, what the ticket 08 prototype holds, and which of this repo's design tools and methods move to the Agentic OS repo.

## Answer

Settled by grilling on 2026-12-01. All 832 rows of the tool matrix were read that day. Licences, stars and dates are as the matrix records them and were not re-checked against GitHub.

### Ground

- The map still ends at a spec. Ticket 08 stays a throwaway prototype in this repo. Implementation starts in the Agentic OS repo as its own effort.
- The Obsidian Jarvis prototype no longer exists. The three Jarvis references in `screenshots/jarvis/` take its place.
- FounderOS is cloned at `~/Code/FounderOS`. The Agentic OS repo does not exist yet.

### How discovery works

- The matrix is swept first. An outside search covers only the gaps the sweep exposes (ticket 10).
- A tool is eligible if it has a permissive licence (no GPL or AGPL), a commit in the last 12 months, runs on Linux and Node 22, fits the settled stack, and does not need a service that acts or writes on its own.
- A design or agent tool used only while building (a skill, an MCP server, Figma) is judged on whether it works in the owner's setup, not on licence or stack.
- Choosing a tool does not change its decision class. Decision class means intent; status belongs to the vault. The chosen tools become the first promotions once the vault exists.
- A chosen tool that is missing from the matrix gets a row only if a partner would ask "is it implemented and healthy?" about it on its own. A package that only exists inside another one is recorded in this ticket and in the new repo's `package.json`.

### What the sweep found

The matrix holds agent-side tooling and patterns and almost none of the libraries the engine or Jarvis would import. Absent on 2026-12-01: unified, remark, rehype, micromark, gray-matter, zod, chokidar, better-sqlite3, d3-force, graphology, Radix, Tailwind, Next.js, React, any sparkline-grade chart library, axe-core, fast-check and Impeccable.

FounderOS has no markdown, three.js or chart library. Its charts are hand-drawn SVG in the G kit.

### Shortlist

Matrix ids.

| | Adopt now | Reference only | Later increment | Rejected |
|---|---|---|---|---|
| **Markdown Engine** | `obsidian-skills`, `obsidian-help`, `vitest`, `json-schema`, `pre-commit` | `basic-memory`, `beads`, `dev-graph`, `karpathy-llm-wiki-blueprint`, `wiki-harness` | `sqlite`, `bm25-full-text-baseline`, `mcp-vault-mcpvault`, `vale` | `pandoc`, `prettier`, `dataview`, `neo4j`, `networkx`, `duckdb` |
| **Jarvis** | `figma-mcp-official`, `figma-context-mcp`, `hallmark`, `ui-ux-pro-max`, `playwright`, `playwright-mcp-microsoft-playwright-mcp`, `better-icons`, `agent-skills-specification` | `tuios`, `agent-standup`, `mission-control` | `chrome-devtools-mcp`, `three-js`, `react-three-fiber`, `threejs-skills`, `motion-skills` | `shadcn-ui`, `3d-force-graph`, `lightweight-charts`, `anime-js`, `21st-dev-magic-mcp`, `screenshot-to-code` |

What each adopted tool is for:

- `obsidian-skills`: the syntax reference for the wikilink, embed and callout handlers.
- `obsidian-help`: a ready vault to test the round trip on.
- `json-schema`: the export of the zod note schema.
- `pre-commit`: where the vault lint runs.
- `agent-skills-specification`: the format the skills catalogue parses.
- `basic-memory` and `beads`: markdown with a derived SQLite index, the shape planned for the next increment. `basic-memory` is AGPL, so ideas only.

Why the rejections:

- `shadcn-ui`, `21st-dev-magic-mcp`: a second kit beside the G kit.
- `3d-force-graph`: the Network section is an SVG radial (ticket 07).
- `pandoc`, `prettier`: a second serialiser. The fixed point of ticket 01 holds only with one.
- `networkx`: Python. The metrics are copied with FounderOS's own code.
- `lightweight-charts`: financial charts. The G kit has its own.
- `mcp-vault-mcpvault` is deferred, not rejected: it writes, so it waits for the increment that acts.

### Rows added to the matrix

Seven: `unified` (one row for the unified, remark and rehype pipeline), `g-kit`, `founderos`, `impeccable`, `d3-force`, `zod`, `next-js`. Whatever ticket 10 selects joins only if it passes the same test.

Hallmark is installed as a project skill and locked in `skills-lock.json` before the design profile is copied, because the loop's direction stage depends on it.

### What Jarvis is made of

Recorded in [ADR 0005](../../../docs/adr/0005-jarvis-is-built-from-the-g-kit-and-wears-the-obelisk-tokens.md).

- **Layout**: the dark violet "Claude × Obsidian" reference leads for the panel grid and density. The other two lend single ideas: bar lists from the light one, trace and checkpoint panels from the orange one. Structure and proportions only; no text, mark, colour or brand is copied.
- **Tokens**: the Obsidian Obelisk in this repo's `DESIGN.md`. The G kit is re-skinned to them.
- **Parts**: the G kit is the only component kit. "Compatible, and vice versa" means a FounderOS G page drops into Jarvis without rework, and a part built for Jarvis is a G kit part.
- **Centre**: the Knowledge Visualizer's SVG radial. There is no three.js in Jarvis in this increment. A crystal or particle layer behind the radial is later, decorative work.
- **Kind colours**: the Obelisk has none for the five node kinds. They are chosen in the direction stage of the new repo's design loop. They may not reuse the four decision-class colours, and each kind also differs by shape.
- **Screen sizes**: 1440 pixels and wider first, one narrower layout down to 1024, no phone layout in this increment.

### Moving from a star

- **To its note**: the note opens inside Jarvis, rendered by the Markdown Engine in the centre region in place of the current section. A secondary link opens the same note in Obsidian.
- **To the framework map**: the map opens in a new tab, focused on the tool through its URL fragment (`#cluster=4A&select=tool:serena`). The map already reads this, so nothing in it changes. Embedding is later.

### The ticket 08 prototype

- One plain HTML file with CSS under `.scratch/agentic-os-observability/prototype/`. No React and no G kit code. Grey shapes and text labels.
- Fed by a mock slice of `tool-framework.graph.json`.
- The mock shows a plausible later state, labelled as mock: about 40 implemented tools across five tiers, three in attention, two retired, about ten needs covered, one of each stack finding. A switch shows the true day-one state, in which every tool is catalogued and all 33 needs are uncovered.

Regions:

| Region | Holds |
|---|---|
| Top strip | counts (catalogued, implemented, retired, in attention), lint grade, uncovered needs, unlinked tools |
| Section tabs | Network, Matrix, Timeline, Ranking, Stack findings |
| Centre, largest | the Knowledge Visualizer's current section, or an opened note |
| Upper left | the focused tool, cluster, tier or need: status, the three state readings, "open note" and "show in framework map" |
| Upper right | stack findings, top five |
| Lower row | Usage, skills catalogue, brain observatory |
| Bottom card row | the eight tiers, each with its counts |

Left out: the event log, the run sparklines, the pulse line and the terminal panel. Nothing acts in this increment, so they would have nothing true to show.

### What moves to the Agentic OS repo

- The eight-stage design loop and its pass record, with Hallmark setting the direction because the page is new.
- The Figma blueprint, without the `3D_STAGE` layer and the scene spec.
- The contrast and accessibility checks and the named-view screenshot script. The touch check stays behind.
- The rule that nothing depends on a person typing markdown, and the glossary's avoid lists.
- Its own `PRODUCT.md` and `DESIGN.md`. The Obelisk tokens are copied in; this repo's `DESIGN.md` stays their source and the copy is checked against it, as the matrix snapshot is.

The ticket 08 prototype skips Figma and the loop. Its job is where the panels sit, not the look.

### Left to later tickets

- Ticket 10: the five outside questions.
- Ticket 08: the prototype itself.
- The direction stage in the new repo: the five kind colours and shapes.
- The first implementation ticket in the new repo: proving that the G kit carries the layout.
