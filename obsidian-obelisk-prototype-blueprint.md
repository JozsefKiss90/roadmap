# Framework Map · Obsidian Obelisk

**Status** · Prototype blueprint for the Agentic OS tool framework  
**Design sequence** · Obsidian plates → inset cells → crystal tool cubes → tier obelisks

## Opening for DESIGN.md

**Choose option 4 and enter “The Wireframe Stack → The Obsidian Obelisk.”** If the prompt accepts only a name for the **current** view, choose option 1, **The Wireframe Stack**. Use **The Obsidian Obelisk** as the name of the approved redesign.

> The Framework Map is the Obsidian Obelisk, a single body of polished volcanic glass shown in eight horizontal sections. Its cells are cut into the same stone. Tinted crystal cubes occupy fixed positions inside each cell and show where each tool stands in the decision process. A vertical index of small obelisks opens the tiers.

For the design review, pair the complete overview with one close crop. The overview should read as one body even when the tier index is hidden. The crop should make it possible to identify all four decision steps before opening a tool.

## Design principles

1. **One body, eight readable sections.** Use the shared left edge, parallel cuts and a coherent reflection to make the full stack feel like one object. The tier gaps keep the eight sections individually readable.
2. **Let finish establish depth.** A dark mass, a readable side face and a hit of light on a bevel are the primary depth cues. Use glow sparingly and after those cues work.
3. **Cut the cells into the plate.** Use the same obsidian on both surfaces. The cell boundary reads through a recessed lip and an inner edge. Its footprint still reflects tool count.
4. **Make decision class visible in silhouette.** Preserve the four existing hue-and-form combinations, including dashed guarded corners. The crystal treatment applies to the tool glyphs as a group, with one equal cube per tool.
5. **Keep the monument and the controls distinct.** Put the material detail in the scene and the tier index. Keep search, filters, labels and the legend crisp and easy to scan.
6. **Use real data in every comp.** Keep the eight logical tiers, 55 cells, tool IDs, and active dataset’s tier and tool order. Counts come from the loaded graph and the existing filter/lens state.

## 1 · Plate material study

Model the overview as an oblique view of a single body that has been sectioned horizontally. Keep the existing plate outlines, shared alignment, variable lengths and tier gaps. Different lengths are part of how the map encodes the framework. The obelisk metaphor comes from cohesion and edge treatment, so the map needs neither a tapered outline nor connecting geometry in the gaps.

Use the supplied black-glass specimen for three cues: the nearly black core, a brighter glass edge against it, and a side face that remains visible where the front goes dark. On the map’s black background, give the top, near side and bevel three separate values. Make the glass legible through surface reflection and edge response, with a mostly opaque core. Give each plate a thin volume **below** its existing top plane. Keep the top plane as the positional reference for cells, marks and picking. Chamfer the visible rim without rounding the corners or expanding into cell clearances.

Use one broad, cool-neutral light from the upper left at the resting camera angle. A soft reflection band should cross several aligned plates as if they share the same light. Use a single field across the scene at rest, so the band has a plausible continuation across gaps. The unlit rims drop back to charcoal. When the camera orbits, the reflection shifts with the view and settles with the scene. The silhouette must remain readable when no strong reflection is visible.

| Component | Starter values for the comp | What to check |
| --- | --- | --- |
| Stage | Near-black `#0D0D0E` | The negative space between sections reads clearly. |
| Plate top | Base `#1A1B20`, broad lit area up to about `#282A31` | A real face is visible without a white perimeter. |
| Plate side | Dark face `#101116`, lit face up to about `#242630` | Thickness reads in overview and while orbiting. |
| Polished rim | Quiet `#414550`, local highlight up to about `#777E8B` | Select edge segments catch light. Corners stay precise. |
| Plate thickness | Trial range of 0.18–0.30 mark pitches below the top plane | Side faces establish depth while gaps and the active plate stay clear. |
| Glow | Neutral spill on a few lit rim segments, trial width 1–2 CSS px at overview | Glow disappears before it can close a gap or lift the black background. |

These values are visual starting points. Tune against the composited frame and the map’s contrast targets. Build three variants of the same view and same light direction: quiet edge, moderate edge and bright edge. Approve the quietest variant that makes the section thickness readable on an ordinary display.

## 2 · Inset obsidian cells

Cut each cell into the top surface with a thin, square inner bevel and a slightly darker floor, starting around `#16171B`. Keep the plate’s broad reflection direction through the lip and floor, reducing its strength down in the cut. The cells should read through their edges even where the face is dark. Use the existing boundary and padding for the recess. Render the depth below the layout plane or shade it in place. The original cell bounds and tool centers still define selection and hit testing.

