# Spec: Network Panel visual redesign, holographic voxel cyberspace (revision 3)

Status: resolved. The owner approved the implemented design as it stands on 2026-12-07 and promoted it to layout v2 (`prototype/layout/versions/jarvis-layout.v2.html`), accepting every deviation and open question in [`issues/40-report.md`](../issues/40-report.md) unchanged. Where this text still differs from that build (for example D5's bloom members, D8's L0.4 size, D10's tool sizes), the approved build wins. (The S0 direction frame was the design authority from 2026-12-06; its scaffold was removed by ticket 40, and its images stay in `../direction-s0/`.)
Parent effort: [Galaxy Centre and Network Panel](../spec.md). Its data model, layout maths, semantics and interaction model still hold. Its visual language does not.
Brief: [JARVIS — Network Panel Visual Redesign](../JARVIS%20—%20Network%20Panel%20Visual%20Redesign.md), as amended by the owner on 2026-12-06 (see "Changes to the brief").
**Design authority: the S0 direction frame.** Its images are in [`../direction-s0/`](../direction-s0/), and its reference drawings are `prototype/src/direction-s0/drawings.ts` with their colours in `prototype/src/look/direction-s0.ts`. The test-only fragment `#direction=s0` on the approve-all meta build shows it live.
Visual references:
- `screenshots/jarvis/UI/` (refs 01 and 02): a wireframe tunnel HUD and a voxel ring scene.
- `screenshots/jarvis/Screenshot from 2026-12-01 15-09-03.png` (ref 03, the right-hand crystal): the gem's shape.
- `screenshots/jarvis/Screenshot from 2026-12-01 15-10-27.png` (ref 04): the gem's dark interior.
- Layout v1 (ref 05): the before state.

Baseline: branch `jarvis-panel-11-20` at `8f93082` plus the uncommitted S0 work. Layout v1 is released and untouched.
Supersedes: revision 2 (a copy is in [`superseded/`](superseded/retro-futuristic-cyberspace-redesign.rev2.md); it was never committed), revision 1 (in git history), and tickets 21 to 31.

Vocabulary follows `GLOSSARY.md` and the parent spec: a **galaxy** is a tier as drawn, a **constellation** a cluster as drawn, a **star** a tool as drawn. Asset codes (L0.1 … L9.5) are registry codes. Working terms of this spec:

- **Map:** the data-driven layout. It covers every anchor position, ring radius, wedge angle, gem slot, star and need position, every pick target, and the camera and its limits. The map is frozen.
- **Drawing:** how an asset renders its part of the map.
- **Direction frame:** the S0 still and its reference drawings, as approved by the owner. It is the target for every asset.
- **S0 drawing:** the function in `drawings.ts` that draws an asset in the direction frame. Each ticket ports one or more S0 drawings into the asset's real factory.
- **Kit:** the shared parts the S0 drawings use: voxels, the stepped pixel circle, the crystal shader, particle sets, vector lines and seeded noise. S1 promotes them out of the throwaway module.

The governing line: **the same network, map, semantics and functionality, drawn in a new language: holographic obsidian crystals and voxels in black space, not a re-tuned v1.**

---

## How we got here (read this first)

| Attempt | Owner verdict | Lesson, now a rule |
|---|---|---|
| Revision 1, Waves 1 and 2 | "the same mixed ornamental kitsch", "opaque pink" gems | Freezing the drawings froze the old language. Only the map is frozen (D1). |
| Revision 2, S0 pass 1 (neutral grey-blue "ice" lines on the v1 factories) | "essentially the same as v1 … unnecessary parts removed", "fixated on the previous design" | Tuning a v1 factory is not a redesign. Each drawing is replaced outright from its S0 drawing (D2). |
| S0 pass 2 (vertical crystals, voxels, cyan wireframe rings) | "much better" | The direction: crystals, voxels and pixel steps |
| S0 passes 3 to 6 (tile spokes, block dial, particle halo, violet tile rings, no halo line, no zigzag, no markers) | "almost perfect"; then promoted | The frame below, exactly |

The owner judged whole-panel frames beside the references, not per-asset numbers. Every stage keeps judging that way (D13).

---

## Problem Statement

Layout v1 mixes three registers: synthwave crystals (the stars and gems), an antique structure (the Greek-key meander, ivory astrolabe rings, the gold zodiac bezel, the carved arch) and a naturalistic galaxy (the starfield, nebula and fog). The cluster gems are opaque pink plastic. The purple relation web hazes the centre. Lines carry no weight system.

The owner wants one coherent retro-futuristic language. It is now fixed by an approved frame instead of words. The task is to rebuild every asset in that language on the frozen map, through the existing pipeline (registry, factories, asset pages, meta prototype, approval, layout release), without the S0 shortcuts:
- The S0 drawings have no picking.
- They have no states (hover, focus, dim, hide, isolate) and no themes or tiers.
- They have no reduced-motion behaviour, no animation and no tests.

## Solution

**The language, as the frame shows it:**

- **Black space over a far ground grid.** The void is black. A square lattice lies far below the disc and fades with distance. There is no starfield, nebula or fog.
- **Holographic obsidian crystals for the clusters.** Each gem is a vertical, faceted crystal drawn in two translucent passes: back faces first, then front faces. The interior is dark violet, the edges are lavender, the vertex points are bright, and a few specks sit inside. A lit cluster's crystal is taller and stands on a two-ring projector pad. An unlit cluster's crystal is short and dark.
- **Voxels for counts and things.**
  - Each tool is a shaded cube. An implemented tool is a lime cube with a cyan outline; a catalogued tool is a small dark green cube.
  - Each tier's implemented count is a stack of blocks at the rim.
  - Each tier's implemented share is a lit block bar on the dial.
  - The centre is a translucent voxel step pyramid.
  - The authority rings are bands of flat violet tiles, with more rows nearer the centre.
  - The wedge spokes are runs of flat cyan tiles.
- **Pixel steps.** The centre boundary is a circle rasterised on a square grid, a stepped Minecraft-style outline.
- **A particle halo.** The outermost orbit is a band of floating lavender particles with no line.
- **Wire forms for needs.** Each need is a blue wire octahedron.
- **No relation threads at rest.** Relations appear only for a focus.
- **The HUD in the same language.** It uses mono text, chamfered glass, cool grey-blue text and edges, and digits instead of Roman numerals.

**The process:**
- S1 promotes the kit and the palette.
- Each later ticket ports one asset family's S0 drawings into its factories, adds the states, themes and tiers, and ends with a whole-panel capture beside the direction frame.
- The owner approves the entries.

**Reuse:**
- The S0 drawings are the reference implementation. Their numbers are the starting values.
- The look core, hook probes, capture pipeline, fat-line renderer, gem two-pass structure, approve-all build and the `check-meta-21` runner carry over.

---

## Changes to the brief (owner instructions, 2026-12-06)

| Brief | Was | Now |
|---|---|---|
| §5.1 No new assets | Nothing added, nothing removed | No new registry identity. Entries whose role belongs only to a retired register are **removed** (D2). New drawings live inside existing entries. |
| §5.2 Geometry preservation | Geometry, silhouettes and iconography frozen | Only the **map** is frozen (D1). Drawings, silhouettes and icons follow the direction frame: tools are voxels, needs are wire octahedra, gems are vertical crystals. |
| §3 Ref 04 | Gems keep "their assigned colours" | Gems are holographic obsidian in the violet family (D6), per the owner's ref 03 and ref 04. |
| §5.3 Semantic preservation | — | Stands: every status, liveness and relation rule still holds and is still distinguishable. Only the marks change. |

Everything else stands: scope isolation (§5.4), dark in both themes, performance.

---

## User Stories

1. As a partner, I want the panel to look like the approved direction frame, so that the redesign I approved is the one I get.
2. As a partner, I want implemented tools to be the brightest marks (lime voxels) and catalogued tools quiet small cubes, so that the status hierarchy reads at a glance.
3. As a partner, I want retired and faint tools, attention, active and idle tools still distinct by form as well as colour, so that I can read liveness and status without colour.
4. As a partner, I want each cluster shown as a vertical holographic obsidian crystal, taller and on a projector pad when the cluster is lit, so that lit clusters read as alive and the rim reads as precious and technical.
5. As a partner, I want each tier's implemented share and count visible as blocks on the dial and at the rim, so that I can compare tiers without reading numbers.
6. As a partner, I want the authority rings to read as heavier nearer the centre (three, two and one tile rows), so that I can judge authority from shape alone.
7. As a partner, I want the space around the network black, with only a faint far grid and a quiet particle halo, so that the data stands out.
8. As a partner, I want no relation web at rest, and a focus's relations clearly drawn when I focus something, so that the centre stays clean and the links I ask for are there.
9. As a partner, I want the HUD in the same language as the scene, every text at least 11 px and 4.5:1 against what is behind it, so that the panel is one interface and stays legible.
10. As a partner, I want hover, focus, Dim and Hide, the legend, Reset, Escape, R, URL state and keyboard access to work as today, so that nothing I rely on breaks.
11. As a partner, I want the same dark panel in both page themes, a coherent low tier without bloom, the frame budget held and reduced motion respected, so that comfort and speed are unchanged.
12. As a partner, I want the legend's icons to show the new marks (voxel, crystal, wire octahedron), so that the legend matches the scene.
13. As the owner, I want every ticket to end with a whole-panel capture beside the direction frame, so that I can stop drift early.
14. As the owner, I want every reworked entry to arrive `in review`, and never approved by an agent, so that I still approve one asset at a time.
15. As the owner, I want proof that the map did not move, so that I can trust the information is the same.
16. As an implementing agent, I want the S0 drawing of my asset as the reference implementation and its numbers as the starting values, so that I port a design instead of inventing one.

---

## Implementation Decisions

Values are marked **[S0]** when taken from the direction frame's drawings (the authority), **[G]** when grounded in today's code, **[M]** when measured earlier, and **[P]** when proposed. A range in brackets is the tuning an agent may do without asking. A change outside it needs the owner.

### D0. Design authority

- **Precedence:** owner ruling > the direction frame > an approved asset version > this spec's [P] defaults > agent judgement.
- **Faithful port.** A ticket's result at the rest camera, dark, high tier, must match its S0 drawing in the composed panel: the same forms, colours, proportions and visual weight. Where the factory needs a state the frame does not show (hover, focus, dim, low tier, light theme), the agent designs it in the same language and records it in the asset's look file as `[designed: <ticket>]`. The owner reviews it.
- **Roles, not literals.** Factories read palette roles (D6) and look parameters. Colour literals stay only in `src/look/` [G, enforced by test]. Line widths and voxel sizes are look parameters with ranges.
- No reviewer reports "outside the spec's range" against the direction frame. The frame wins, and the spec is corrected in the same commit.

### D1. The map is frozen

These are unchanged and asserted through the anchor list (Testing):
- **Layout radii [G]:** sigilRing 462, plateInner 70, plateOuter 440, cellInner 400, cellOuter 426, clusterMark 432, guideRings 160/280/360, halos 492/540, tierLabel 482, notesLabel 545, tierAnchor 260; `CENTRE_RADIUS` 70.
- **Heights [G]:** `LIFT` 0.26, `NEED_Y` 0.1, `STAR_Y` 0.012, `CLUSTER_Y` 0.01.
- **Positions:** wedge angles; star, need and note positions and y-spread; gem slots (`ctx.cartouches`); bands (`bandSectors`).
- **Picking:** every pick target and its id.
- **Camera:** `HOME {dist 16.6, polar 0.9}`, FOV 30, orbit limits (distance 6 to 21, polar 0.18 to 1.2).
- **Behaviour:** state rules, timings and interaction.

A drawing may add geometry above or beside its anchors. Examples are a crystal's height, a block stack and the halo band's spread. It may never move an anchor.

### D2. Inventory

The registry goes from 47 to 43 entries. Mark each removal in the parent spec's row, as was done for L1.1 [G]. Removed:

| Code | Why |
|---|---|
| L0.2 far starfield | Naturalistic register; the frame has none |
| L0.3 nebula veils | Same |
| L1.2 galaxy fog | Same |
| L7.3 constellation ribbons | The owner: no relation threads around the centre. A focused cluster's members are already shown by L7.2 and L4.2 |

**Re-roled** (the same identity with a new drawing; the registry names stay):

| Code | New role |
|---|---|
| L1.4 rim glow | Rim tier stacks (D9) |
| L3.2 orbit halos | The particle halo; one band replaces both scan rings (D8) |
| L2.3 sigil ring | The block dial (D9). Its numerals move to the L2.4 chips |
| L3.4 galaxy centre | The voxel step pyramid (D8). Ruling R3 |
| L7.1 serve arcs | Drawn only for a focus or hover, never at rest (D11) |

Every entry is reworked from its S0 drawing, or designed in the same language where the frame has none (D0). No entry keeps its v1 drawing, except the DOM-only entries whose structure stays (L2.4, L2.5, L8.3 to L8.8, which are restyled), the post entries L9.1 and L9.2 (retuned), and the motion entries L9.3 to L9.5 (unchanged behaviour).

### D3. The kit (S1 promotes it out of `src/direction-s0/`)

| Kit part | S0 source | Becomes | Contract |
|---|---|---|---|
| Vector lines | `Ink`, `handleOf`, `createVectorLine` | `look.lines` (the fat-line renderer promoted from the L3.1 folder) | Segments with `widthPx`, `alpha`, `haloAlpha`, `capped`; a 1 device px floor |
| Voxels | `shadedCube`, `voxels`, `cubeEdges` | `src/assets/kit/voxel.ts` | Instanced shaded cubes. Face shades [S0]: top 1, ±x 0.72, ±z 0.5, bottom 0.3. Per-instance colour, size, yaw, and a y-scale for flat tiles. An optional cube outline through `look.lines`. Picking by instance id |
| Pixel circle | `pixelCircle` | `src/assets/kit/pixel.ts` | Draws the boundary edges of the grid cells whose centres lie inside the radius |
| Crystal | `crystalPoints`, `CRYSTAL_*`, the two-pass setup | `src/assets/kit/crystal.ts` + `glsl.ts` chunk | A seeded convex point set gives the hull. Flat facets come from screen derivatives, with Fresnel. Back pass, then front pass, neither writing depth. Hull edges are drawn as vector lines; nodes and specks as points |
| Particles | the `dots` sets in the halo and crystals | `src/assets/kit/particles.ts` | Fixed screen-size point sets in size classes; seeded |
| Seeded noise | `rng` | `src/look/rng.ts` | FNV-1a seed with a murmur-style mix; the same string always gives the same shape |

The kit lives under `src/assets/kit/`. It has no colours, only role names passed in. Each kit part has a Node test of its pure maths (hull point counts, pixel-circle closure, seeded determinism).

### D4. Line and tile weights [S0]

| Use | Width | Alpha |
|---|---|---|
| Lit crystal edges | 1.25 px | 0.75 |
| Unlit crystal edges | 1.0 px | 0.6 |
| Implemented voxel outline | 1.25 px | 0.95 |
| Tier-stack outline | 1.0 px | 0.55 |
| Bracket arcs | 1.0 px | 0.26 (end ticks 0.42) |
| Centre boundary ring | 1.0 px | 0.55 (ticks 0.6) |
| Pixel outline | 1.0 px | 0.75 |
| Need wire | 1.0 px | 0.9 |
| Projector pad, inner ring | 1.0 px | 0.6 |
| Projector pad, outer ring | 1.0 px | 0.3 |
| Platform guide rings | 1.0 px | 0.1 |

Halo (bloom-side) alphas are 0 to 0.18, as in each drawing. Range: ±0.25 px and ±0.1 alpha.

### D5. Effects

- Bloom stays selective [G]. Members: implemented voxels and their outlines, lit crystal edges and nodes, the lit dial blocks and tier stacks, and the semantic liveness marks.
- Never bloom members: the ground grid, the platform, the authority tiles, the spoke tiles, the halo particles and catalogued voxels.
- Scanlines stay at 0. The post values are retuned in S5 (ticket 40) against the frame.

### D6. Palette [S0]

S1 moves these into `palette.ts` as roles in both themes. The scene is identical in both page themes [M]. The hex values are the direction frame's.

| Role | Hex | Used by |
|---|---|---|
| `space.void` | #030307 | L0.1 |
| `space.gridFar` / `space.gridNear` | #1B2633 / #2C3B4B | L0.1 ground grid |
| `platform.face` | #06090D (α 0.74) | L1.3 |
| `structure.dim` | #55687A | L1.3 guide rings, L3.3 ring |
| `tile.base` / `tile.hot` | #1A6F80 / #3FE0F0 | L2.2 spokes, L4.2 brackets (hot, at 0.8 emission) |
| `pixel.line` | #2FB8D0 | L3.3 pixel outline |
| `authority.core` / `authority.edge` | #6E52D8 / #3E2C8C | L3.1 tile rows (middle row / edge rows) |
| `crystal.interior` | #0E0820 | L4.1, L3.4 |
| `crystal.tint` | #3B2380 (unlit × 0.55) | L4.1, L3.4 |
| `crystal.edge` / `crystal.edgeUnlit` | #C9B6FF / #5E4E98 | L4.1, L3.4 outline |
| `crystal.node` / `crystal.speck` | #F0EAFF / #9A84FF | L4.1 |
| `orbit.speck` | #D8CCFF | L3.2 |
| `voxel.lit` / `voxel.edge` / `voxel.catalogued` | #A4FF3E / #7FF6FF / #2C7F66 | L5.1, L1.4, L2.3 |
| `bar.off` | #16323A | L2.3 unlit blocks |
| `need.wire` | #5FA8FF | L5.2 |
| `hud.glass` / `hud.edge` / `hud.neon` | #04070B / #A9BACB / #DCE6EF | L8.x |
| `hud.text` / `hud.mute` | #D6E0EA / #8494A4 | L8.x |
| `tier.amber` | `tierGoldEdge` [G] | HUD tier digits |

In `palette.ts` (S1, ticket 32) each role is a camelCase key under the last heading, the same in both themes: the dotted name run together (`space.void` → `spaceVoid`), except the HUD roles, whose plain names the ticket 15 HUD keys already hold: `hud.glass` → `hudIceGlass`, and so `hudIceEdge`, `hudIceNeon`, `hudIceText`, `hudIceMute`. `D6_ROLES` maps every dotted role to its key.

Unused v1 keys stay in the palette [G rule], and no factory reads them. The structure keys of the old registers (`meanderGold`, `bezelIvory`, `bezelGold`, `ringIvory`, `archEdgeLine`, `cyber*`) must not be read by any factory (coherence check).

### D7. Gem: holographic obsidian crystal (L4.1, and through it L5.3) [S0]

- **Shape:** a seeded convex hull of 13 points, seeded by the cluster id.
  - A bottom apex.
  - A lower ring of 6 points at 0.26 to 0.36 h, radius 0.8 to 1.15 w.
  - An upper ring of 5 points at 0.6 to 0.72 h, radius 0.55 to 0.85 w, turned 0.6 rad from the lower ring.
  - A top apex jittered ±0.2 w.
  - Lit gems: h 0.52, w 0.095. Unlit gems: h 0.34, w 0.065, in world units. Base at y 0.03 on the gem slot.
- **Passes:** a back pass (BackSide, α 0.7 + 0.1 Fresnel, shade × 0.7), then a front pass (FrontSide, α 0.4 + 0.45 Fresnel).
  - Neither pass writes depth. Render order: back 5, front 6, points 7.
  - Front colour: `mix(interior, tint, mix(0.18, 0.9, fresnel))`, times a facet value `0.75 + 0.5|n.y| + 0.25 n.x`.
  - Fresnel is `(1 - |n·v|)²`.
- **Lines:**
  - Hull edges (threshold 1°) as vector lines.
  - Lit gems also get vertex nodes (2 px, α 0.85), 9 interior specks (1.5 px, α 0.7) and a projector pad: rings at 0.085 and 0.12 world units around the base, at y 0.004.
- **Keep:** 57 gems, the lit rule (`litClusters`) [G], picking, hover, focus. The 9 s glint and the 0.9 s focus sweep are re-expressed on the new gem: the glint as one travelling bright edge, the sweep as a pad-ring pulse `[designed]`.
- **Legend (L5.3):** the same crystal from the shared offscreen renderer, at least 22 device px tall at DPR 2.
- **Ranges:** h ±15%, w ±15%, all alphas ±0.1.

### D8. Environment, ground and centre [S0]

- **L0.1 void and ground grid:** a background sphere, radius 90, BackSide, with no depth test or write and render order −1000. It adds no draw call beyond its own.
  - Per fragment: the ray meets the plane y = −9 (uH), lattice cell 1.6.
  - The lattice is anti-aliased with `fwidth` and faded by distance (near 12 → far 46).
  - It is faded out when cells get denser than 0.22 to 0.45 of a pixel, which prevents moiré.
  - It only shows below the horizon. Colours `space.*`.
- **L0.4 signal packet:** not in the frame. Designed as a single lime voxel (0.04) gliding along a ground-grid line every 20 to 40 s, shown only on the high tier and never under reduced motion `[designed]`.
- **L1.3 platform:** a ring 0.70 to 5.1 world units at y −0.24, `platform.face` α 0.74, render order −10. It carries the three guide rings at y −0.235 (W 1, α 0.1). No radial lines; the spokes replace them.
- **L3.2 particle halo:** about 1,400 points between halos[0] + 4 and halos[1] + 6.
  - The radius follows a sum-of-three-uniforms distribution around the band's middle.
  - y is 0.03 ± 0.01.
  - Three size classes: 1.5 px α 0.45 (80%), 2.5 px α 0.7 (17%), 4 px α 0.95 (3%).
  - Seeded `orbit-halo`.
  - **No line, no dashes, no satellites** (owner ruling).
- **L3.3 centre boundary:**
  - A W1 ring at r 70 (`structure.dim`, α 0.55) with four ticks at 45° + k·90° from r 62 to 78.
  - Plus a stepped pixel circle: radius 0.66 world units, cell 0.06, y 0.003, `pixel.line` α 0.75.
- **L3.4 centre:** a translucent voxel step pyramid at the origin.
  - Layers of 5 × 5, 3 × 3 and 1 × 1 cubes of 0.07 (drawn 0.96 of that size), `crystal.tint` α 0.55.
  - Cube outlines in `crystal.edge`, α 0.45 below and 0.95 at the top (ruling R3).

### D9. Structure and tier identity [S0]

- **L2.2 spokes:** along each wedge boundary (`ctx.wedges[].a0`, including the notes wedge), flat tiles every 0.13 world units from r 84 to r 432.
  - Every fifth tile is `tile.hot` at 0.04; the rest are `tile.base` at 0.028.
  - Tiles sit at y 0.006, are 0.3 as tall as wide and face along the spoke.
- **L3.1 authority rings:** bands of flat tiles.

  | Ring | Rows | Strength |
  |---|---|---|
  | r 160 | 3 | 1 |
  | r 280 | 2 | 0.8 |
  | r 360 | 1 | 0.62 |

  - Tile size 0.05 × (0.7 + 0.3 × strength). Row and arc pitch 0.066. y-scale 0.3, α 0.9.
  - The middle row is `authority.core`, the edge rows `authority.edge`.
  - A tile is skipped where a spoke passes (angular distance × r < 0.9 pitch).
  - **No markers, no lines, no glow** (owner ruling).
- **L2.3 block dial:** at r 462 (sigilRing), one bar per tier wedge (none for notes).
  - Block 0.05, pitch 1.35 × block along the arc.
  - Lit blocks: `voxel.lit`, full size, raised to 0.35 of their size. The last lit block gets a `tile.hot` outline.
  - Unlit blocks: `bar.off`, 0.8 size.
  - Lit count (ruling R1): `max(1 if any implemented, round(n × log(1 + 99·share) / log 100))`, where share = implemented / tools in the tier. This replaces the frame's `share × 6`.
- **L1.4 tier stacks:** at r halos[0] + 10 on each tier's mid angle, one 0.075 `voxel.lit` cube per implemented tool.
  - Stacked 6 high, then a second column. Faces yawed to the radius. Outline α 0.55.
  - Hover or focus on a tier lights its stack `[designed]`. Ruling R2.
- **L2.1 tier plate and L5.4 tier icon:** not visible in the frame. L2.1 becomes a near-invisible per-wedge pick and hover surface; its hover light is the stack plus the bar. L5.4 (legend) shows one lit dial block beside one stack cube `[designed]`.
- **L2.4 and L2.5 labels:** the existing chips, restyled (D12). The tier chip leads with the tier digit (T3 → "3") in `tier.amber` mono bold, not a Roman numeral.

### D10. Stars, needs, notes and statuses [S0 where shown]

- **L5.1 tool voxels**, carrying L6.1, L6.3, L6.4 and L6.5:
  - Every tool is a shaded cube at its star position, yawed to face the centre.
  - Implemented: `voxel.lit`, 0.075, with a `voxel.edge` outline (W 1.25, α 0.95, halo 0.12).
  - Catalogued: a solid `voxel.catalogued` cube, 0.046, α 1 `[designed: 36]`.
  - Faint (catalogued under Dim, the panel's rest): the frame's catalogued cube, `voxel.catalogued` α 0.85, raised from 0.026 to 0.036 because 0.026 draws 1.5 device px at the rest camera and AC-7 asks 2 `[S0, corrected: 36]`. (Revision 3 read the frame's 0.026 cube as Catalogued and Faint as 0.5 alpha; the frame is the Dim rest, so the 0.026 cube is Faint.) Retired: an unlit `structureDim` hollow cube outline with no fill, 0.056, 1 px α 0.9 `[designed: 36]`.
  - Instanced, with picking by instance.
- **L6.2 raised:** the thin stem from a raised tool down to the disc stays (the frame keeps the v1 stem). It is redrawn in `voxel.lit` at 0.4 alpha as a 1 px vector line `[designed: 36]`.
- **L6.6 attention, L6.7 active, L6.8 idle:** not redesigned in the frame (they kept v1 looks). Designed in the voxel language and distinct by form `[designed]`:
  - Attention: four `tier.amber` corner voxels (0.028) just beyond the cube's top corners, pulsing in size and light (1.2 s) `[designed: 36]`.
  - Active: a flat ring of eight `tile.hot` tiles (0.031) at 2.1 half-edges, orbiting the cube (2 s) `[designed: 36]`.
  - Idle: one dim `tile.base` tile (0.034) on the outward side at the cube's foot, breathing (6 s) `[designed: 36]`.
  - The owner approves them on the stage capture.
- **L5.2 needs:** a wire octahedron at the need position, half-size 0.035, vertical half-height 0.049, `need.wire`, W 1 α 0.9. Served needs (status 1) are brighter than unserved ones `[designed]`.
- **L5.5 free note:** not in the frame (the mock has none). A flat wire square tile with one folded corner, in `hud.text` α 0.8, tested with `#notes=demo` `[designed]`.

### D11. Relations and targeting

- **At rest no relation is drawn** (owner ruling). L7.1 draws only the serve arcs of the hovered or focused element. L7.3 is removed (D2).
- **L7.2 focus beams:** today's neighbourhood rules [G]. Lines in `tile.hot` (one hop) and `crystal.edge` (two hops), W 1.25 and W 1, with no purple. The purple v1 beams seen in the S0 focus frame are not the authority; they were not redrawn in S0.
- **L8.1 reticle, L8.2 focus halo:** today's timing [G]. Redrawn as voxel-corner brackets (four small cubes) in `hud.neon` and a pixel-stepped ring `[designed]`.

### D12. HUD (L2.4, L2.5, L8.3 to L8.8) [S0 for colours and chips]

- `S0_HUD_CSS` is the starting point:
  - The CSS variables `--hud-*` are mapped to the `hud.*` roles.
  - Chip and control rims at 45%, glass at 88%, bracket arm 0, corner clip 6 px.
  - A 2 px inset left edge on tier chips.
  - The galaxy word in mono, letter-spacing 0.12 em, no text shadow.
- **L8.8 header:** the purple header bar is restyled to `hud.glass` and `hud.edge`. Ruling R4 (the brief scoped the header out).
- **L8.4 legend:** its icons come from the new drawings (voxel, crystal, wire octahedron, liveness forms).
- **Legibility:** text ≥ 11 px; contrast ≥ 4.5:1 against the actual backdrop [G checks 15 and 16]. The HUD design loop and pass record apply [G].

### D13. Process

- **Every prompt** for design, implementation or review in this effort includes the direction frame images (`direction-s0/rest--panel@2x.png`, `focus-tool--panel@2x.png`), the asset's S0 drawing, references 01 to 04 and the governing line. A review that did not open them is void.
- **Every ticket ends with a composed capture set:** dark and light, high and low tier, rest, tool focus and gem hover. It sits beside the direction frame, rendered by the real factories with the direction fragment off. A coherence reviewer asks only "does this match the frame and read as one language?".
- **Approval:** agents never set `approved`. Each touched entry bumps once and is `in review` [G]. Release as Jarvis layout v2 in S5 (ticket 40); v1 stays byte-identical [G]. Never run `layout/build.mjs --release` without the owner.
- **Removing the scaffold:** the `#direction=s0` mode, `src/direction-s0/` and `src/look/direction-s0.ts` stay until S5 (ticket 40). They are the live reference for every port. S5 (ticket 40) removes them once every entry is ported and the composed real panel matches the frame.

### D14. Stages and tickets

| Ticket | Stage | Family | Entries | Blocked by |
|---|---|---|---|---|
| 32 | S1 | Kit, palette, inventory and seams | kit, palette, registry removals, anchors, probes, coherence check | — |
| 33 | S2 | Environment, platform and centre | L0.1, L0.4, L1.3, L3.2, L3.3, L3.4 | 32 |
| 34 | S2 | Structure and tier identity | L2.2, L3.1, L2.3, L1.4, L2.1, L5.4 | 32 |
| 35 | S3 | Holographic obsidian crystals and bands | L4.1, L5.3, L4.2 | 32 |
| 36 | S3 | Voxel tools, statuses and liveness | L5.1, L6.1–L6.8 | 32 |
| 37 | S3 | Needs and free notes | L5.2, L5.5 | 32 |
| 38 | S4 | Relations and targeting | L7.1, L7.2, L8.1, L8.2 | 36, 37 |
| 39 | S4 | HUD | L2.4, L2.5, L8.3–L8.8 | 32 |
| 40 | S5 | Post, balance, scaffold removal and v2 candidate | L9.1–L9.5, the composed panel, the layout v2 candidate | 33–39 |

Tickets 33 to 37 and 39 may run in parallel after 32. Shared factories batch together [G]: `createToolStar` drives L5.1 and L6.1 to L6.5; L4.1 drives L5.3; L2.1 and L2.3 drive L5.4; `createLiveness` drives L6.6 to L6.8.

### D15. Reuse ledger

| Reused | Where | Use |
|---|---|---|
| S0 drawings and colours | `src/direction-s0/drawings.ts`, `src/look/direction-s0.ts` | The reference implementation and starting values |
| The direction-frame capture script | the S0 capture (scratch) → `scripts/capture-direction.mjs` (S1) | Captures the composed set at 1440 × 900, DPR 2, with or without `#direction=s0` |
| `Direction` option in `composeScene` | `src/meta/compose.ts` | Test-only side-by-side; removed in S5 (ticket 40) |
| Look core: palette, levels, oklab, param (ranges), scene-theme rule, colour-literal test | `src/look/` | Extended with the D6 roles |
| Hook: fingerprint, look report, materials, totals | `src/meta/hook.ts` | The fingerprint becomes a per-entry change detector; anchors and rendered luminance are added |
| Fat-line renderer | L3.1 folder | Promoted to `look.lines` |
| Capture pipeline, approve-all build, `--candidate` layout build, `check-meta-21` runner | `scripts/`, `layout/build.mjs` | Unchanged; sections rewritten per ticket |
| Performance baseline (RADV GFX1201) | `captures/redesign-21/` | D16 |

### D16. Performance

- Frame time p50 ≤ 1.05 × 16.7 ms and p95 ≤ 2 × 16.7 ms on the owner's GPU [G check-meta-17], and p95 no worse than the baseline by more than 10%.
- **Draw calls:** ≤ the v1 baseline. Voxels are instanced, one call per voxel set. Each colour group of vector lines is one line object (two calls).
- **Transparent full-view layers:** the platform only. L0.1 does one ray–plane intersection and two `fwidth` lattice lines per fragment.
- DPR 1 and 2; 1440 × 900, 1024 × 768 and the 720 × 720 meta page. The automatic low-tier fallback is unchanged [G].

### D17. Owner rulings register

**All six accepted by the owner on 2026-12-06:** each recommendation below is the decision.

| ID | Decision | Decision taken |
|---|---|---|
| R1 | The dial's lit-share scale | Log scale `round(n × log(1+share×99)/log(100))`. It reads small shares without the frame's arbitrary × 6 |
| R2 | Tier stacks (L1.4) show the implemented count, which v1 did not draw | Keep; it is the frame's, and it duplicates no other mark |
| R3 | L3.4 galaxy centre redrawn as the voxel pyramid, though the brief scoped the centrepiece out | Keep the frame's pyramid |
| R4 | L8.8 header restyled, though the brief scoped the header out | Restyle colours only; structure unchanged |
| R5 | L7.3 ribbons removed | Remove (owner instruction) |
| R6 | Designed-not-shown states (retired, liveness, notes, reticle, halo, packet) | The agent designs them in the language; the owner judges them on the stage capture |

---

## Testing Decisions

### What a good test is here

- It tests observable facts through the existing seam: `window.metaPanel`, `window.assetPage`, and Node tests on the look, kit and registry [G]. Captures are for judging, not assertions [G].
- It asserts what this spec promises: the map unchanged, the semantics unchanged, the language present, the old registers absent, the hierarchy, the feature floor, performance.
- It never pins a [S0] or [P] number. It pins invariants and ranks, so retuning a look file keeps it green.
- It is deterministic: reduced-motion rest state, seeded noise, the reveal clock [G].

### Seams added in S1

- **`metaPanel.anchors()`:** every map position the panel draws from, compared with a baseline from layout v1 (AC-1).
- **`metaPanel.luminance(code)`:** p99 and mean linear luminance of one asset rendered alone at the rest camera.
- **`metaPanel.features(code)`:** the minimum on-screen line width and voxel edge in device px.
- **Look report:** carries each entry's kit parts and roles.

### Global acceptance criteria

- **AC-1 Map:** anchors equal the baseline; check-meta-08 radii [G].
- **AC-2 Inventory:** the registry has 43 entries; L0.2, L0.3, L1.2 and L7.3 are marked removed in the parent spec; no new identity.
- **AC-3 Semantics:** legend-match, liveness-gate, lit-cluster, served-need and neighbourhood tests pass [G]. The ribbon test is retired with L7.3. Status and liveness forms are distinct with colour removed (a greyscale capture comparison per state).
- **AC-4 Interaction:** check-meta 04 to 18 pass on the meta page and in the layout candidate at 1440 and 1024 [G]. Picking hits the same ids.
- **AC-5 Motion:** reduced-motion signatures equal the baseline for surviving motions [G].
- **AC-6 Plumbing:** no colour literal outside `src/look/` [G]; the D6 roles exist in both themes; no factory reads a retired structure key.
- **AC-7 Feature floor:** no line under 1 device px and no voxel under 2 device px at the rest camera, on both tiers and both viewports.
- **AC-8 Hierarchy:** rendered luminance at rest, composed, from highest to lowest:
  1. Implemented voxels and lit crystal edges.
  2. Lit dial blocks and tier stacks.
  3. Authority tiles.
  4. Halo particles, spoke tiles and unlit crystals.
  5. Catalogued voxels.
  6. The ground grid.

  The ground grid is ≤ 0.5 × the catalogued voxels.
- **AC-9 Frame match:** each ticket's composed capture of the real factories, beside the S0 frame at the same camera, gets the coherence reviewer's "matches". Any visible difference is listed and either fixed or ruled by the owner. An optional pixel-difference report is for information, not a gate.

### Language assertions (`check-21/00-coherence`, rewritten in S1)

- **Absent:** the Greek-key texture; zodiac or Roman glyph geometry; the torus arch; starfield, nebula and fog objects; Lambert or Standard materials; light objects; ribbons; any relation line at rest; any continuous line on the L3.2 halo.
- **Gem:** two passes; front α < 1; neither pass writes depth; 13-point hulls; lit taller than unlit; edges-only bloom.
- **Voxels:** tools, stacks, dial blocks, authority tiles, spoke tiles and the centre are instanced boxes with the shaded-face colours.
- **Themes:** scene colours are identical in both page themes [M].

### Where the tests go

- `scripts/check-21/` sections, one per ticket, run by `check-meta-21` [M]; `check-meta.mjs` stays untouched [G].
- Node tests for the kit (`src/assets/kit/*.test.ts`), the palette roles and the registry.
- The anchor baseline is written once in S1 from layout v1 and committed.

---

## Out of Scope

- New registry identities, new panels, new interaction behaviours.
- Any change to the map (D1).
- The rest of the Jarvis layout.
- WebGPU, React Three Fiber in the panel, a new build tool.
- Carrying the panel into the real Jarvis (ADR 0005).
- Modifying the original prototype or layout v1.

## Further Notes

- **The S0 drawings are not production code.** They have no picking, states, themes, tiers, disposal discipline beyond the basics, or tests. Port the form, not the shortcuts.
- **The registry test reads the parent spec's rows** [G]. Removals are made there by marking rows removed.
- Tickets 21 to 31 are superseded. Tickets 32 to 40 follow D14.
