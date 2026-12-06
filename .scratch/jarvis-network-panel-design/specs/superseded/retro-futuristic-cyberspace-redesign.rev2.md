# Spec: Network Panel visual redesign, retro-futuristic vector cyberspace (revision 2)

Status: needs-triage (the owner reviews this revision; stage S0 then needs the owner's yes before any asset work)
Parent effort: [Galaxy Centre and Network Panel](../spec.md). Its data model, layout maths, semantics and interaction model still hold. Its visual language does not.
Brief: [JARVIS — Network Panel Visual Redesign](../JARVIS%20—%20Network%20Panel%20Visual%20Redesign.md), as amended by the owner on 2026-12-06 (see "Changes to the brief").
Visual references: `screenshots/jarvis/UI/` (the two images there are references 01 and 02; S1 copies them to `references/` in this effort folder). Reference 05 is Jarvis layout v1.
Baseline: branch `jarvis-panel-11-20` at `8f93082`. Layout v1 is released and untouched. The Wave 2 work of revision 1 is merged and every asset it touched is `in review`, not approved.
Supersedes: revision 1 of this spec (in git history) and tickets 21 to 31.

Vocabulary follows `GLOSSARY.md` and the parent spec: a **galaxy** is a tier as drawn, a **constellation** a cluster as drawn, a **star** a tool as drawn. Asset codes (L0.1 … L9.5) are registry codes. Working terms of this spec:

- **map**: the data-driven layout. It covers every anchor position, ring radius, wedge angle, gem slot, star and need position, every pick target, the camera and its limits. The map is frozen.
- **drawing**: how an asset renders its part of the map: its meshes, materials, line work and glyph forms. Drawings are what this redesign changes.
- **language kit**: the shared parts of the new visual language. These are palette roles, line weights, material families and shared GLSL chunks, all held in the shared look.
- **direction frame**: one composed still of the whole panel in the new language at the rest camera, approved by the owner. It is the visual target for every later step.
- **rendered luminance**: the luminance of an asset's own pixels, measured by the hook from an isolated render at the rest camera. It is not a nominal value computed from uniforms.

The governing line, amended by the owner: **same network, same map, same semantics, same functionality, and a new visual language: a new brand, not a re-tuned v1.**

---

## Why revision 1 failed (read this first)

Revision 1 produced a polished v1. It did not produce a new language. Four causes, each with the decision in this revision that removes it:

| Cause | Evidence | Removed by |
|---|---|---|
| Every drawing was frozen. D1 froze the inventory and D2 froze geometry and silhouettes, so the meander, the zodiac bezel, the Roman numerals, the carved arch, the starfield, the nebula and the fog all survived by construction. Each was only recoloured. | Revision 1, D1, D2 and D14; the brief, §5.1 and §5.2 | D1 (only the map is frozen), D2 (inventory may shrink) |
| The gem kept a rose body. "Translucent" at α 0.62 over a rose face still reads as pink crystal. | L4.1 v3 captures; revision 1, D3 and D7 | D7 (dark body, hue on the edges only) |
| The references never reached the work. No spec section, brief or agent prompt named `screenshots/jarvis/UI/`. | grep of the spec, the brief and both workflow scripts | D16, S0 and the review protocol: every design and review step gets the references and the direction frame |
| Nominal numbers stood in for the look. Reviewers passed assets whose computed index sat inside its range while the screen showed something else (hollow stars, blob brackets, a contour that collapsed below 1 px). | Wave 2 reports: on-screen 0.307 against nominal 0.955 for L6.6; L2.2 strokes under 1 framebuffer px | D12 (rendered luminance), D10 (minimum feature size), D17 (a whole-panel judgement at the end of every stage) |

A fifth fact explains why the background wireframe of revision 1 was invisible: **the panel camera always looks down at the disc.** At rest, every on-screen view direction has a y between -0.38 and -0.87 (measured, Wave 2 environment report). A sky placed above the horizon is never seen. D8 builds the environment where the camera actually looks.

---

## Problem Statement

Layout v1, and revision 1's work on top of it, mix three visual registers:

1. **Synthwave crystals**: the tool stars and the cluster gems.
2. **An antique structure**: the Greek-key meander, ivory astrolabe rings, the gold zodiac bezel with Roman numerals, and the carved obsidian arch.
3. **A naturalistic galaxy**: the starfield, the magenta and teal nebula, and the violet fog.

The owner wants one coherent retro-futuristic vector aesthetic, in the grammar of early 3D cyberspace graphics drawn with today's precision. Specifically:

- **The environment competes with the information.** Fog, nebula and a lifted void make the disc a purple haze. Stars sit on a mid-luminance field instead of on black.
- **The structure is ornament, not instrument.** Engraved metal, a Greek key and zodiac signs say "antique observatory", not "computational space".
- **The cluster gems are opaque pink plastic.** Revision 1's L4.1 v3 is still a rose body with rose edges. Its 57 gems form the brightest ring in the image.
- **Lines have no weight system.** v1 draws everything at 1 px. Revision 1 added weights to the rings only.
- **Bloom is a haze.** It is soft and wide, and small geometry loses definition.
- **The HUD speaks a third language.** Revision 1 restyled it as instruments, but on a violet palette that belongs to neither the scene nor the references.
- **The light theme turns the panel to dusk.** Revision 1 already fixed this, and the fix is kept.

## Solution

Rebuild every drawing in one language, on the frozen map, through the existing asset pipeline: registry, factories, asset pages, meta prototype, approval, layout release.

**The language** (D3 to D11), extracted from references 01 and 02:

- **Black space defined by geometry.** The void is black. Depth comes from a wireframe ground plane far below the disc, drawn in perspective and fading with distance. There is no haze, no nebula and no starfield.
- **A neutral vector world, with saturated meaning.** All structure (rings, spokes, rim, dial, platform, environment) is drawn in one near-neutral cool hue, "ice", at a fixed set of line weights. All saturated colour belongs to the data: green tools, blue needs, rose gems, the status colours, gold or amber tier identity and the relation colours. Saturation means data, and that alone produces the hierarchy.
- **Hairlines, segments and graduations.** Rings are segmented vector rings. The rim is a graduated instrument band. Tier boundaries are spokes with ticks. Nothing is engraved, carved, textured or ornamental.
- **Flat-shaded solids with luminous edges.** Stars and gems are faceted solids with flat or near-flat faces and bright edges in their own hue. The gem is holographic obsidian: a black, hue-tinted, translucent volume with rose edges.
- **Translucent flat planes.** The disc is a dark translucent platform: the ground plane shows faintly through it, and the map's grid is drawn on it.
- **Restrained, local bloom.** Only semantic edges and cores bloom.
- **A diegetic HUD in the same ice language.** It uses one monospace face, chamfered frames, hairline rims and segment bars. Tier numerals are amber.

**The process** (D16, D17): one approved direction frame first, judged beside the references, then stage-gated work in which every stage ends with a whole-panel capture judged against that frame.

**Reuse** (D18): the look core, the hook probes, the capture pipeline, the fat-line renderer, the two-pass gem shader, the star's screen-size helper, the HUD's M07 CSS, the post values, the scene-theme rule and the measured facts of revision 1 all carry over. Revision 1's 36 in-review entries are the starting point for their reworks, not throwaway.

---

## Changes to the brief (owner instruction, 2026-12-06)

The owner's instruction of 2026-12-06 ("the entire prototype has to be reworked … a fundamentally different visual language … not a new version of the same design") overrides these parts of the brief:

| Brief | Was | Now |
|---|---|---|
| §5.1 No new assets | Nothing added, nothing removed | No new registry identity. An entry whose role belongs only to a retired register may be **removed** (D2). Each new drawing lives inside an existing entry. |
| §5.2 Geometry preservation | Geometry, silhouettes, iconography and proportions frozen | Only the **map** is frozen (D1). Drawings may change their geometry. The tool octahedron and the need ankh keep their silhouettes as learned icons (D9). |
| §3 Ref 04 | Gems keep "their assigned colours" | The gem keeps its rose identity **on its edges and interior tint**. Its body is near-black obsidian (D7). |
| §3 Refs 01–03 | Five images "provided" | Two are in the repository (`screenshots/jarvis/UI/`). Reference 04 (the obsidian crystal) is not, so D7 describes the material in words. If the owner adds the image, S0 uses it. |

Everything else in the brief stands: scope isolation (§5.4), semantic preservation (§5.3), the governing principles (§4), dark in both themes, and performance.

---

## User Stories

### Reading the network

1. As a partner, I want the network to be the brightest and most saturated thing in the panel, so that my eye goes to tools, needs and gems first.
2. As a partner, I want the space around the network to be black and drawn only by thin geometry, so that every coloured mark stands out.
3. As a partner, I want every saturated colour on screen to mean something, so that I never read decoration as data.
4. As a partner, I want implemented tools to stay the most prominent stars, catalogued and faint ones clearly below them, and retired ones distinct from catalogued, so that the status hierarchy still holds.
5. As a partner, I want attention brackets, the active ring and the idle mark to stay distinct by form as well as colour, so that liveness reads without colour.
6. As a partner, I want tools still to be octahedra and needs still to be ankhs with a hole in the loop, so that what I learned about the panel still holds.
7. As a partner, I want every mark to stay legible at the rest camera, with no line breaking into fragments and no star turning into a hollow outline, so that the precision look holds where I actually look.

### Structure

8. As a partner, I want the authority rings at the same radii, as segmented vector rings with three clearly different weights, so that I can judge authority at a glance.
9. As a partner, I want tier boundaries drawn as fine spokes with graduations, so that the galaxies read as sectors of an instrument.
10. As a partner, I want the rim to be a graduated instrument band, not a carved arch, and the hovered tier's arc still to light up, so that the edge is defined and still responds.
11. As a partner, I want each galaxy identified by an amber vector numeral and its name, not by zodiac signs or Roman numerals, so that tier identity is computational and still memorable.
12. As a partner, I want the disc to read as a dark translucent platform above a far wireframe ground, so that the panel has depth without haze.
13. As a partner, I want the far ground grid never brighter than the faintest data mark, and never to look like a second network, so that it gives depth without competing.

### Cluster gems

14. As a partner, I want each gem to be holographic obsidian: a black, translucent, hue-tinted volume with crisp rose facet edges, so that the rim reads as precious and technical, not as pink plastic.
15. As a partner, I want lit gems clearly brighter than unlit ones, so that the lit-cluster rule still reads.
16. As a partner, I want gem bloom thin and confined to edges, so that 57 gems never form a glowing ring.
17. As a partner, I want the legend's cluster icon to show the same gem, legibly, so that the legend matches the scene.

### Relations, focus, HUD

18. As a partner, I want relations drawn as thin luminous signal paths under today's rules, so that relations look precise.
19. As a partner, I want the reticle and the focus halo to be crisp vector targeting marks with today's timing, so that interaction feels instrumented and unchanged.
20. As a partner, I want the chips, hover card, legend and controls to look like part of the same instrument as the scene, in the same ice language, so that the panel is one interface.
21. As a partner, I want every HUD text at least 11 px and at least 4.5:1 against what is actually behind it, so that the style never costs legibility.
22. As a keyboard user, I want every control's tab order, focus ring, aria state and key handling unchanged, so that the redesign costs no accessibility.
23. As a partner, I want URL state, Dim/Hide, Legend, Reset, Escape and R to work as today, so that nothing I rely on breaks.

### Themes, comfort, performance

24. As a partner, I want the panel to be the same dark cyberspace in the light and the dark theme, and the rest of Jarvis unchanged, so that only the panel looks different.
25. As a partner with reduced motion, I want every asset to hold still as today, so that the redesign adds no motion.
26. As a partner on a weaker GPU, I want the low tier to look like the same language without bloom, so that the panel stays coherent.
27. As a partner, I want the frame budget held on the same hardware, and lines crisp at DPR 2, so that it feels as fast and as sharp.

### Owner and implementer

28. As the owner, I want to approve one picture of the whole panel before any asset is built, so that tokens are not spent on a direction I have not seen.
29. As the owner, I want every stage to end with a capture of the whole panel next to the direction frame and the references, so that I can stop drift early.
30. As the owner, I want every reworked asset to arrive in `in review` with before-and-after captures, so that I still approve one asset at a time.
31. As the owner, I want proof that the map did not move, so that I can trust that the information is the same.
32. As an implementing agent, I want this spec to fix the invariants and the language kit, and the approved designs to own the look, so that an approved design never contradicts a spec number.
33. As an implementing agent, I want to reuse revision 1's code and measurements instead of rediscovering them, so that the rework is cheap.

---

## Implementation Decisions

Values are marked **[G]** when grounded in today's code, **[M]** when measured in revision 1 (a fact, reuse it), and **[P]** when proposed. A range in brackets is the tuning range an agent may use without asking.

### D0. Design authority: what this spec fixes, and what the designs own

This rule keeps the asset designs from going stale against the spec:

- **This spec fixes:** the map and the semantics (D1), the inventory changes (D2), the language kit's roles and rules (D3 to D6), the hierarchy order (D12), the feature-size floor (D10), performance (D19), the process (D16, D17) and the tests.
- **The approved designs own the look:** first the direction frame, then each asset's approved version. Every [P] value in this spec is a starting default. When the owner approves a design that departs from one, the design wins. The agent then updates the default here in the same commit, with a line in the asset's look file naming the approval. No reviewer may report "outside the spec's range" against an approved design.
- **Precedence:** owner ruling > approved direction frame > approved asset version > this spec's [P] defaults > agent judgement.
- **Implementation decisions name roles, never literals.** A factory reads `look.role('structure.core')`, not a hex value, and `look.weight('W2')`, not a pixel width. A later design change is then a change to one look file, not to a factory. This extends the existing rule that colour literals live only in `src/look/` (enforced by test [G]) to line weights and material parameters.

### D1. The map is frozen

All of these are unchanged, and asserted through the hook's anchor list (Testing):

- The layout maths and everything they produce: `RADII` (160, 280, 360), `CENTRE_RADIUS` 70, the wedge angles, the gem slots on their radius band, star and need positions, `LIFT` 0.26, `NEED_Y` and `STAR_Y`, the y-spread, the orbit radii 492 and 540, the label anchors (r 482, r 545) [G].
- The data-driven sizes that encode meaning: star size by authority and the status scales (catalogued 0.5625, faint 0.45) [G].
- The camera: rest pose, polar limits 0.18 to 1.2, fov 30, flights, drift, the reveal, picking (12 px nearest, faint penalty 1.8, raycast fallback, nothing inside the centre) [G].
- The semantics: the forms table's order and every pairwise distinction, the liveness gate, the lit-cluster rule, the served-need rule, the one-hop and two-hop neighbourhoods, the ribbon counts [G].
- Interaction and DOM behaviour: focus, hover, isolate, Dim/Hide, legend, reset, Escape and R, URL state, `JarvisGalaxy.create`, every DOM element's role, aria, tab order and key handling [G].
- Motion contracts: every period, phase, duration and trigger of a surviving motion; nothing moves under reduced motion [G]. A removed entry takes its motion with it. A reworked drawing may re-use its entry's existing clock for its new parts. No new clock.

What may change: any mesh, material, shader, line, glyph form, texture use, draw count and render order of a drawing. Each change stays inside its entry, keeps the entry's pick targets where they are, and fits D19.

### D2. Inventory: rework in place, remove only what has no role in the new language

The registry keeps its codes, ids and factories. **No new identity is added.** An id is a stable handle, not a description, so `l2-meander-border` keeps its id while it draws spokes. Its display `name` may change, recorded in the registry. Removal uses the existing mechanism: the parent spec's row is marked removed, as for L1.1 [G], and `registry.test.ts` pins the new list.

**Removed** (their roles exist only in the naturalistic register), with owner ruling **R2**:

| Entry | Why | Replaced by |
|---|---|---|
| L0.2 far-starfield | A naturalistic star photo; its twinkle is decoration | Depth comes from the D8 ground grid in L0.1 |
| L0.3 nebula-veils | Naturalistic haze; also a full-view transparent layer | Nothing: black space |
| L1.2 galaxy-fog | Naturalistic haze; the "purple haze" of the problem statement | The L1.3 platform gives the disc its body |

That leaves **44 entries**. It frees 8 draw calls (3 + 3 + 2 [M]) and 5 full-view transparent layers on the high tier. The lights inside L1.3 are removed with Lambert shading (D6). The entry stays, as the platform.

Every other entry is reworked or kept as D14 lists. Revision 1's work on an entry is the starting point of its rework (D18).

### D3. Colour: neutral structure, saturated meaning

- **Semantic colours are kept** [G]: the tool greens (`toolGreen*`), the need blues, the note tones, `statusAttention`, `statusActive`, `statusIdle`, `statusRetired*`, the relation colours (`serveArc`, `beamOne`, `beamNear`, `ribbon`), `reticle` and `focusHaloAccent`. Tier identity keeps its gold family, used only on tier identity marks (`tierGoldEdge`, `tierGoldHot`, `sigilNeon`, `hudNumeral`). The rose gem family keeps its hue (D7).
- **All structure and environment use one near-neutral cool family, "ice"** (OKLCH chroma ≤ 0.035, hue about 230° to 250°) (**R1**). This retires the violet and lavender of revision 1 (`cyber*` keys stay in the palette, unused, per the never-rename rule [G]). The reasons:
  - The semantic colours already take green, blue, cyan, teal, rose, red, gold and violet (`serveArc #8F6BFF` and `ribbon #7A5CFF` are relations). Any saturated structure hue collides with one of them, as revision 1's violet did with the relations [M].
  - A neutral world with saturated marks gives the luminance hierarchy for free, and is the grammar of reference 01 (pale, desaturated planes and wires behind neon marks).
- **Rule:** on screen, every pixel with OKLCH chroma above 0.08 belongs to a semantic mark, a relation, a focus mark, tier identity or the gem. The coherence check measures this (Testing).
- ADR 0005's ΔE rules still bind kind and status colours [G]. The new ice keys are added to the direction test.

### D4. Palette group `vec*` [P]

The values are the same in both themes (D11). Starting defaults; S0 tunes them on the direction frame.

| Key | Value | Role |
|---|---|---|
| `cyberVoid` (kept, reused) | `#030307` [G] | The void |
| `vecGround` | `#1B2633` | D8 ground grid line, far |
| `vecGroundNear` | `#2C3B4B` | D8 ground grid line, near the disc |
| `vecPlatform` | `#06090D` | L1.3 platform face (translucent) |
| `vecIceDim` | `#55687A` | Structure: secondary lines, ticks, groove |
| `vecIce` | `#A9BACB` | Structure: core lines (rings, rim, spokes) |
| `vecIceHot` | `#DCE6EF` | Structure: lit or hover state of a structure line (never at rest) |
| `vecText` | `#D6E0EA` | HUD primary text |
| `vecTextMute` | `#8494A4` | HUD secondary text |
| `vecGlass` | `#04070B` | HUD glass |
| `gemObsidian` | `#0D0710` (rose hue, OKLab L ≈ 0.11) | V4 gem interior, lit |
| `gemObsidianUnlit` | `#08060A` | V4 gem interior, unlit |
| `gemEdgeTrue` (kept) | `#FF47B6` [M] | V4 lit gem edge |
| `gemEdgeTrueUnlit` (kept) | revision 1 value [M] | V4 unlit gem edge |

### D5. Line weights

Every line in the panel takes one of four weights, named in the look (`look.weight`). Width is in CSS px times DPR, drawn with fragment-coverage antialiasing (`fwidth`).

| Weight | Width [P] | Range | Used for |
|---|---|---|---|
| W1 hairline | 1.0 | 0.75–1.25 | Ground grid, ticks, secondary structure, ribbons at rest |
| W2 line | 1.5 | 1.25–1.75 | Spokes, rim contours, r 360, relations, reticle |
| W3 strong | 2.0 | 1.75–2.5 | r 280, the focus halo, a lit structure line |
| W4 primary | 2.5 | 2.0–3.0 | r 160, a focused relation |

- Weight carries hierarchy before brightness does. A saturated colour above emission 1.0 clips per channel and shifts hue [M]. Brightness above the clip point is spent on bloom only.
- **Floor:** no drawn line is narrower than 1 device px at DPR 1 at the rest camera. Below that, a line either stops being drawn (LOD) or turns into a solid fill. See D10.
- **Reuse:** revision 1's fat-line renderer, a custom ShaderMaterial on `LineSegments2` with per-segment width and alpha in an instanced attribute and fragment-coverage AA, works in the single-file Rolldown build and fits five line rows into two draws [M]. It becomes the shared line renderer for every structure line (L1.4, L2.2, L2.3, L3.1 to L3.3, L4.2) and moves into the look core as `look.lines`. `alphaToCoverage` is not required.

### D6. Material families (the language kit)

Each family is a named parameter set plus shared GLSL in `src/look/` [G pattern]. Common rules: `toneMapped: false` and `NoToneMapping` [G]; bloom by layer-11 membership and `userData.bloomSource(on)` [G]; emission levels faint 0.35, glow 1.25, neon 3.0 [G]; **no lit materials** (`MeshLambertMaterial` and `MeshStandardMaterial` leave the panel: the coherence check asserts none remain); no transmission.

| Family | Entries | Character |
|---|---|---|
| **V1 Void and ground** | L0.1 | Black; the procedural ground grid (D8) |
| **V2 Platform** | L1.3, L2.1 | Dark translucent flat plane. Face `vecPlatform` α 0.72 [P, 0.55–0.85], no gradient, no sheen; lines drawn on it are V3 |
| **V3 Ice vector** | L1.4, L2.2, the L2.3 dial, L3.1–L3.3, L4.2 | Shared line renderer, `vecIce*`, W1 to W4; segments and graduations; never blooms |
| **V4 Holographic obsidian** | L4.1, L5.3 | Two-pass translucent crystal, black interior, rose edges (D7) |
| **V5 Flat-shaded semantic solid** | L5.1, L6.1–L6.5 | Flat faceted faces in the kind's colour at low alpha, bright edges, a screen-size LOD (D9) |
| **V6 Semantic vector glyph** | L5.2, L5.5, the L2.3 and L5.4 numerals, L6.6–L6.8 | Monoline glyph in its semantic colour, W2 or W3, an optional low-alpha fill only where meaning needs it (served need) |
| **V7 Signal** | L0.4, L7.1–L7.3 | Thin luminous paths, additive [G], weight by relation rank |
| **V8 Targeting** | L8.1, L8.2 | Screen-space brackets and segmented ring [G], off bloom [G] |
| **V9 Instrument HUD** | L2.4, L2.5, L8.3–L8.7 | DOM, CSS from palette roles (D11) |

### D7. Holographic obsidian gem (L4.1, and through it L5.3)

Revision 1's two-pass shader is kept as the mechanism (back pass of the same InstancedMesh geometry, front pass, barycentric facet edges with `fwidth`, edges-only bloom through `bloomSource`, interior glint) [M]. What changes is the material balance, which is what made the gem read as pink:

- **Body.** Interior `gemObsidian`. The face colour is `mix(gemObsidian, gemRose, 0.12 [P, 0.05–0.2] × fresnel)`. **Hard rule:** the front face's rendered OKLab L stays at or below 0.22 everywhere except within 1.5 px of an edge or inside the glint. The body reads as black glass with a rose tint, never as a rose surface.
- **Translucency.** Front α 0.55 [P, 0.45–0.7], back α 0.4 [P, 0.25–0.5]. The back pass draws the far facets' edges at 35% [P, 25–50%] of the front edge strength, darker and tinted. This "inside" is what makes the gem read as a volume. Behind the gem is the platform (black), so the translucency shows through the far edges, not through a colour.
- **Edges.** `gemEdgeTrue` (lit) and `gemEdgeTrueUnlit` (unlit). Width W1 at the rest camera, W2 on hover and focus [P]. Hue within ±6° of `gemRose`; no white (chroma < 0.04 forbidden) [G rule].
- **Light.** A lit gem's edges carry its brightness. Unlit gems: edges at ≤ 0.4 of the lit edge's rendered luminance [P], no bloom. The lit:unlit rendered edge ratio is ≥ 2.5 [G rule].
- **Glint.** Kept on its 9 s clock [G], amplitude ≤ 0.6 [P], colour `gemFire`, confined to the interior.
- **Small gems.** At the rest camera a gem is a few dozen px. Inner edges fade below 2 px of facet size (revision 1's `innerEdgeFade` [M]); the silhouette edge and the girdle stay.
- **Overlap.** At polar 1.2, 5 gem pairs overlap by up to 1.3 px by hull at 1440 (1.4 px at 1024) [M]. That is accepted (**R5**): the front pass writes depth, so the nearer gem wins cleanly.
- **Legend icon (L5.3).** Rendered at device pixel ratio 2 [P] by the shared offscreen renderer [G], with both passes, so that it is legible at 24 CSS px.

### D8. Environment: the ground grid (in L0.1)

**Host:** the L0.1 void sphere's fragment shader [G host]. It costs no extra draw call, works on the low tier, and sits behind everything at renderOrder -1000 with no depth test [G].

**What it draws:** a far ground plane, computed per fragment by intersecting the view ray with the plane y = -H, where H = 9 [P, 6–14] in disc radii. Every on-screen direction at rest points down (y between -0.38 and -0.87 [M]), so the plane is always in view behind and around the disc. Drawn as:

- A **square lattice** of W1 lines, cell size 1 [P, 0.6–1.6] disc radii. It is square, not polar, so it can never be read as a second copy of the map's polar grid.
- **Distance fade:** α falls with the hit distance, `1 − smoothstep(near, far, t)`. Near and far are chosen so that about 6 to 10 cells are visible across the panel [P]. Lines that would be under 1 device px apart fade out first. That is the D10 floor, and it prevents moiré.
- Colour `vecGroundNear` near and `vecGround` far.
- **Parallax:** the ray is built from the camera's world direction, so the grid turns with the camera like a world-fixed floor. It has no translation parallax (the sphere follows the camera), which is acceptable at this distance.
- **Under the disc:** the L1.3 platform covers it with α 0.72, so the grid shows through the disc only faintly. That is the "translucent plane over a wireframe floor" of reference 01.
- **Motion:** none. It holds still under reduced motion. It fades in with the void's reveal (`uReveal`) [G].
- **Luminance:** the brightest ground-grid pixel has rendered luminance ≤ 0.5 × that of a faint star [P, 0.3–0.6] (D12, rank 7).
- **Reuse:** revision 1's L0.1 shader structure (uniform names `uReveal` and `uDetail` [G], the `fwidth` line, the static one-step grain against banding [M]). The curve families of revision 1 are removed.

### D9. Semantic forms

- **Tool star (L5.1, L6.1 to L6.5).** It keeps the octahedron silhouette and stretch 1.3 [G] (**R4**). Drawing: V5. Flat faces in the tool green at α 0.3 [P, 0.2–0.45] (implemented), crisp edges, the glow core kept [G].
  - **Screen-size LOD**, reusing revision 1's per-star screen-size varying [M]: under 6 device px [P, 4–8] across, a star draws a solid bright point with a soft core and no edges. From 6 to 12 px, edges blend in. Above 12 px, the full faceted form.
  - This removes the hollow, broken outlines on the low tier and the sub-pixel fragments revision 1's review found [M]. Every status keeps its distinctions (scale, α, saturation, split, strike, lift and pillar) in both LOD bands, and the forms test asserts them per band.
- **Need (L5.2).** It keeps the ankh silhouette with its hole [G] (**R4**). Drawing: V6. A monoline outline at W2, the hollow loop kept open, the served fill as today [G]. At the rest camera, the loop's hole must stay at least 2 device px across. The silhouette test [G] runs at the rest camera, not only on the asset page.
- **Free note (L5.5).** It keeps the scroll silhouette (**R4**). Drawing: a V6 monoline outline in the note colours. The papyrus texture and sheen are removed.
- **Liveness (L6.6 to L6.8).** Forms kept [G], all drawn as V6 vector:
  - Attention: four L brackets at W3. The L form must survive at the rest camera: arm length at least 3 × width on screen. This fixes revision 1's blob brackets [M].
  - Active: a tilted ring at W2 with its running head [G].
  - Idle: the soft disc becomes a static **dashed W1 circle** with a faint inner fill (α ≤ 0.08), breathing on its existing 6 s clock [G]. Active and idle stay distinct by form (solid tilted precessing ring against a flat dashed circle) and by hue.
- **Remove the on-screen clamp's flattening.** Emission-carried states, such as the attention pulse and served against hollow, must survive on screen. Where a saturated colour would clip, the state is carried by weight or α instead (D5). The test asserts it in rendered luminance.

### D10. Minimum feature size

Measured by the hook at the rest camera, at 1440 × 900 and 1024 × 768, DPR 1, on both tiers:

- Every drawn line is at least 1 device px wide, or is not drawn (LOD).
- Every meaning-carrying gap or detail is at least 2 device px: the ankh's hole, the bracket's corner, the strike, the split facet, the gem's silhouette, a numeral's counter.
- Any detail below the floor at the rest camera must be absent there, or turned into a fill. Detail may appear on approach (close views and flights).

Revision 1's evidence: the meander's key strokes were under 1 framebuffer px at DPR 1 [M], stars broke into fragments [M], and the brackets became blobs [M]. Ornament detail is invisible at the panel's scale anyway. The language therefore uses forms that survive it: segments, ticks, monolines.

### D11. Themes and HUD

- **Scene theme:** the 3D scene uses dark values in both page themes through the single look rule `look.sceneTheme = 'dark'` [M, revision 1, O5 recommended]. Kept.
- **In-panel DOM** (L2.4, L2.5, L8.3 to L8.7) uses the dark roles in both themes. L8.8 follows the page [G].
- **HUD language (V9):**
  - JetBrains Mono for all HUD text [M, revision 1]. Unbounded for the galaxy word [M, O6] is kept only if S0 shows it fits the ice language; otherwise mono at a display size.
  - Frames: 1 px `vecIce` rim at 45%, 45° chamfered corners of 6 px [P, 0–8] on chips, controls, card and legend, `vecGlass` at 88% [M], backdrop blur 6 px on the card only [G].
  - Segment-bar accents replace the corner brackets: a 2 px bar on a frame's leading edge, `vecIce` at rest and `vecIceHot` when hot.
  - No border radius. No perspective or skew on text-bearing elements, so hit-testing stays exact.
- **Tier numeral:** amber `hudNumeral` mono numeral, matching the scene's tier numeral (D14 L2.3).
- **Swatches:** the scene's colours [M, revision 1 closed this].
- **Legibility:** every HUD text is at least 11 px and at least 4.5:1 against its glass. Texts without glass (the galaxy word, the hint and the caption value) get a glass plate or a knock-out, because they measured 1.92 to 3.12 over a bright star core [M].
- **Unchanged** [G]: every element, its content, roles, aria, focus order, key handling, anchors and timing (`--hud-t` 180 ms, the 3 px lift). The known overlaps (the hint and the galaxy word over T3, the open legend over T7 and the notes chip, the 1024 control wrap) are out of scope, unless S0's direction frame resolves them without moving an anchor.

### D12. Luminance hierarchy, measured

The rank ladder of revision 1 is kept. The measure changes from a nominal index to **rendered luminance**: the hook renders each asset alone, at the rest camera and DPR 1, into a render target with the composer's bloom on and off, and reports the 99th percentile of its own pixels' linear luminance. The reference is an implemented star = 1.00. This replaces `emission × α × luminance`, which disagreed with the screen [M].

| Rank | Mark | Target [P] | Range |
|---|---|---|---|
| 1 | Focused mark and the L8.2 halo | 1.2 | ≥ 1.1 |
| 2 | Implemented and raised stars; active ring; attention brackets | 1.0 | 0.9–1.2 |
| 3 | Lit gem edges; ignited tier numeral; served need | 0.7 | 0.55–0.9 |
| 4 | Structure core lines (r 160 the brightest, then rim, r 280, r 360, spokes) | 0.3 | 0.2–0.4 |
| 5 | Unserved need, note, catalogued star, retired star, idle mark | 0.25 | 0.12–0.45 |
| 5 | Faint star | 0.12 | 0.08–0.16 |
| 6 | Structure secondary lines (ticks, groove, dial graduations, platform grid) | 0.1 | 0.05–0.15 |
| 7 | Ground grid | ≤ 0.5 × faint star | — |

- Every rank's maximum is below the next rank's minimum on the composed panel at rest, except within rank 5, where the forms table orders the statuses [G].
- Revision 1's measured values are the starting points: implemented 1.00, catalogued 0.25, faint 0.12, retired 0.218, lit gem edge 0.58, r 160 0.306, served need 0.714, tier glyph ignited 0.745 [M nominal]. They must be re-measured as rendered luminance before they are trusted.

### D13. Post-processing (L9.1, L9.2)

- Bloom: revision 1's values [M]: intensity 0.9 [0.6–1.2], threshold 0.62, smoothing 0.08, mipmap radius 0.45, source scale 0.5.
- Members: semantic edges and cores, lit gem edges (partial), ignited tier numerals (partial), relations. **Never:** L0.1, L1.3, L1.4, L2.1, L2.2, the L2.3 dial, L3.x, L4.2, L8.x. check-meta-17's mask [M] is extended to the new list.
- **Bloom pass signal:** factories detect the bloom source pass from an explicit flag, `renderer.userData.bloomPass = true` during that render, set by L9.1. They no longer infer it from `camera.layers.mask` [M finding].
- Grade: scanlines 0.0 [P, 0–0.02]: the references have none, and the language is clean. Chromatic fringe 0 [P, 0–0.0004]. Vignette 0.14 [M]. Tone mapping off [G]. MSAA 4 [G].
- No new pass. The low tier has no bloom and no grade [G], and must still read: semantic marks carry their weight through line width and LOD fills, not through bloom.

### D14. Asset matrix

Class: **REWORK** means a new drawing in the language. **TUNE** means the existing drawing is adapted to the kit. **KEEP** means unchanged. **REMOVED** follows D2. Every row inherits D1 (map), D10 (feature floor), D12 (rank) and the Testing criteria. "From revision 1" names what is reused.

#### L0 Environment

| Entry | Class | New drawing | From revision 1 |
|---|---|---|---|
| L0.1 void-backdrop | REWORK | Black void plus the D8 ground grid; no glow gradient | Shader skeleton, `uReveal`/`uDetail`, grain |
| L0.2 far-starfield | REMOVED | — | — |
| L0.3 nebula-veils | REMOVED | — | — |
| L0.4 shooting-star | REWORK | A signal packet: a short W2 dash in `vecIceHot`, travelling along one ground-grid line. Timing 20–40 s / 1.1 s and nothing under reduced motion [G] | Timing code |

#### L1 Atmosphere

| Entry | Class | New drawing | From revision 1 |
|---|---|---|---|
| L1.2 galaxy-fog | REMOVED | — | — |
| L1.3 ambient-glow | REWORK | The **platform**: the existing floor ring geometry (r 0.70 → 5.1, y -0.24) [G] as a V2 translucent face. A faint W1 `vecIceDim` polar grid sits on it, at the guide radii and wedge angles only, α ≤ 0.1. Lights removed. Display name "platform" | The derived-contour shader (radii and angles from layout uniforms) |
| L1.4 rim-glow | REWORK | The **rim band**: the carved torus is replaced by a flat annular band at the arch's radius. Two W2 `vecIce` contours, W1 graduations every 2°, majors every 10°. The hovered tier's arc lights in amber `tierGoldEdge` at W3 [G semantics]. No body, sheen or glint | The 60 s glint clock may modulate graduation α only |

#### L2 Ground

| Entry | Class | New drawing | From revision 1 |
|---|---|---|---|
| L2.1 tier-plate | TUNE | Invisible at rest [G], still a pick target [G]. Hover and focus show the wedge outline in amber at W2 (hover) and W3 (focus), plus the V2 platform face at α + 0.1 (focus only). No wash and no scan (O3 settled) | Outline logic; render order 0 [M] |
| L2.2 meander-border | REWORK | **Wedge spokes**: each wedge boundary becomes a radial W2 `vecIce` spoke with W1 ticks every 20 units. The lit wedge's spokes go `vecIceHot`. Greek-key texture removed. Display name "wedge spokes" | Per-wedge state logic, dim ×0.65 [G] |
| L2.3 sigil-ring | REWORK | **Tier dial**: the bezel becomes a dial ring of W1 graduations (2°/10° [G spacing]) between two W2 contours. Zodiac signs and Roman numerals are removed (**R3**). Each tier is marked by an amber V6 numeral `0`–`7`, igniting on hover and focus [G timing 0.25 s] | Ignite logic, bloom hook, glyph placement anchors |
| L2.4 tier-label | TUNE | V9 chip: mono amber numeral plus the tier name | Revision 1's M07 CSS |
| L2.5 notes-wedge-label | TUNE | V9 chip in the note colours; papyrus texture removed | Revision 1's M07 CSS |

#### L3 Rings

| Entry | Class | New drawing | From revision 1 |
|---|---|---|---|
| L3.1 authority-rings | REWORK | **Segmented rings** at 160/280/360 [G]: dashes of 6° with 1° gaps [P], at W4, W3 and W2, in `vecIce`. The groove becomes a W1 `vecIceDim` inner ring on r 160. ×0.3 under focus [G] | Fat-line renderer, per-segment width/α |
| L3.2 orbit-halos | REWORK | Two **scan rings** at 492/540 [G]: the dots become short W1 dashes with the same counts and creep rates [G]. No sparkle | Counts, rates |
| L3.3 centre-boundary | TUNE | A W1 `vecIceDim` ring at r 70 [G] with four chamfer marks; below r 160 in rank | Fat-line path |
| L3.4 galaxy-centre | KEEP | Empty mount [G] | — |

#### L4 Constellations

| Entry | Class | New drawing | From revision 1 |
|---|---|---|---|
| L4.1 cluster-cartouche | REWORK | D7 obsidian | Two-pass shader, bloom hook, inner-edge fade |
| L4.2 constellation-arc | REWORK | **Bracket arcs**: each cluster's band becomes two W1 `vecIce` arcs with chamfered end ticks; fill α ≤ 0.03; the focused band at W2 `vecIceHot` | Band geometry radii [G] |

#### L5 Kinds and L6 Statuses

| Entry | Class | New drawing | From revision 1 |
|---|---|---|---|
| L5.1 tool-star (+ L6.1–L6.5) | REWORK | D9 V5 with screen-size LOD | Screen-size helper, keep-hue curve, forms table |
| L5.2 need-glyph | REWORK | D9 monoline ankh | Silhouette test, served logic |
| L5.3 cluster-icon | REWORK (inherited) | D7, legend at DPR 2 | Icon renderer |
| L5.4 tier-icon | REWORK (inherited) | L2.1 outline plus the L2.3 amber numeral; the legend icon at DPR 2 | O7's 0.6 glyph size is superseded by the numeral |
| L5.5 free-note | REWORK | D9 monoline scroll | Bob 0.03 / 3.2 s [G] |
| L6.6 in-attention | REWORK | D9 W3 brackets | Pulse 1.2 s [G] |
| L6.7 active | TUNE | D9 W2 tilted ring with running head | Precession 2 s [G] |
| L6.8 idle | REWORK | D9 dashed circle | Breath 6 s [G] |

#### L7 Relations, L8 Targeting and HUD, L9 Effects and motion

| Entry | Class | New drawing | From revision 1 |
|---|---|---|---|
| L7.1 serve-arcs | TUNE | V7 at W2, additive [G], paths and rules [G] | Width and softness tuning |
| L7.2 focus-beams | TUNE | V7: one-hop W3, two-hop W2; colours [G]. The beams' bloom is reduced where they converge on the focus, so the focused need stays legible [M finding] | Width tuning |
| L7.3 constellation-ribbons | TUNE | V7 at W1, rest α 0.06 [M] | — |
| L8.1 hover-reticle | TUNE | V8 brackets at W2 [G timing] | — |
| L8.2 focus-halo | TUNE | V8 segmented ring at W3 in `vecIceHot` with cyan key ticks [G] | — |
| L8.3 hover-card, L8.4 legend, L8.5 controls, L8.6 galaxy-word, L8.7 hint | TUNE | V9 (D11) | Revision 1's M07 CSS, contrast measurements, design-loop pass record |
| L8.8 panel-header | KEEP | Page chrome [G] | — |
| L9.1 selective-bloom | TUNE | D13 plus the explicit pass flag | Revision 1's values |
| L9.2 scanline-grade | TUNE | D13 | — |
| L9.3 reveal, L9.4 flight, L9.5 drift | KEEP | [G] | — |

Totals over 44 entries: REWORK 22, TUNE 17, KEEP 5 (L3.4, L8.8, L9.3, L9.4, L9.5). REMOVED 3 (L0.2, L0.3, L1.2).

### D15. Versioning and approval

- An entry already `in review` from revision 1 keeps its in-review version while it is reworked, because nothing in that line was approved. An entry not yet touched bumps once. Only the owner sets `approved` [G].
- The meta prototype draws stand-ins for what is not approved [G]. Agents and reviewers judge real looks in the test-only approve-all build, and the owner in the `--candidate` layout build [M].
- `carries` batching [G]: L5.1 with L6.1–L6.5, L2.1 and L2.3 with L5.4, L4.1 with L5.3.
- Release as **Jarvis layout v2** [G]. v1 stays byte-identical [G].

### D16. Design loop and references

- **Every** design, critique and review prompt of this effort includes the two reference images, the approved direction frame (from S0 on) and the governing line. A review that has not opened them is void.
- S0's direction frame is produced in the prototype, as a rendered still from a throwaway composition built on the language kit, not as a Figma drawing: the scene is 3D [G, D16 of revision 1]. The existing direction-sheet page (`dist/direction-sheet.html`, ticket 03) is reused as the language-kit sheet: palette, weights, families, the gem, the star in both LOD bands, a HUD chip.
- The HUD goes through the design loop with a pass record [G]. Impeccable owns critique and audit [G].
- Each stage's end capture is judged by a **coherence lens**: one reviewer asks only "does this read as one language, the language of the direction frame and the references?". It checks the forbidden list (Testing) and the chroma rule (D3), and gets the whole-panel captures, not asset pages.

### D17. Sequence, with gates

Each stage ends with: its entries `in review`; their asset pages and checks passing; a **composed-panel capture set** (dark and light, high and low, rest, tool focus, gem hover) beside the direction frame and the references; the coherence lens's verdict. The owner sees that set before the next stage starts. A stage is one workflow at most, with a build, a visual critic, a technical auditor and one fix round per piece.

| Stage | Work | Gate |
|---|---|---|
| **S0 Direction** | The language kit sheet plus one direction frame: the whole panel at the rest camera, dark, high tier, 1440 × 900, with one tool focused as a second frame. Built fast on the look core and approve-all, with throwaway drawings where needed. No asset version is bumped. | **The owner's yes.** Nothing else starts before it. |
| S1 Kit | `vec*` palette, `look.weight`, `look.lines` (the fat-line renderer promoted), V1–V9 parameter sets, rendered-luminance and feature-size probes, the anchor list, the coherence check, the bloom pass flag, D2's removals in registry and spec, references copied to `references/` | Suite green; anchors equal the baseline |
| S2 Ground | L0.1, L1.3, L1.4, L2.2, L3.1, L3.2, L3.3, L0.4 | Composed set; owner |
| S3 Tier identity | L2.1, L2.3, L5.4, L2.4, L2.5 | Composed set; owner |
| S4 Gems and bands | L4.1, L5.3, L4.2 | Composed set; owner |
| S5 Semantic glyphs | L5.1 + L6.1–L6.5, L5.2, L5.5, L6.6–L6.8 | Composed set; owner |
| S6 Relations and targeting | L7.1–L7.3, L8.1, L8.2 | Composed set; owner |
| S7 HUD | L8.3–L8.7 through the design loop | Composed set; owner |
| S8 Balance and release | L9.1, L9.2, the D12 ladder on the composed panel, the layout v2 candidate at 1440 and 1024, performance (D19) | Owner approves entries; release v2 |

S2 to S4 may run in parallel once S1 lands. S5 needs S1. S6 needs S5. S7 needs S1. S8 needs everything.

### D18. Reuse ledger

Reuse these. Do not rebuild or re-measure them:

| Reused | Where | Use in revision 2 |
|---|---|---|
| Look core: `palette.ts`, `levels.ts`, `oklab.ts`, `param.ts` (`g()` / `p()` with ranges), scene-theme rule, colour-literal test | `src/look/` | Extended with `vec*`, `weight`, `lines`, V1–V9 |
| Hook probes: geometry fingerprint, look report, materials, totals, measure | `src/meta/hook.ts`, `src/fingerprint.ts` | The fingerprint becomes a change detector per entry; the anchor list and rendered luminance are added |
| Capture pipeline: `capture-redesign-21.mjs --side before/after`, `--candidate` layout build, approve-all build | `scripts/`, `layout/build.mjs` | Unchanged; the before side stays v1 |
| `check-meta-21` runner and its sections | `scripts/check-21/` | Sections are rewritten per stage; the runner stays |
| Fat-line renderer | L3.1 factory | Promoted to `look.lines` (D5) |
| Two-pass gem shader | L4.1 factory | D7 changes its balance only |
| Star screen-size varying, keep-hue curve | L5.1, `l6-liveness/keep-hue.ts` | D9 LOD; keep-hue promoted into `glsl.ts` |
| HUD CSS (mono, glass, chamfers, contrast checks), pass record | `src/meta/meta.css`, `design-loop/` | Recoloured to ice, segment bars added |
| Post values, bloom mask test | L9.1, L9.2, `check-meta-17` | D13 |
| Baseline file, provisional perf baseline (RADV GFX1201) | `captures/redesign-21/` | D19 compares against them |
| Measured facts marked [M] in this spec | Revision 1 workflow reports (`wf_3d3fa487-514`, `wf_ef9b4185-95f`) | Starting values and known limits |

### D19. Performance

- Frame time: p50 ≤ 1.05 × 16.7 ms, p95 ≤ 2 × 16.7 ms [G], and p95 no worse than the baseline by more than 10% [P], on the owner's GPU (check-meta-17, section 6 [G]). Headless SwiftShader is not valid for performance [G].
- Draw calls: the composed panel at rest is ≤ the v1 baseline. The 8 calls freed by D2 pay for the new line work and the gem back pass.
- Full-view transparent layers: at most 1 (the platform), down from 5 on the high tier [M].
- `renderer.info.memory.textures` ≤ baseline (the meander texture leaves).
- L0.1's fragment cost: one ray-plane intersection and two `fwidth` lattice lines per fragment; no loops over data.
- DPR 1 and 2; 1440 × 900, 1024 × 768 and the meta page at 720 × 720. The auto tier fallback is unchanged [G].

### D20. Owner rulings register

The agent implements the recommendation unless the owner rules otherwise.

| ID | Decision | Recommendation |
|---|---|---|
| R1 | Structure and environment colour | Neutral ice (D3). The alternative, violet, collides with the relation colours |
| R2 | Remove L0.2, L0.3 and L1.2 | Remove (D2) |
| R3 | Tier identity form | Amber vector numerals 0–7 replace zodiac signs and Roman numerals |
| R4 | Tool, need and note silhouettes | Keep as learned icons, drawn in the new grammar (D9). A later version may replace them |
| R5 | Gem overlap at polar 1.2 (≤ 1.3 px by hull) | Accept |
| R6 | The galaxy word's face | Decided on the S0 frame: Unbounded if it fits, else mono |
| R7 | Revision 1's open rulings | Closed by this revision. D8's fade numbers and the D9 r 160 groove are obsolete (new drawings); O3 is settled as no wash; O7 is superseded by the numeral; builder-chosen values are allowed when they are declared in the look file with a range (D0) |

---

## Testing Decisions

### What a good test is here

- It tests observable facts through the existing seam: `window.metaPanel`, `window.assetPage`, and the Node tests on the look and registry [G]. Captures are for judging, not assertions [G].
- It asserts what this spec promises: the map unchanged, the semantics unchanged, the language present (families, weights, roles), the old registers absent, the hierarchy in rendered luminance, the feature floor, performance.
- It never pins a [P] value. It pins invariants and ranks. A design change is a change to the look file, and the tests still pass (D0).
- It is deterministic: reduced-motion rest state, seeded randomness, the reveal clock [G].

### The seam, extended (S1)

- **Anchor list:** `metaPanel.anchors()` returns every map position the panel draws from: star, need and note positions, gem slots, wedge angles, ring radii, label anchors and pick targets. It is compared with a baseline taken from layout v1. This replaces "geometry fingerprint unchanged" as the global guard. The fingerprint stays, as a per-entry change detector: it must change for a REWORK entry and stay the same for a KEEP entry.
- **Rendered luminance:** `metaPanel.luminance(code, { bloom })` renders one asset alone at the rest camera and returns p99 and mean linear luminance of its own pixels. It reuses the isolated-render approach revision 1 built for L0.1 [M].
- **Feature size:** `metaPanel.features(code)` returns the minimum on-screen line width and the declared meaning-carrying gaps, measured from projected geometry and the line renderer's width at the rest camera.
- **Look report:** kept [M], with `family` now V1–V9 and `weights` per line role.

### Global acceptance criteria

- **AC-1 Map.** Anchors equal the baseline (D1). check-meta-08 radii [G].
- **AC-2 Inventory.** The registry equals the 44-entry list; L0.2, L0.3 and L1.2 are marked removed; no new identity.
- **AC-3 Semantics.** The legend-match, liveness-gate, lit-cluster, served-need, neighbourhood and ribbon tests pass unchanged [G]. The forms-table distinctions are asserted in both LOD bands (D9).
- **AC-4 Interaction.** check-meta 04 to 18 pass on the meta page and inside the layout candidate at 1440 and 1024 [G].
- **AC-5 Motion.** Reduced-motion signatures equal the baseline for surviving motions [G].
- **AC-6 Colour plumbing.** No colour literal, and no line-width literal, outside `src/look/` (the test is extended to `linewidth` and width uniforms). New keys exist in both themes [G]. ADR 0005 ΔE holds [G].
- **AC-7 Feature floor.** D10, for every entry, both tiers, both viewports.
- **AC-8 Hierarchy.** D12 ranks in rendered luminance on the composed panel at rest.

### Language assertions (the coherence check, `check-21/00-coherence`)

- **Absent:** the Greek-key texture; any zodiac or Roman glyph geometry; the torus arch body; starfield, nebula and fog objects; `MeshLambertMaterial` or `MeshStandardMaterial` in the panel scene; any light object; the gold or ivory structure keys (`meanderGold`, `bezelIvory`, `bezelGold`, `ringIvory`, `archEdgeLine`) read by any factory.
- **Chroma rule (D3):** with only structure and environment entries drawn (a test-only filter), no pixel exceeds OKLCH chroma 0.08.
- **Families:** every entry's look report names its D6 family, and every line role uses a named weight.
- **Gem (D7):** two passes; front α < 1; front-face rendered OKLab L ≤ 0.22 away from edges and glint; edge hue within ±6°; no white; edges-only bloom; lit:unlit ≥ 2.5 in rendered luminance.
- **Environment (D8):** L0.1 adds 0 draw calls, is not on layer 11, and its ground grid is visible (rendered luminance > 0 behind the disc) and ≤ 0.5 × a faint star.
- **Bloom (D13):** the extended mask list; the explicit pass flag is set during the source render only.
- **Themes (D11):** scene colours are identical in both page themes [M].
- **HUD (D11):** text ≥ 11 px; contrast ≥ 4.5:1 against the actual backdrop (glass, or a plate for the glass-less texts); check-meta-15 and 16 [G].

### Where the tests go

- `scripts/check-21/` sections, one per stage, run by `check-meta-21` [M]. `check-meta.mjs` stays untouched [G].
- Node-side: the look, direction, registry and forms tests are extended.
- The anchor baseline is written once in S1 from layout v1 and committed beside `baseline.json`.

### Visual evaluation (for judging)

- **S0:** the direction frame and the kit sheet beside references 01 and 02.
- **Every stage:** the composed set (D17) beside the direction frame and the v1 before set [M pipeline].
- **Asset level:** asset-page states × views at 1440 × 900 and 720 × 720, DPR 1 and 2 [G].
- **Release:** `layout-v2/{dark,light}--{1440,1024}` beside `layout-v1/` [G].

---

## Out of Scope

- New registry identities, new data representations, new panels or readouts, new interaction behaviours.
- Any change to the map (D1): layout maths, radii, angles, positions, data-driven sizes, camera, picking, state rules, timing.
- The rest of the Jarvis layout and the panel header chrome (brief §5.4).
- The Galaxy Centre centrepiece (a separate asset).
- Moving HUD anchors to resolve the inherited overlaps, unless S0 resolves one without moving an anchor.
- Retiring unused palette keys, including `cyber*`. They stay [G rule].
- WebGPU, React Three Fiber in the panel, a change of build tool.
- Carrying the panel into the real Jarvis (ADR 0005, O8 of revision 1).
- Modifying the original prototype or layout v1.

## Further Notes

- **Shared factories multiply changes** [G]: `createToolStar` drives six entries, L4.1 drives L5.3, L2.1 and L2.3 drive L5.4, and `createLiveness` drives L6.6 to L6.8. Review batches follow factories.
- **The registry test reads the parent spec's rows** [G]. The D2 removals are made there (marked removed, as L1.1) in S1, not by deleting rows.
- **Tickets.** Tickets 21 to 31 are superseded. New tickets follow D17, one per stage, numbered from 32. S0 is the first and the only one ready before the owner's yes.
- **Why the tool and need silhouettes stay (R4).** The owner's complaint names the antique structure, the naturalistic environment and the gem material. The octahedron and the ankh are learned icons that the brief protects. Drawn as flat-shaded solid and monoline, they sit in the new grammar. If S0 shows they still read as the old register, R4 is the place to change that.
- **Revision 1's merged work** stays on `jarvis-panel-11-20`. Its in-review versions are the input to the reworks (D15, D18). Nothing in it is approved, so nothing has to be reverted before S0.