Prototype one tight cell beside a dense one. In both, keep the surrounding obsidian visually continuous across the space between cells. Give an active cell the existing semantic focus or selection outline so it remains distinct from the polished lip.

## 3 · Coloured crystal tool cubes

A cell contains a cluster of tools. Represent **each tool** as one equal-sided, square-cornered crystal cube with a neutral or tinted internal core. Use the same orientation for every cube and center its square top over the existing mark position. Fit crystal faces and their highlights inside the projected slot at common viewing angles. Try a shallow facet treatment in the first comp to suggest the side faces of a cube while protecting the grid. For a true 3D study, use one shared equal-sided cube mesh and check its projected footprint across the existing camera range. Keep the side treatment faint enough for the top-face glyph to dominate.

Use opaque to semi-opaque cores. Outlined steps can have a very dark tinted solid center that **looks** open at overview scale. Test that center against the adjacent cell floor and include its composited effect in the contrast review. Highlights inherit the decision hue lightly from the cube and follow the plate’s lighting direction.

| Existing step | Top face at overview | Crystal finish at closer range |
| --- | --- | --- |
| Committed | Solid green square | Dense tinted core and a short, bright facet along one edge. |
| Planned | Strong continuous cyan outline around a dark center | Dark glass core and a cool polished rim. |
| Optional | Thin continuous muted lavender outline around a dark center | Smoked core and a narrow bevel. |
| Guarded | Pink dashed corners with open mid-edges | Dark core and small corner facets. Preserve the dash gaps through shading and orbit. |

At stack distance, use the proven flat glyph silhouette wherever cube facets would merge at the rendered size. At tier and cluster distances, let the side faces and bevel resolve as space allows. Keep the colour tokens, grouping, step order and lens behavior authoritative. Reuse the current rules for faded, hovered, selected, traced and best-fit states. Apply any accent halo locally, with keyboard focus as clear as pointer hover. In muted rows, reduce crystal reflections along with the existing fade so material highlights cannot suggest an active state.

## 4 · Tier obelisk index

> **Superseded on 2026-11-28.** This section is not to be built as written. The list of eight rows, each with a small obelisk, and the mobile tier picker are dropped. The tier titles stay in the scene as built. Later work replaces them with one 3D obelisk; see `DESIGN.md` and ticket 24.

Once the plate composition works, replace the large in-scene desktop tier-title column with a screen-aligned list of eight buttons. Each pairs a small upright obelisk with the existing tier code, full title and count. Keep the top-to-bottom T7–T0 order and the index beside the stack in the overview. Give every obelisk the same size and silhouette. Tier rank comes from order and code, and tool volume comes from the count and the plate length.

Use **polished onyx** for each small obelisk. Its slightly warmer, quieter dark tone distinguishes a control from the cool scene without borrowing decision hues. Use **pale marble** as a narrow plinth under the current tier marker, with a crisp active indicator and clear text. Use a subdued stone accent and minimal texture, especially at small sizes. The marble marks navigation. The central stack and the cell recesses share their obsidian finish.

| Tier | Index title |
| --- | --- |
| T7 | Autonomous experimentation and AI optimisation |
| T6 | Agent orchestration and looped operations |
| T5 | Ontology engineering and formal verification |
| T4 | Semantic layers and agent grounding |
| T3 | Pipelines and applications |
| T2 | Agent runtimes and harnesses |
| T1 | Extension primitives |
| T0 | Substrate |

Use the existing tier focus action for both a plate and its button. The list and scene derive active state from the same tier ID, including while a cluster on that tier is open. Highlight the corresponding plate edge on index hover or keyboard focus and return the cue to the matching row when a plate is hovered. Keep hover quiet and temporary. Give the current tier a persistent indicator. Returning to **Stack** restores the full composition. Use native buttons with visible focus, a programmatically exposed current tier and full accessible names. Long names can wrap. Start with Instrument Serif for desktop tier titles, Geist for controls and Geist Mono for codes and counts, following the existing typography.

In compact layouts, allow the index to collapse. Under the mobile top bar, use one tier picker that opens the same eight-row list. Preserve the existing outline tree for full tool navigation. Keep the wrapped scene behavior, including rows folding back into their tier on focus. A wrapped tier still gets one index entry. Use the recovered title-column space for the map once the camera fit has been retested with the index open, closed and alongside the detail card.

