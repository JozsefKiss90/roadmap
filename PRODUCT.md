# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

One person: the owner of this repo, working alone. Confirmed on 2026-11-28.

The glossary and the map's spec speak of partners and four roles (Architect, Designer, Analyst, Trader). Those stay as the framework's vocabulary and as the role lens in the map. They do not describe a present audience: nobody else reads or uses this work today.

## Product Purpose

The product is the Agentic OS tool framework and the map that presents it.

The framework catalogues tools (805 rows in the tool matrix on 2026-11-28), sorts them into eight tiers and their clusters, and maps them to the 33 needs taken from the AI 2027 roadmap. The tool matrix answers row questions: look up, sort, filter. The map answers the questions rows cannot: where a tool sits in the stack, what sits around it, which tools a need pulls in across tiers, and what each roadmap phase calls for.

Two purposes are confirmed, neither yet broken down into itemised goals:

- **Decide the stack.** Choose which tools to commit to, plan, keep optional or guard, and see overlaps and gaps before adopting anything.
- **Run the system.** Serve as the primary inventory that the Agentic OS tracks and monitors, so tool status and health can be overseen from Jarvis.

**Current scope (2026-11-28):** redesign and enhance the look of the 3D framework map.

## Positioning

Every tool has one fixed place. Lenses and filters re-colour the map and never move anything, so the layout can be learned. The spec states that the map must not look like a typical graph-visualisation demo.

## Operating Context

- The map is opened by double-clicking one HTML file: no install, no server, no network (ADR 0003).
- It must run well on a mid-tier laptop, and on Linux (workstation migration expected early December 2026).
- The tool matrix CSV (`tool-discovery/tool-matrix.csv`) is the source of truth. The map's graph data is generated from it and fixed at build time; a change to the matrix needs a rebuild.
- Jarvis and the rest of the Agentic OS live in a separate repo. The map stays its own build here and is linked or embedded from Jarvis, not rewritten.
- The roadmap page (`AI_roadmap_2027.html`) and the six diagrams in `diagrams/` are supporting material, outside this record.

## Capabilities and Constraints

Confirmed functionality of the map, in the vocabulary of `GLOSSARY.md`:

- Tiers as plates, clusters as cells, tools as marks; three distances (stack, tier, cluster).
- Three lenses (role lens, need trace, phase scrub) and seven filters.
- A rail with search, lens switch, need list, filters, outline and build stamp; a detail card; a legend; a hover label.
- Four page layouts (full, compact, narrow, upright), down to a 360 by 640 phone.
- A fallback page with a static picture where the browser has no WebGL.

Constraints:

- One self-contained file with a 5 MB size budget; nothing is fetched at run time (ADR 0003).
- The layout is pinned and computed at build time (ADR 0002).
- Stack: TypeScript, Vite with `vite-plugin-singlefile`, three.js. Fonts are bundled locally.
- Terms come from `GLOSSARY.md`, including its "avoid" lists.
- Nothing in the Agentic OS may depend on a person typing markdown.
- Built output: edit the sources under `framework-map/`, not the built `framework-map.html` at the root.

Open decisions:

- The itemised goals under "decide the stack" and "run the system".
- How far the redesign may depart from ADR 0001 (style guide extended, not changed) and ADR 0004 (the map's own dark skin). Both are accepted records of the look being redesigned; the redesign decides whether they are kept, amended or superseded.

The redesign's direction is "The Obsidian Obelisk". `DESIGN.md` states it, from the blueprint in `obsidian-obelisk-prototype-blueprint.md`. Its finish and materials are still to be validated in the prototype. The tier titles stay in the scene as built; one 3D obelisk in their place is later work.

## Brand Commitments

- The name is "Agentic OS tool framework". "Hermes OS" and "AI OS" are retired names and still appear in older files.
- No other brand commitment was confirmed. The existing "Ivory and cobalt" style guide (`references/style-guide.md`) and the dark skin are the incumbent look, not a binding one, while the redesign is open.

## Evidence on Hand

- The tool matrix, cluster, need, overlap and vocabulary files in `tool-discovery/`.
- The generated graph, `tool-discovery/tool-framework.graph.json`.
- The map's spec and tickets in `.scratch/framework-map/`, and ADRs 0001 to 0004 in `docs/adr/`.
- The map's own checks: unit tests, `npm run contrast`, `npm run touch`, `npm run accessibility`, `npm run screenshots`.
- Screenshots of the current map in `screenshots/`.

There are no outside users, testimonials, usage figures or customers. Future work must not invent any.

## Product Principles

1. **A fixed place for every tool.** Nothing moves unless the user moves it; the map is calm at rest.
2. **The matrix is the truth.** The map shows what the tool matrix holds and agrees with it, tool for tool.
3. **Opens anywhere, needs nothing.** One file, offline, on modest hardware.
4. **One vocabulary.** What the screen says matches `GLOSSARY.md`.
5. **No single signal.** Meaning is never carried by colour alone or by form alone.

## Accessibility & Inclusion

- Text meets the contrast contract in the style guide: 4.5:1 for regular text and 3:1 for large text, checked by `npm run contrast`.
- Everything the canvas reaches is reachable by keyboard through the outline; single keys can be switched off.
- Reduced motion is honoured.
- On-screen text is at least 12 pixels for names and 11 for tags.
- A review with a real screen reader (NVDA or VoiceOver) is still outstanding (ticket 16).