## 5 · Prototype review and approval

| Review frame | What must pass |
| --- | --- |
| **Overview · plates only** | From the resting angle and during orbit, eight desktop sections read as one cut object. Faces, rims and gaps remain distinct when the glow is toggled off. Compare the reference screenshot and the prototype at the same camera pose. |
| **Dense tier · cells and marks** | Start with T6 for a mixed-step view and T3 for a long plate. Switch filters and lenses. Cell footprints, tool positions, decision-step ordering and clicks match the baseline for the same dataset. |
| **Cluster close-up · all four steps** | Compare the four glyphs with the legend at matched zoom. Guarded dash gaps stay open. Planned and optional remain distinct in grayscale. Cell focus, selected tool and need-trace rings stay legible beside specular highlights. |
| **Desktop index · 1920 × 1080 and compact** | A click, keyboard activation, browser Back and a direct tier link lead to the existing focus state. Names and controls clear the plates and panels. Test the longest title and open detail card. |
| **Upright phone · 360 × 640** | The tier picker and wrapped overview fit without horizontal scroll. Touch targets follow the existing 44 × 44 CSS px check. Open a tier and a cluster, then return to Stack. The labels, legend and detail panel leave the target readable. |
| **Reduced motion and low effects** | Focus completes with existing reduced-motion behavior. Turn off spill and reflections and verify the plate edges, cells, glyphs and focus cues survive. Keep idle frames visually still. Check the static no-WebGL view as well. |

Set aside four captures for approval: full stack, dense focused tier, four-step glyph close-up and upright phone with the picker open. Record the chosen material swatch, angle, highlight strength and nav state next to the captures. Check ordinary text at 4.5:1 and meaningful non-text cues at 3:1 against their **composited** surroundings. Sample bright and dark areas of the actual scene alongside the existing contrast script. Profile the dense tier and a full-stack orbit against the current build on the same hardware. Start with shared materials and a local edge treatment. Compare broad transmission or bloom only if the simpler effect misses the visual target. Set a numerical frame-time budget after the baseline measurement.

## 6 · Repository handoff

| Touchpoint | Design handoff |
| --- | --- |
| `framework-map/src/layout.ts`, `fold.ts`, `pick.ts` | Treat the generated plate, cell and mark positions as the geometry contract. Check responsive folding and hit areas against the same graph and viewport in both builds. |
| `framework-map/src/scene.ts` | Prototype the plate volume and cell bevel using the existing scene and camera. Keep focus fading and overlay order working around the new surfaces. |
| `framework-map/src/mark-material.ts`, `tokens.ts`, `display.ts`, `legend.ts` | Keep the four-step display mapping and decision tokens. Add surface finish around the glyphs and verify that the legend still teaches the effective shapes. |
| `framework-map/src/labels.ts`, `label-layout.ts`, `page-layout.ts`, `panels.ts`, `state.ts` | Retire the desktop tier-title renderer when the index is ready. Wire the index into existing tier focus, URL state and camera fit. Check cluster and tool annotations at their original distances. |
| `references/style-guide.md` | On approval, update the map-specific material and postprocessing sections. The current guide specifies a flat finish with no glow, gradients or shadows. Update the affected contrast rows and token tests with the adopted values. |

Run `npm run build`, `npm test`, `npm run screenshots`, `npm run touch` and `npm run accessibility` from `framework-map/` during implementation review. The distribution remains a self-contained HTML file. Keep texture, lighting and material assets inline and within the existing 5 MB build limit.

**Baseline for the comps.** The supplied screenshots show 805 tools. The inspected GitHub snapshot declares 773 tools, eight tiers and 55 clusters. Use one pinned graph snapshot for each before/after pair and derive displayed counts from that snapshot. The proposed finish, placement of onyx and marble, and mobile picker are design decisions to validate in the prototype.

Repository references · [Inspected commit](https://github.com/JozsefKiss90/roadmap/commit/d2532c2e23b5698c58e54cf5353971eb42fe2d71) · [Framework Map README](https://github.com/JozsefKiss90/roadmap/blob/d2532c2e23b5698c58e54cf5353971eb42fe2d71/framework-map/README.md) · [Style guide](https://github.com/JozsefKiss90/roadmap/blob/d2532c2e23b5698c58e54cf5353971eb42fe2d71/references/style-guide.md) · [Graph snapshot](https://github.com/JozsefKiss90/roadmap/blob/d2532c2e23b5698c58e54cf5353971eb42fe2d71/tool-discovery/tool-framework.graph.json)
