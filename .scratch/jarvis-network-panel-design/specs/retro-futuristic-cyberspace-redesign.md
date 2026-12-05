# Spec: Network Panel visual redesign, retro-futuristic cyberspace

Status: ready-for-agent
Parent effort: [Galaxy Centre and Network Panel](../spec.md). That spec still holds; this one restyles what it built.
Brief: [JARVIS — Network Panel Visual Redesign](../JARVIS%20—%20Network%20Panel%20Visual%20Redesign.md)
Baseline: branch `jarvis-panel-11-20` at commit `40f619a`, Jarvis layout v1, all 47 registry entries approved.

Vocabulary follows `GLOSSARY.md` and the parent spec. A **galaxy** is a tier as drawn, a **constellation** is a cluster as drawn, and a **star** is a tool as drawn. **Asset**, **layer**, **asset prototype**, **meta prototype** and **Galaxy Centre** mean what the parent spec says. Asset codes (L0.1 … L9.5) are the registry codes.

This spec adds four working terms:

- **material family**: one of the treatment categories M01 to M08 below. A material family is a set of parameters and shader chunks, not an asset.
- **look report**: what an asset's test probe returns about its materials. See Testing Decisions.
- **geometry fingerprint**: a hash of an asset's vertex positions, index and instance matrices at rest. See Testing Decisions.
- **environment**: the L0 to L1 assets together with the background wireframe.

The governing line comes from the brief: **same network, same geometry, same semantics, same functionality, and a fundamentally different visual language.**

---

## Problem Statement

The owner has approved every asset of the network panel, and the panel now works. Its visual language is a mix of three registers that the parent spec chose on purpose: synthwave crystals, an antique structure (Greek-key meander, ivory astrolabe rings, gold zodiac bezel, carved obsidian arch) and a naturalistic galaxy (starfield, magenta and teal nebula, violet fog). The integrated Jarvis layout (v1) shows what that mix costs:

- **The environment competes with the information.** Broad violet fog (L1.2), nebula veils (L0.3) and a lifted void glow make the disc read as a purple haze. Stars and needs sit on a mid-luminance field, not on darkness.
- **The structure looks like an ornament, not an instrument.** The ivory rings, the gold meander and the bezel read as engraved metal. Nothing says "computational space".
- **The cluster gems are opaque pink plastic.** L4.1 v2 is an opaque cut gem. Every cluster has the same rose or garnet body, and its facet edges are pale pink-white (`gemEdge #FF9CD9`). At panel scale the 57 gems form the brightest ring in the image. Their edges do not glow in the gem's own hue, and the body has no depth.
- **Lines are 1 px everywhere.** Every structural line is a `LineBasicMaterial`, which WebGL draws at 1 px whatever the DPR. Rings cannot be given a weight, a core or a halo.
- **Bloom is soft, not crisp.** Intensity 1.6 with a mipmap blur gives a neon haze. Small geometry (needs, star edges) loses definition.
- **The HUD and the scene speak different languages.** The chips use a Marcellus serif numeral (not bundled, so it falls back to Georgia). The legend and hover-card swatches still show tools in white and tiers in violet, while the scene draws tools in green and tiers in gold.
- **Light theme turns the panel to dusk.** The light palette lifts the void to slate violet. The brief wants a dark cyberspace in both themes.

The owner wants one coherent retro-futuristic vector aesthetic, in the spirit of early 3D cyberspace graphics drawn with today's precision: luminous vector lines on black, translucent faceted surfaces, crystalline gems and technical instrumentation. They want it **without** adding a single asset, moving a single mark, or blurring a single semantic distinction.

## Solution

Every one of the 47 registered entries is restyled in place, through the parameters and shaders of its existing factory or overlay. No entry is added, removed or renamed, and no geometry, placement, state rule or interaction changes.

The redesign is driven by a **material system**: eight material families (M01 Void to M08 Targeting), defined once in the shared look as named parameter sets and shared GLSL chunks. Each asset adopts one family, or two (a body and an edge). Tokens get a new palette group, `cyber*`, in both themes. Semantic colours (the green tool, gold tier, blue need, rose gem, the status colours and the L7 relation colours) are kept as they are and given the new treatment, not a new hue.

The parts:

- **Environment.** The void (L0.1) goes near-black violet and carries the **background wireframe**: a sparse set of thin, curved, depth-attenuated vector lines drawn procedurally in the void sphere's fragment shader. No new mesh or asset is added for it. The starfield, nebula and fog are pulled down to subordinate luminance.
- **Structure.** Authority rings, the centre boundary, the meander, the bezel and the arch become precision vector instrumentation: screen-space wide lines with a defined core weight, a halo and a luminance tier. They use one cool family (lavender and violet), not ivory and gold. Gold stays only where it marks tier identity.
- **Cluster gems.** L4.1 becomes **holographic obsidian** (M04): a two-pass translucent crystal with a dark, hue-tinted interior, low face emission and facet edges in the gem's own hue. Only the edges go on the bloom layer. The 49-facet cut, its proportions and its placement are unchanged.
- **Semantic glyphs.** Stars, needs, notes, liveness marks and relations keep their forms and colours. Their emission, edge contrast and transparency are re-tuned so that they follow one luminance hierarchy, brightest first: focus, then active, then gems and tier identity, then structure, then secondary marks, then wireframe, then atmosphere.
- **HUD.** The existing DOM overlays become diegetic instruments: one monospace face, hairline luminous frames, corner brackets and dark translucent glass. The legend and hover-card swatches take the scene's own colours. Every control, text and accessibility behaviour stays.
- **Post.** Bloom becomes tighter and weaker, so it reads as a crisp vector glow. Chromatic fringe is cut to a trace. The scanlines and vignette stay subtle. Tone mapping stays off, and colour is graded through the palette.

Each restyled asset gets a new version and goes to `in review` for the owner. The build is composed in the meta prototype and released as **Jarvis layout v2**. v1 is never touched.

---

## User Stories

### Reading the network

1. As a partner, I want the network to be the brightest, sharpest thing in the panel, so that my eye goes to the tools and not to the background.
2. As a partner, I want the background to be near-black, so that every neon mark stands out against darkness.
3. As a partner, I want implemented tools to stay the most prominent stars, so that I can see at a glance what I can use today.
4. As a partner, I want catalogued and faint tools to stay clearly below implemented ones, so that the catalogue does not drown the working set.
5. As a partner, I want retired tools to stay distinguishable from catalogued ones (desaturated, split facets, red strike), so that history never reads as backlog.
6. As a partner, I want tools in attention to keep their pink-red corner brackets, so that a failing health check is still impossible to miss.
7. As a partner, I want active standing tools to keep their cyan precessing ring, so that I can tell running from idle.
8. As a partner, I want idle tools to keep their soft teal halo, so that a healthy idle tool is calmer than an active one but still visible.
9. As a partner, I want the attention and active colours never to appear in the environment, so that a background line is never mistaken for a state.
10. As a partner, I want needs to keep their blue ankh with the visible hole in the loop, so that I can tell a need from a tool without colour.
11. As a partner, I want served needs to keep their filled core, so that I can see which needs are already covered.
12. As a partner, I want free notes to keep their papyrus scroll shape, so that notes stay a recognisable kind.
13. As a partner, I want tools still to be octahedral crystals and never cubes, spheres or diamonds, so that what I learned about the panel still holds.
14. As a partner, I want star sizes and radii still to encode authority, so that "nearer the centre is more authority" stays true.

### Tiers, clusters and structure

15. As a partner, I want the authority rings to read as luminous reference lines with three clearly different weights, so that I can judge distance from the centre.
16. As a partner, I want the authority rings at exactly the same radii as today, so that tool positions keep their meaning.
17. As a partner, I want the centre boundary to stay distinct but quiet, so that the reserved Galaxy Centre is marked without becoming a glowing hub.
18. As a partner, I want tier wedges still to show a gold outline on hover and focus, so that tier identity stays gold and familiar.
19. As a partner, I want tier numerals and zodiac signs to stay gold and to ignite on hover and focus, so that each galaxy is still memorable.
20. As a partner, I want tier boundaries (the meander strips) to read as fine technical markings, not as an antique border, so that the panel looks computational.
21. As a partner, I want the bezel ticks to look like instrument graduations, so that the ring reads as a precision dial.
22. As a partner, I want the rim arch to read as a dark holographic band with one luminous contour, so that the panel edge is defined without a glowing torus.
23. As a partner, I want the hovered tier's arc of the rim still to light up, so that rim hover feedback is not lost.
24. As a partner, I want constellation bands to show a thin outline and an almost invisible fill, so that clusters are grouped without adding a coloured surface.
25. As a partner, I want a focused constellation still to brighten clearly, so that the focus stays legible.
26. As a partner, I want orbit halos to read as faint instrument dots, so that they suggest motion without looking like decoration.

### Cluster gems

27. As a partner, I want each cluster gem to look like a holographic obsidian crystal (translucent, dark inside, with bright facet edges), so that the rim feels precious and technical.
28. As a partner, I want each gem's glowing edges to be the same hue as its body, so that a rose gem has rose edges and never white or cyan ones.
29. As a partner, I want lit gems (clusters with an implemented tool) to stay clearly brighter than unlit ones, so that the lit rule still reads.
30. As a partner, I want the gems to keep their exact cut, size, orientation and slot, so that the rim composition is unchanged.
31. As a partner, I want gem bloom to be thin and restrained, so that 57 gems do not make a pink halo ring.
32. As a partner, I want hovering and focusing a gem still to work (the hover reticle, the focus sweep, dimming others), so that interaction with clusters is unchanged.
33. As a partner, I want the legend's cluster icon to show the same obsidian gem, so that the legend matches the scene.

### Environment

34. As a partner, I want faint curved vector lines in the far background, so that the panel feels like it sits inside a computational space.
35. As a partner, I want those lines to be sparse and to fade into darkness, so that they never form a tunnel, a floor grid or a second network.
36. As a partner, I want the wireframe never brighter than the dimmest semantic mark, so that it can never be read as data.
37. As a partner, I want the nebula and fog to be much fainter, so that the disc is not hidden in purple haze.
38. As a partner, I want the starfield to recede to tiny, sparse, cool points, so that it adds depth without looking like a photo of space.
39. As a partner, I want the shooting star to read as a thin signal trace, so that the one ambient event fits the vector language.

### Relations, focus and targeting

40. As a partner, I want serve arcs, focus beams and constellation ribbons to be thin luminous signal paths, so that relations look precise, not like lasers.
41. As a partner, I want one-hop and two-hop focus beams to stay distinguishable by colour and weight, so that the neighbourhood reads correctly.
42. As a partner, I want relations to appear only under today's rules (focus, implemented serves, ribbon counts), so that the panel is not cluttered all the time.
43. As a partner, I want the hover reticle to be four crisp screen-space brackets, so that hover feels like targeting instrumentation.
44. As a partner, I want the focus halo to be a sharp segmented ring, so that the focused object is unmistakable.
45. As a partner, I want the reticle snap and the halo turn to keep their timing, so that the interaction feel is unchanged.

### HUD and controls

46. As a partner, I want tier chips, the hover card, the legend and the controls to look like instruments in the same space as the scene, so that the panel feels like one diegetic interface.
47. As a partner, I want every HUD text to stay at least 11 px and readable, so that the new style never costs legibility.
48. As a partner, I want the legend and hover-card swatches to use the scene's colours (green tools, gold tiers, blue needs, rose gems, rose notes), so that the legend tells the truth.
49. As a partner, I want the tier numeral to stay gold, so that tier identity is consistent between chip and scene.
50. As a keyboard user, I want every chip, legend entry and control to keep its tab order, focus ring, `aria-pressed` state and key handling, so that the restyle costs no accessibility.
51. As a partner, I want Catalogued Dim/Hide, Legend, Reset, Escape and R to work exactly as today, so that nothing I rely on breaks.
52. As a partner, I want URL state (`#focus`, `#cat`, `#legend`, `#theme`, `#tier`, `?focus=`) to keep working, so that shared links still open the same view.

### Themes, comfort and performance

53. As a partner using the light theme, I want the network panel to stay a dark cyberspace, so that the scene looks the same in both themes.
54. As a partner using the light theme, I want the rest of the Jarvis layout to stay light and unchanged, so that only the panel looks different.
55. As a partner with reduced motion set, I want every asset to hold still exactly as today, so that the redesign adds no motion.
56. As a partner on a weaker GPU, I want the low effects tier still to work and look coherent without bloom, so that the panel stays usable.
57. As a partner, I want the panel to hold its frame budget on the same hardware as v1, so that the redesign does not make the panel feel slower.
58. As a partner on a high-DPI display, I want lines and edges to stay crisp at DPR 2, so that the vector look holds on a Retina screen.

### Owner and implementer

59. As the owner, I want every restyled asset to arrive as a new version in `in review`, so that I approve the look one asset at a time.
60. As the owner, I want before-and-after captures of each asset, of the composed panel and of the integrated layout, at identical cameras and states, so that I can judge the change fairly.
61. As the owner, I want every point where the brief conflicts with an earlier ruling of mine listed and decided by me, so that the agent never silently reverses a decision.
62. As the owner, I want the registry to keep exactly the same 47 identities, so that I can see that nothing was added.
63. As the owner, I want proof that no geometry moved, so that I can trust the redesign is visual only.
64. As an implementing agent, I want every material parameter given as a default plus a bounded range, marked as grounded (from today's code) or proposed, so that I can tune without reinterpreting the art direction.
65. As an implementing agent, I want the work split into steps I can each judge on its own asset page before composition, so that one bad material does not hide in the whole.
66. As an implementing agent, I want one test seam, the existing hook, extended rather than replaced, so that the current suites keep guarding me.
67. As a future reader, I want the new layout released as v2 with v1 untouched, so that the history stays inspectable.

---

## Implementation Decisions

Values are marked **[G]** when they are grounded in today's implementation (the current value) and **[P]** when they are proposed for visual experimentation. A range in brackets is the bounded tuning range an agent may use without asking. Leaving the range needs the owner.

### D1. Inventory is frozen

- The registry stays at **47 entries**: 34 WebGL assets from 23 factories, 8 DOM overlays and 5 L9 effects. Codes, ids, names, `drawnBy` and layers are unchanged. L1.1 disc-dust stays removed.
- No new `Object3D` is added to the scene graph, with three allowed exceptions. Each one is a second draw of an existing mesh's **own geometry**, inside the same asset group, and each is listed here:
  1. The L4.1 gem back-face pass (D7).
  2. Fat-line replacements of existing line objects (L3.1, L3.3), which keep the same vertex data (D9).
  3. None other without the owner.
- No new textures, external images, particle systems, glyph families, models, panels, reticles or readouts. Procedural shader drawing, new uniforms, new palette keys and new shared GLSL chunks are allowed. They are implementation mechanisms, not assets.
- Unused palette keys (`plateGlass*`, `cartouche*`, `kindTool*`, `kindCluster*`, the old `status*` star keys, `rimGlow*`, `dust*`) stay where they are. Keys are never renamed or reordered (hard rule from implement-11-20). Retiring them is out of scope.

### D2. Immutable contracts

These hold for every asset. The matrix (D14) adds asset-specific ones.

- **Geometry.** Vertex positions, indices, instance matrices at rest, radii and heights are unchanged. That includes `RADII`, `CENTRE_RADIUS` 70, `LIFT` 0.26, `NEED_Y`, `STAR_Y`, the y-spread, gem `GEM` constants, star `STAR_RADIUS` and size ratios, `NEED_SIZE`, `NOTE_SIZE`, liveness `LIVE_FORM`, the ribbon paths and rises, the reticle half-box sizes and the halo radii.
- **Silhouettes.** Star octahedron (stretch 1.3). Need ankh with the hole in the loop. Note scroll with hex rollers. Oval-cut gem with 49 facets. Liveness brackets, tilted ring and soft disc. Roman numeral (T0 = N) and zodiac glyphs.
- **Semantics.** The status forms table (scale, edge, opacity, saturation, split, strike) keeps its *ordering* and every pairwise distinction. The liveness gate (implemented, standing, shown) is unchanged. The lit-cluster rule, the served-need rule, the one-hop and two-hop neighbourhood, and the ribbon counts are unchanged.
- **Interaction.** Picking (12 px nearest, faint penalty 1.8, raycast fallback, nothing inside the centre), focus, hover, isolate, Dim/Hide, legend, reset, Escape and R, flights (700 ms), drift (20 s, then 0.5°/s), reveal (1500/2000 ms), reticle snap 120 ms, the URL fragment and query handling, and the `JarvisGalaxy.create` contract.
- **Motion.** No new animation. Existing loops may change *amplitude* (emission or opacity modulation) but not period, phase or trigger. Under reduced motion every motion signature is identical to today's.
- **Pipeline.** Vanilla three.js 0.187 on WebGL, with postprocessing 6.39 for L9. No React Three Fiber in the meta prototype or the layout (R3F stays only on the asset preview pages, as today). Single-file offline build. The original prototype's checksums are unchanged.
- **Colour plumbing.** Colours are named only in the shared look, and a Node test enforces it. New keys go into both themes and into `PALETTE_GROUPS`.

### D3. Semantic colours are kept; the treatment changes

The brief's candidate palette is an artistic direction. Where it would collide with a semantic colour, the semantic colour wins.

| Semantic role | Kept token (dark) [G] | Notes |
|---|---|---|
| Tool (all statuses) | `toolGreenCore #EAFFD9`, `toolGreenEdge #A6FF4D`, `toolGreenCatalogued #4F6B45`, `toolGreenFaint #344530`, `toolGreenBeam #9DFF6E` | The brief's neon green `#75FF48` is **not** adopted. The owner chose this green at ticket 19. |
| Tier identity | `tierGoldEdge #FFC94A`, `tierGoldHot #FFE08A`, `sigilNeon #FFC23D`, `hudNumeral #E2BE6A` | Gold is kept **only** for tier-identity marks. See D5. |
| Cluster gem | `gemRose #E62AA0` (lit), `gemGarnet #8A2468` (unlit), `gemFire #FF4FB8` | One shared colour, plus lit/unlit. No per-cluster colours exist, and none are added. `gemEdge #FF9CD9` is replaced as the edge colour (D7). |
| Need | `kindNeedEdge #1F8FFF`, `kindNeedCore #C9D6FF` | |
| Note | `kindNoteEdge #F2B3C6`, `kindNoteCore #F2E4CC` | |
| Attention | `statusAttention #FF2E7E` | Reserved. Never used in the environment or structure. |
| Active | `statusActive #29F0FF` | Reserved. Never used in the environment or structure. |
| Idle | `statusIdle #3FB8A4` | Reserved. The environment may not use a teal within ΔE 15 of it. |
| Retired | `statusRetired #7D838F`, `statusRetiredStrike #B3303F` | |
| Relations | `serveArc #8F6BFF`, `beamOne #3CF4FF`, `beamNear #FF4FD8`, `ribbon #7A5CFF` | |
| Focus | `reticle #E6FFFF`, `focusHaloAccent #3CF4FF` | |

**Cyan is a semantic colour here.** It means active, a one-hop beam, or targeting. So the environment and the structure use **violet and lavender**, and never cyan. The brief allows "violet, cyan or teal" for the wireframe; this spec chooses violet with a lavender highlight. The brief's teal `#19DDB0` is within ΔE 15 of `statusIdle` and is not adopted for the environment.

ADR 0005 still binds kind colours: each must be at least ΔE 20 from the four decision classes. The existing direction test already enforces this, and every new `cyber*` key that a kind or status could be confused with is added to that test (Testing Decisions).

### D4. New palette group `cyber*` [P]

The values are the brief's candidates, adjusted for D3. Both themes get the **same** values (D11).

| Key | Value | Role |
|---|---|---|
| `cyberVoid` | `#030307` | M01 absolute void |
| `cyberVoidViolet` | `#0B0618` | M01 deep violet, horizon side |
| `cyberSurface` | `#141024` | M03 dark structural surface |
| `cyberWire` | `#514080` | M02 subordinate wireframe |
| `cyberWireHot` | `#7A63C2` | M02 nearest-curve highlight (≤ 1.5× the `cyberWire` luminance) |
| `cyberViolet` | `#905CFF` | M03 / M06 electric violet contour |
| `cyberLavender` | `#C2A8FF` | M03 structure core line (rings, bezel ticks) |
| `cyberText` | `#DCD7F4` | M07 primary technical text |
| `cyberTextMute` | `#8F88B3` | M07 secondary text [P, range ΔL ±8] |
| `cyberGlass` | `#07050F` | M07 HUD glass (replaces the `hudGlass` role) |
| `gemEdgeTrue` | the hue of `gemRose` at L\*+18 and the same chroma, about `#FF3DB4` [P] | M04 lit gem edge |
| `gemEdgeTrueUnlit` | the hue of `gemGarnet` at L\*+14, about `#B3368A` [P] | M04 unlit gem edge |

The magenta `#FF39B5` from the brief is not a separate key. It is close to `gemEdgeTrue`, and the gem owns magenta.

### D5. Gold leaves the structure

Gold and ivory today belong to the antique register. In the redesign:

- **They stay gold (tier identity):** L2.1 hover/focus outline, the L2.3 glyphs (numeral ivory→gold and sign gold, both igniting to `sigilNeon`), L5.4, the L2.4 chip numeral, and L1.4's hover tint of the crest channel.
- **They go to the cool family:** the L2.2 meander (`meanderGold` → `cyberViolet` contour), the L2.3 bezel (`bezelIvory`/`bezelGold` → `cyberLavender` ticks on `cyberSurface`), L3.1 rings (`ringIvory` → `cyberLavender`), L3.3 (`centreBoundary` → `cyberLavender`), and the L8.2 ring (`focusHalo` ivory → `cyberText`, a near-white lavender; the cyan key ticks stay).
- The L2.5 notes label keeps its papyrus tint, because papyrus is the note kind's identity.

**Owner decision O2** covers this split.

### D6. Material families

Every family is a named parameter set in the shared look (`look.materials.M0x`). Where a shader is involved, it is a set of shared GLSL chunks next to the existing `edgeGlsl` and `billboardGlsl` helpers. Factories read parameters from the look; they do not hard-code them. Common rules for all families:

- `toneMapped: false` [G] and `NoToneMapping` [G] are kept. Colour grading is done by the palette.
- Bloom is decided by **layer 11 membership** [G], and partial bloom by the existing `userData.bloomSource(on)` hook [G]. No pass masks by depth.
- Emission uses the look's three levels: faint 0.35, glow 1.25, neon 3.0 [G]. A family names a level and may scale it within its range.
- No family uses `MeshPhysicalMaterial` transmission. Transmission needs a transmission render target and an extra scene pass, and it fights the half-res bloom source. "Transparency with volume" is faked in the shader (D7).

| Family | Assets | Approach | Base / edge colour | Face α | Edge α | Face emit | Edge emit | Fresnel | Blend | depthTest / depthWrite | Render order | Bloom | Notes |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| **M01 Void** | L0.1 | Existing BackSide sphere ShaderMaterial | `cyberVoid` → `cyberVoidViolet` at the horizon, `voidGlow` × 0.35 | 1 (opaque) [G] | — | 0 | — | — | Normal | false / false [G] | -1000 [G] | no [G] | Hue drift kept at 0.05 rad / 90 s [G]. Glow ×0.4 → ×0.15 [P, 0.08–0.25]. |
| **M02 Env. wireframe** | L0.1 (procedural), L0.3 (re-tint) | Analytic curves in the fragment shader, antialiased with `fwidth` | `cyberWire`, nearest curve `cyberWireHot` | line α 0.18 [P, 0.08–0.28] | — | faint × 1 | — | — | Normal, mixed into the void | false / false | as the host asset | **no** | Lines 1.0 CSS px [P, 0.75–1.5] × DPR. Attenuation: see D8. |
| **M03 Holographic substrate** | L1.3 floor, L1.4 body, L2.1 (lit state), L2.2, the L2.3 bezel, L4.2 | Existing ShaderMaterials with new uniforms | surface `cyberSurface`; contour `cyberViolet`; core line `cyberLavender` | 0 to 0.06 [P] (never a colour surface; see O3) | 0.55 [P, 0.35–0.8] | 0 | glow × 0.6 [P, 0.4–1.0] | rim term 0.25 [P, 0–0.4] on the L1.4 body only | Normal | true / false [G] | as today | contour only, where noted | No new grid mesh. Grid character is derived in the shader from existing radii and wedge angles (D10). |
| **M04 Holographic obsidian** | L4.1, L5.3 | Two-pass translucent ShaderMaterial on the existing InstancedMesh, with facet edges from the existing barycentric attribute | interior `gemDeep`/`gemGarnetDeep`; face tint `gemRose`/`gemGarnet`; edge `gemEdgeTrue`/`gemEdgeTrueUnlit` | front 0.62 [P, 0.5–0.8]; back 0.35 [P, 0.2–0.5] | 1 | faint × 0.6 (lit) [P, 0.3–1.0], 0.15 (unlit) | neon × 0.55 (lit) [P, 0.35–0.8], glow × 0.35 (unlit) | 0.6 [P, 0.3–0.9], power 2.5 [P, 1.5–4] | Normal (premultiplied) | back: true/false; front: true/true | back = base; front = base + 1 | **edges only**, via `bloomSource` | See D7. |
| **M05 Semantic glyph** | L5.1, L5.2, L5.4 glyphs, L5.5, L6.1–L6.8 | Existing shaders; re-tune the face/edge balance | kept semantic tokens (D3) | per status (D12) | per status | per status | per status | edge-on boost 0.3 [P, 0–0.5] | as today [G] | as today [G] | as today [G] | as today [G] | Must not adopt M04. |
| **M06 Relation vector** | L7.1–L7.3 | Existing ribbon shader | kept relation tokens | — | per relation (D14) | — | glow or neon as today | — | Additive [G] | true / false [G] | as today [G] | yes [G] | Core width ≤ today's [G]. Soft falloff tightened (D14). |
| **M07 Instrumentation** | L2.4, L2.5, L8.3–L8.8 (DOM) | CSS from palette roles | `cyberGlass`, `hudEdge`, `hudNeon`, `cyberText` | glass 0.86 [P, 0.78–0.92] | rim 0.5 [P] | — | — | — | CSS | — | — | no | See D11. |
| **M08 Targeting** | L8.1, L8.2 | Existing shaders and materials | `reticle`, `cyberText`, `focusHaloAccent` | — | 0.95 [G] | — | — | — | Normal | false / false [G] | 20 / 19 [G] | **no** [G] | Line 1.6 → 1.25 CSS px [P, 1.0–1.6] × DPR. |

### D7. Holographic obsidian cluster gem (L4.1, and through it L5.3)

This is the brief's primary material redesign and the largest change.

**The approach, chosen by elimination:**

- *Edge extraction* (an `EdgesGeometry` line overlay) is rejected. It adds a second geometry, gives 1 px lines and doubles the draw calls per gem set.
- *Fresnel alone* gives a glowing rim but no facet structure.
- *Facet-aware shading on the existing barycentric attribute* is chosen. The L4.1 v2 shader already computes barycentric facet edges, so the edges come for free from the current geometry and the silhouette cannot drift. It is combined with a Fresnel term for the crystalline rim and a fake interior.

**Rendering:**

1. **The back-face pass** is a second draw of the same InstancedMesh geometry (`side: BackSide`, `depthWrite: false`, renderOrder = gem order). It draws the far facets as a dark, hue-tinted interior at α 0.35 [P], with the facet edges at 40% of the front edge strength [P, 25–60%]. This gives the "subtle internal structural visibility" the brief asks for.
2. **The front-face pass** draws the existing mesh (`side: FrontSide`, `depthWrite: true`, renderOrder + 1). Face colour is `mix(interior, faceTint, 0.35 + 0.65·fresnel)` at α 0.62 [P]. Facet edges are `gemEdgeTrue` at width 0.9 px [P, 0.6–1.4] in screen-space barycentric units (`fwidth`), so they keep their width at every zoom.
3. **Interior glints.** The existing "inner fire" and glint (period 9 s [G]) are kept, with amplitude capped at 0.5 of today's [P, 0.3–0.8] and colour `gemFire` (never white). Specular is capped so that no channel exceeds 1.0 before emission, which stops white clipping.
4. **Bloom.** Through `userData.bloomSource(on)`, the bloom-source render draws the edges only (faces output zero), at neon × 0.55. Gems never put faces on layer 11.
5. **Lit and unlit.** A lit gem uses `gemRose`, `gemEdgeTrue` and face emission faint × 0.6. An unlit gem uses `gemGarnet`, `gemEdgeTrueUnlit`, face emission faint × 0.15 and no bloom. The edge-luminance ratio of lit to unlit is at least 2.5:1.
6. **States are unchanged.** Hover, the focus sweep (trace 0.9 s [G]) and dim (×0.3 [G]) apply to both passes.
7. **Sorting.** Gems sit on one radius band, never intersect, and stand on y = 0. Back-then-front per instanced draw is enough. Sorting between gems is not needed: front faces write depth and the gems do not overlap in screen space at any allowed polar angle (0.18–1.2). The look report verifies this (D13).

**Edge hue rule:** in OKLCH, the edge hue is within ±6° of the face-tint hue, and edge chroma is at least 0.8× the face chroma. White (chroma < 0.04) is forbidden on gems.

L5.3 wraps the L4.1 factory, so it inherits all of this. The legend icon renderer must render both passes. Owner decision **O1** applies, because L4.1 v2 was approved as an opaque gem.

### D8. Background wireframe (in L0.1)

**Host:** the L0.1 void-backdrop fragment shader. The reasons:

- It already covers the full view behind everything, at renderOrder -1000 with no depth test.
- It costs no extra draw call and works on the low tier.
- It sits on the background, not in the `world` group, so it does not lean or drift with the disc. That keeps it from looking like a second network.

L0.3 nebula veils, the alternative host, are rejected: they are off on the low tier and are only three bounded billboards.

**Curves** are computed analytically per fragment from the view direction `d` on the sphere:

- **Family A: 5 latitude-like great-circle arcs** [P, 3–7]. Their poles are tilted 18° [P, 10–30°] from the world up axis, so they never line up with the disc and never read as a floor grid. They are spaced unevenly by a seeded hash (seed `20261204` [G]).
- **Family B: 3 sweeping meridian-like curves** [P, 2–5], converging toward a point below and behind the disc (azimuth 200°, elevation -35° [P]). They suggest perspective depth.
- **No family is periodic across the whole sphere,** so no checkerboard or tunnel can form. The total curve count is 10 or fewer.

**Drawing:**

- Line distance is measured in screen pixels as `abs(f)/fwidth(f)`, with a 1.0 px core [P, 0.75–1.5] and a 1.5 px smooth falloff.
- Colour is `cyberWire` at α 0.18 [P, 0.08–0.28]. Where two curves are within 3 px of each other, the colour lifts toward `cyberWireHot` at most 1.5×, which makes the crossings read.

**Attenuation:**

- `α *= smoothstep(-0.55, 0.1, d.y)`: lines fade out below the horizon and toward the nadir behind the disc.
- `α *= 1 − 0.85·smoothstep(0.55, 0.95, dot(d, discAxisView))`: they fade where the disc covers them.
- `α *= 1 − smoothstep(0.6, 1.0, d.y)`: they fade at the zenith.
- `α *= reveal`: they fade in with the void [G].

**Motion:** none of its own. The curves turn with the existing void hue-drift clock (0.05 rad / 90 s [G]) by at most 0.02 rad [P]. They hold still under reduced motion, as today.

**Luminance cap:** the on-screen luminance of a wireframe pixel never exceeds 40% of the luminance of a faint catalogued star (`toolGreenFaint` at α 0.4) [P, 25–50%]. The look report and a sampled-colour check verify it (D13).

**Light theme:** the same values as dark (D11).

### D9. Vector lines: weight, halo and depth

- L3.1 authority rings and L3.3 centre boundary move from `LineBasicMaterial` (always 1 px) [G] to three's `LineSegments2` / `LineLoop`-equivalent with `LineMaterial` (`worldUnits: false`, `linewidth` in CSS px, `alphaToCoverage: true` under MSAA, `resolution` kept updated by the material's own callback). The vertex data is the same.
- **The halo** is a second `LineMaterial` draw of the same geometry at 3× the width [P, 2–4×] and α 0.12 [P, 0.06–0.2], with no bloom. It counts as a fat-line replacement under D1(2), and it is listed in the asset's budget.
- Ring weights by authority, from the inner ring (r 160) outward. They encode authority falloff, and they replace today's strengths 1, 0.82 and 0.66 [G]:

| Ring | Core width [P] | Core α [P] | Halo α [P] | Range |
|---|---|---|---|---|
| r 160 | 1.5 px | 0.85 | 0.14 | width 1.25–2.0 |
| r 280 | 1.25 px | 0.7 | 0.11 | 1.0–1.6 |
| r 360 | 1.0 px | 0.55 | 0.08 | 0.75–1.25 |
| ticks | 1.0 px | 0.45 | none | 0.75–1.25 |
| groove | 0.75 px | 0.3 | none | 0.5–1.0 |

- Colour is `cyberLavender`. Under any focus, everything is multiplied by 0.3 [G].
- **Depth:** depthTest true, depthWrite false [G]. Rings sit at y 0.002 [G]. Rings never bloom (check-meta-17 asserts this [G]).
- **L3.3 centre boundary:** 1.0 px, α 0.5 [P, 0.35–0.65], halo α 0.06, colour `cyberLavender`. It must stay below the r 160 ring in luminance, so that the centre is not a focal point.
- **Fallback:** if `LineMaterial` is not available in the single-file build (all three addons are aliased today), keep `LineBasicMaterial` and express the weight through α only. The look report says which path is active.

### D10. Structure derives its grid from existing geometry

There is no new grid mesh. The substrate character comes from shaders on surfaces that already exist:

- **L1.3 floor ring** (r 0.70 → 5.1, y -0.24) moves from `MeshLambertMaterial` to an M03 ShaderMaterial. It draws `cyberSurface` at α 1 (it is opaque today [G]), with hairline polar contours **only** at the existing guide radii (160, 280, 360) and at the wedge boundary angles. Those come in as uniforms from the existing layout, at α 0.06 [P, 0.03–0.1]. The floor lies 0.24 below the disc, so its lines read as a parallax shadow of the rings, not as a second set.
- **The L2.1 tier plate** stays invisible at rest [G, owner v3]. When lit, it shows the gold outline [G], plus a face scan of 1 px lines every 12 layout units [P, 8–20] at α 0.03, in place of the flat wash. This applies only if the owner keeps a wash (**O3**).
- **The L2.2 meander** keeps its strip geometry and its texture UVs, and the Greek-key texture stays as the pattern source. It is redrawn as a `cyberViolet` contour of the key (an edge-detected sample: α on key edges, not fills) at α 0.5 rest / 0.9 lit [P].
- **The L2.3 bezel** draws ticks as `cyberLavender` hairlines at α 0.5 [P]: minor ticks every 2° and major every 10° [G], with no engraved gold rims. The rims become two 1 px `cyberViolet` contours. The glyphs: see D5.

### D11. Themes and HUD

- **Scene keys:** in the light theme, every palette key read by an L0–L8 WebGL asset takes its **dark** value. This applies to new keys only. The existing keys keep both values, but factories switch to the dark value through a single look rule (`look.sceneTheme = 'dark'` regardless of the page theme) [P]. `setTheme` is still called and still recolours the HUD-adjacent parts that follow the page. This **retires the "dusk" light variant for the scene** (**O5**).
- **In-panel DOM** (L2.4, L2.5, L8.3, L8.4, L8.5, L8.6, L8.7) uses the dark roles in both themes. L8.3, L8.4 and L8.5 do so today [G]; the galaxy word and the hint join them. **L8.8 panel header** belongs to the layout's region chrome and follows the page theme [G].
- **Typography:** JetBrains Mono for all HUD text, including the tier numeral (which drops the unbundled Marcellus serif). The numeral stays gold `hudNumeral`. The galaxy word keeps Unbounded (**O6**). The text floor of 11 px is kept [G].
- **Frames:**
  - 1 px rim at `hudEdge` 50%.
  - 2 px corner brackets: today [G] on the card and legend; added through CSS pseudo-elements to chips and controls. These are styling of existing elements, not new components.
  - No border radius.
  - The glass is `cyberGlass` at 86%, with backdrop blur kept at 6 px on the card only [G].
- **Angled treatment:** at most a 45° clipped corner (`clip-path`) of 6 px [P, 0–8], on the chips and controls only. No perspective transforms on any text-bearing element. That keeps hit-testing and label anchoring exact.
- **Swatches:** the `metaK*` roles take the scene colours. Tool goes to `toolGreenEdge`, tier to `tierGoldEdge`, cluster to `gemRose`, need to `kindNeedEdge`, note to `kindNoteEdge`. This closes the open ticket 20 item.
- **Hover states** keep their timing (`--hud-t` 180 ms [G]). Hot rim `hudNeon` 85% [G]. The 3 px chip lift [G] is kept.
- **Unchanged:** every element, its content, its roles, its aria attributes, its focus order, its keyboard handling and its positions.

### D12. State luminance hierarchy (L5 and L6)

The status forms table stays [G]. Each row gets an emission and contrast budget, expressed as an **on-screen peak luminance index** relative to an implemented star, which is 1.00. The look report measures it as `emission × α × colour luminance`.

| Rank | State / mark | Index target [P] | Range | Bloom |
|---|---|---|---|---|
| 1 | Focused object (the L8.2 halo and the focused mark) | ≥ 1.15 | 1.1–1.4 | halo no, mark as its kind |
| 2 | Active ring (L6.7) | 1.05 | 0.95–1.2 | yes |
| 2 | Attention brackets (L6.6) | 1.05 | 0.95–1.2 | yes |
| 2 | Implemented star (L6.1) / raised (L6.2) | 1.00 | — | yes |
| 3 | Lit gem edge (L4.1) | 0.70 | 0.55–0.85 | edges |
| 3 | Tier glyph, ignited (L2.3 / L5.4) | 0.75 | 0.6–0.9 | yes, ignited only [G] |
| 3 | Served need (L5.2) | 0.80 | 0.65–0.95 | yes |
| 4 | Authority ring r 160 | 0.40 | 0.3–0.5 | no |
| 4 | Rim arch contour (L1.4) | 0.35 | 0.25–0.45 | line only [G] |
| 5 | Idle halo (L6.8) | 0.30 | 0.22–0.4 | yes [G] |
| 5 | Unserved need, note | 0.45 | 0.35–0.6 | yes |
| 5 | Catalogued star (L6.3) | 0.25 | 0.18–0.32 | yes [G] |
| 5 | Retired star (L6.5) | 0.22 | 0.15–0.3 | crystal yes, strike no [G] |
| 5 | Faint star (L6.4) | 0.12 | 0.08–0.16 | yes [G] |
| 6 | Background wireframe | ≤ 0.4 × faint | — | no |
| 7 | Fog, nebula, starfield, void glow | ≤ 0.04 each | — | no (fog, nebula); starfield no |

Distinctions that must survive are listed with the property that carries them:

- catalogued vs faint: scale and α.
- catalogued vs retired: saturation, split facets and the red strike.
- attention vs active: form, hue and pulse vs precession.
- active vs idle: form, hue, and additive halo vs ring.
- implemented vs raised: lift and pillar.
- lit vs unlit gem: edge luminance ratio ≥ 2.5.

Every pair keeps at least one non-colour difference [G, ADR 0005], and the colour pairs keep ΔE ≥ 20.

### D13. Post-processing (L9.1, L9.2)

| Parameter | Today [G] | Proposed [P] | Range |
|---|---|---|---|
| Bloom intensity | 1.6 | 0.9 | 0.6–1.2 |
| Bloom luminance threshold | 0.5 | 0.62 | 0.5–0.75 |
| Bloom smoothing | 0.15 | 0.08 | 0.05–0.15 |
| Bloom source scale | 0.5 | 0.5 | 0.5–1.0 (1.0 only if the frame budget allows) |
| mipmapBlur levels / radius | default | radius 0.45 | 0.3–0.6 |
| Scanline darkening | 0.045 | 0.03 | 0.0–0.045 |
| Scanline period | 3 device px | 3 | fixed |
| Chromatic fringe | 0.0016 | 0.0004 | 0–0.0008 |
| Vignette | 0.16 | 0.14 | 0.1–0.2 |
| Composer MSAA | 4 on WebGL2 | 4 | fixed |
| Tone mapping | none | none | fixed |

- **Antialiasing:** renderer `antialias: true` [G]. Composer multisampling 4 [G]. `alphaToCoverage` on fat lines and on gem edges. `fwidth`-based edges in every shader that draws lines. DPR cap 2 [G].
- **Emissive isolation:** stays layer-11 membership plus `bloomSource` [G]. New members: L4.1 edges only. Removed members: none. Bloom must never take an L0–L3 environment or structure asset except the L1.4 contour (check-meta-17 rule [G], extended to L0.1–L0.3).
- **Transparency stacking:** the number of full-view transparent layers is not allowed to grow. Today that is the fog cards (2 high / 1 low) and the nebula (3). Fog uOpacity drops 0.3 → 0.1 [P, 0.05–0.15]. Nebula peak α drops 0.12 → 0.035 [P, 0.02–0.05], re-tinted toward `cyberVoidViolet` and `cyberWire`, with the teal removed.
- **Not added:** grain, lens flare, distortion, or any new pass.
- **Low tier:** no bloom and no grade [G]. Gems get their luminance from edge emission alone, and the wireframe is unchanged (it lives in L0.1).

### D14. Asset redesign matrix

All 47 entries are listed. Class: **MAJ** is a major visual redesign, **MIN** a minor visual refinement, **KEEP** means preserve unchanged. "Factory" names the source symbol. Asset-specific immutables beyond D2 are in the "Accept" column. "Accept" names the observable criteria the look report or a check asserts; every row also inherits AC-G1 to AC-G6 (Testing Decisions).

#### L0 Environment

| Code / ID | Factory | Class | Current → target | Family | Params (default [range]) | Deps | Accept | Risk |
|---|---|---|---|---|---|---|---|---|
| L0.1 void-backdrop | `createVoidBackdrop` | **MAJ** | Violet gradient with a far-side glow → near-black violet void carrying the D8 wireframe | M01 + M02 | per D4/D8; glow ×0.15 [0.08–0.25] | L9.3 reveal; L0.3 | 0 additional draw calls; wireframe curves ≤ 10; peak wireframe luminance ≤ 0.4 × faint; not on layer 11; unchanged under reduced motion | Wireframe may alias at DPR 1 (mitigated by `fwidth`); may read as a grid if the pole tilt is too small |
| L0.2 far-starfield | `createFarStarfield` | MIN | Naturalistic coloured stars → sparse cool pinpoints | M02-adjacent | magenta share 10% → 0 [P]; tints starWhite 85% / `cyberLavender` 15%; brightness gain ×0.55 [0.4–0.7]; twinkle amplitude ×0.5 | — | Shell count and point counts unchanged [G: 3000/1900/1100; low 1]; peak index ≤ 0.04 | Too dim makes the parallax unreadable |
| L0.3 nebula-veils | `createNebulaVeils` | MIN | Magenta and teal clouds → near-invisible violet depth veils | M01 | peak α 0.035 [0.02–0.05]; colours `cyberVoidViolet`/`cyberWire` | L0.1 | 3 veils, positions unchanged; off on low [G]; index ≤ 0.03 | Can wash out the wireframe if α is raised |
| L0.4 shooting-star | `createShootingStar` | MIN | White-cyan streak → hairline lavender signal trace | M06 | head `cyberLavender`, tail `cyberWire`; emission glow × 0.8 [0.5–1.0]; half-width unchanged | L9.1 | Timing 20–40 s / 1.1 s unchanged; none under reduced motion [G] | Lavender too close to rings → keep it on the background only |

#### L1 Atmosphere

| Code / ID | Factory | Class | Current → target | Family | Params | Deps | Accept | Risk |
|---|---|---|---|---|---|---|---|---|
| L1.1 disc-dust | — (removed) | KEEP (absent) | Stays removed | — | — | — | Not registered and not drawn [G] | — |
| L1.2 galaxy-fog | `createGalaxyFog` | MIN | Broad violet haze → faint radial depth gradient | M01 | uOpacity 0.1 [0.05–0.15]; colour `cyberVoidViolet` mixed 30% with `cyberViolet` | — | Density profile unchanged [G]; zero inside the centre [G]; index ≤ 0.04 | Losing the depth cue between disc and void |
| L1.3 ambient-glow | lights + floor | MIN | Lit floor ring → M03 substrate with derived polar contours (D10) | M03 | contour α 0.06 [0.03–0.1]; floor `cyberSurface`; light levels unchanged [G] | L2.x, L3.1 | Floor geometry unchanged; contours only at existing radii and angles; not on layer 11 | Contours doubling the rings if α is too high |
| L1.4 rim-glow (arch) | `createRimGlow` | MIN | Carved obsidian with a steel edge line → same carved body in M03 dark, with a single `cyberViolet` contour line | M03 | body `archBody` kept; sheen ×0.5 [P]; line colour `archEdgeLine` → `cyberViolet` (**O4**); line level 0.45 [G] → 0.5 [0.35–0.6] | L9.1 | Profile and height 0.11 unchanged [G]; only the line on layer 11 [G]; gold tier hover tint unchanged [G]; no hue travel [G] | Reverses the owner's "steel" choice (O4) |

#### L2 Ground

| Code / ID | Factory | Class | Current → target | Family | Params | Deps | Accept | Risk |
|---|---|---|---|---|---|---|---|---|
| L2.1 tier-plate | `createTierPlate` | MIN | Invisible at rest; gold outline and 0.03 wash when lit → same, with the wash replaced by a 1 px face scan (or removed, O3) | M03 | outline width and α unchanged [G]; scan α ≤ 0.03 [0–0.03] | L5.4 | Draws nothing at rest [G]; still pickable [G]; idle/hover/focus/dim distinct | The unused sweep and sheen clocks are left untouched (out of scope) |
| L2.2 meander-border | `createMeanderBorder` | MIN | Gold Greek-key strips → `cyberViolet` key-edge contour | M03 | α 0.5 rest / 0.9 lit [0.35–1.0]; dim ×0.65 [G] | — | Strip geometry and UVs unchanged; per-wedge states unchanged | Too faint loses the tier boundaries |
| L2.3 sigil-ring | `createSigilRing` | MIN | Ivory and gold engraved bezel → lavender hairline graduations; glyphs stay ivory/gold → neon | M03 (bezel), M05 (glyphs) | ticks α 0.5 [0.35–0.7]; rims 1 px `cyberViolet` | L5.4 | Tick spacing unchanged [G]; glyph placement unchanged [G]; ignite 0.25 s [G]; only ignited glyphs bloom [G] | — |
| L2.4 tier-label | DOM overlay | MIN | Serif numeral → mono numeral; clipped-corner chip with brackets | M07 | per D11 | L2.3 | Anchor r 482 unchanged [G]; ≥ 11 px; focus ring; lift 3 px | Mono numeral widens chips and worsens the crowding of gem 0A (open from ticket 20) |
| L2.5 notes-wedge-label | DOM overlay | MIN | Papyrus chip → papyrus chip with an M07 frame | M07 | papyrus tokens kept [G] | — | Disabled; anchor r 545 [G] | — |

#### L3 Rings

| Code / ID | Factory | Class | Current → target | Family | Params | Deps | Accept | Risk |
|---|---|---|---|---|---|---|---|---|
| L3.1 authority-rings | `createAuthorityRings` | **MAJ** | 1 px ivory lines → weighted lavender vector lines with a halo (D9) | M03 | D9 table | L1.3 | Radii 160/280/360 unchanged; 3 distinct weights; never on layer 11; ×0.3 under focus [G] | The fat-line addon's size in the single-file build; draw calls +1 for the halo |
| L3.2 orbit-halos | `createOrbitHalos` | MIN | Violet dots with sparkle → lavender instrument dots | M03 | colour `cyberLavender`; α 0.6 → 0.4 [0.3–0.5]; sparkle share 6% → 3% [P] | L1.4 | Dot counts 360/150 and radii 492/540 unchanged [G]; creep rates unchanged [G] | — |
| L3.3 centre-boundary | `createCentreBoundary` | MIN | Ivory hairline → lavender 1 px line with a faint halo | M03 | D9 | L3.4 | Radius 70 unchanged; luminance < the r 160 ring | — |
| L3.4 galaxy-centre | `createGalaxyCentre` | KEEP | Empty mount | — | — | — | 0 draw calls; mount name and reserved radius unchanged [G] | — |

#### L4 Constellations

| Code / ID | Factory | Class | Current → target | Family | Params | Deps | Accept | Risk |
|---|---|---|---|---|---|---|---|---|
| L4.1 cluster-cartouche | `createClusterCartouche` | **MAJ** | Opaque rose/garnet cut gem with pale edges → holographic obsidian (D7) | M04 | D6/D7 | L5.3, the L8.4 legend icons, L9.1 | Geometry fingerprint unchanged; front α < 1; edge hue within ±6° of face hue; no white; only edges bloom; lit:unlit edge ratio ≥ 2.5; draw calls ≤ 2 | Sorting artefacts under a steep camera; legend icon renderer must draw both passes; O1 |
| L4.2 constellation-arc | `createConstellationArc` | MIN | Violet tinted sectors → thin `cyberViolet` band outline plus a near-invisible fill | M03 | fill α 0.11 → 0.03 at rest [0–0.05]; outline α 0.25 [0.15–0.4]; focused fill 0.6 → 0.18 with outline 0.9 | L7.3 | Band geometry unchanged [G]; focused band is the brightest band | Outline density at the rim; fill removal hides cluster grouping |

#### L5 Kinds

| Code / ID | Factory | Class | Current → target | Family | Params | Deps | Accept | Risk |
|---|---|---|---|---|---|---|---|---|
| L5.1 tool-star | `createToolStar` | MIN | Green octahedra with neon edges → same, with a darker face, a crisper edge and the D12 index | M05 | face α implemented 0.55 [0.4–0.75]; edge width 1.0 px `fwidth` [0.75–1.4]; pillar width unchanged | L6.1–L6.5 | Instanced, 1 mesh [G]; forms table ordering kept; index per D12 | Changes five L6 assets at once |
| L5.2 need-glyph | `createNeedGlyph` | MIN | Blue ankh → same; body ×0.12 [G] → ×0.08; edge crisper | M05 | body ×0.08 [0.05–0.12]; edge 1.0 px | — | Silhouette test passes (hole survives) [G]; served fill unchanged | — |
| L5.3 cluster-icon | wraps L4.1 | **MAJ** (inherited) | Inherits D7 | M04 | — | L4.1, L8.4 | Legend icon shows both passes | — |
| L5.4 tier-icon | L2.1 + L2.3 glyphs | MIN (inherited) | Inherits L2.1/L2.3; glyph size raised from 0.5 → 0.6 for legibility in the legend (**O7**) | M03/M05 | — | L2.1, L2.3 | Shows active gold at rest [G] | Legend faint-icon item stays open if O7 is declined |
| L5.5 free-note | `createFreeNote` | MIN | Papyrus scroll → same; edge crisper; sheen ×0.6 | M05 | — | — | Bob 0.03 / 3.2 s unchanged [G] | — |

#### L6 Statuses

| Code / ID | Factory | Class | Current → target | Family | Params | Deps | Accept | Risk |
|---|---|---|---|---|---|---|---|---|
| L6.1 implemented | `createToolStar` | MIN | Per D12 rank 2 | M05 | index 1.00 | L5.1 | Glow core kept | — |
| L6.2 raised | `createToolStar` | MIN | Pillar as a hairline signal path | M05/M06 | pillar α ×0.8 [0.6–1.0] | L5.1 | Lift 0.26 [G] | — |
| L6.3 catalogued | `createToolStar` | MIN | Muted green glass, index 0.25 | M05 | — | L5.1 | Scale 0.5625 [G] | Too dim merges it with faint |
| L6.4 faint | `createToolStar` | MIN | Index 0.12 | M05 | — | L5.1 | Scale 0.45, α 0.4 [G] | — |
| L6.5 retired | `createToolStar` | MIN | Desaturated split crystal with the strike; index 0.22 | M05 | strike colour unchanged [G] | L5.1 | Strike stays off layer 11 [G] | — |
| L6.6 in-attention | `createLiveness` | MIN | Brackets: edge sharpened, index 1.05 | M05 | arm and width unchanged [G] | — | Pulse 1.2 s [G]; gate [G] | — |
| L6.7 active | `createLiveness` | MIN | Ring: index 1.05; running head kept | M05 | — | — | Precession 2 s [G] | — |
| L6.8 idle | `createLiveness` | MIN | Soft additive disc; index 0.30 | M05 | α 0.7·k → 0.55·k [0.4–0.7] | — | Breath 6 s [G] | Too faint loses idle against the faint stars |

#### L7 Cross-references

| Code / ID | Factory | Class | Current → target | Family | Params | Deps | Accept | Risk |
|---|---|---|---|---|---|---|---|---|
| L7.1 serve-arcs | `createServeArcs` | MIN | Violet glow ribbons → thinner signal paths | M06 | width 0.014 [G] → 0.011 [0.009–0.014]; soft 1.2 → 0.8 [0.6–1.2]; α 0.55 [G] | — | Paths and rules unchanged [G] | Violet close to the structure family → keep ribbons additive and brighter than rings |
| L7.2 focus-beams | `createFocusBeams` | MIN | One-hop cyan and two-hop magenta → same colours, tighter core | M06 | one-hop width 0.04 → 0.03 [0.025–0.04]; two-hop 0.022 → 0.016 [0.012–0.022]; soft −30% | — | One-hop index > two-hop [G]; grow 2.2/s [G] | — |
| L7.3 constellation-ribbons | `createConstellationRibbons` | MIN | Busy violet ribbons → thinner, lower rest α | M06 | rest α 0.09 → 0.06 [0.04–0.09]; soft 2.2 → 1.4 | L4.2 | Width formula unchanged [G]; lit α 0.6 [G] | Addresses issue 19 item 5 (busy ribbons under a tier focus) without changing the rules |

#### L8 Interaction overlays

| Code / ID | Factory | Class | Current → target | Family | Params | Deps | Accept | Risk |
|---|---|---|---|---|---|---|---|---|
| L8.1 hover-reticle | `createHoverReticle` | MIN | Brackets at 1.6 px → 1.25 px crisp brackets | M08 | line 1.25 px [1.0–1.6] × DPR | — | Half-box sizes [G]; snap 120 ms [G]; screen-space [G] | — |
| L8.2 focus-halo | `createFocusHalo` | MIN | Ivory segmented ring with cyan key ticks → `cyberText` ring with cyan ticks | M08 | ring width unchanged [G] | — | Radii by kind [G]; turn 0.18 rad/s [G]; off layer 11 [G] | — |
| L8.3 hover-card | DOM | MIN | Neon glass card → M07 instrument card with true swatches | M07 | D11 | — | role tooltip [G]; max width 280 [G] | — |
| L8.4 legend | DOM + icon renderer | MIN | Glass legend → M07; icons render both gem passes; swatches true | M07 | D11 | L5.3, L5.4 | Entries, isolate and keys unchanged [G]; one shared WebGL context [G] | Icons always render dark [G], which now matches by design |
| L8.5 controls | DOM | MIN | Glass keys → M07 clipped keys | M07 | D11 | — | aria-pressed, focus kept across re-render [G] | 1024–1279 px two-row wrap (open from ticket 20) |
| L8.6 galaxy-word | DOM | MIN | Neon display word → same face (O6); dark roles in both themes | M07 | text-shadow glow ×0.6 | — | Crossfade timing [G] | — |
| L8.7 hint | DOM | MIN | Muted uppercase → `cyberTextMute` mono | M07 | — | — | Disappears after the first interaction [G] | Overlaps T3 (open, inherited) |
| L8.8 panel-header | DOM (layout chrome) | KEEP | Follows the page theme | — | — | — | Unchanged | — |

#### L9 Effects and motion

| Code / ID | Factory | Class | Current → target | Family | Params | Deps | Accept | Risk |
|---|---|---|---|---|---|---|---|---|
| L9.1 selective-bloom | `LayerBloomEffect` | MIN | Soft wide bloom → tight, weaker bloom | — | D13 | all bloom members | Source mask is layer 11 only [G]; L4.1 faces absent from the source | Gems dull on the low tier (by design) |
| L9.2 scanline-grade | `ScanlineGradeEffect` | MIN | Fringe and scan reduced | — | D13 | — | Static (no time term) [G] | — |
| L9.3 reveal-sequence | timeline | KEEP | — | — | — | L0.1 wireframe fades with the void | 1.5–2.5 s, phase order [G] | — |
| L9.4 camera-flight | motion | KEEP | — | — | — | — | 700 ms easeOutExpo [G] | — |
| L9.5 idle-drift | motion | KEEP | — | — | — | — | 20 s / 0.5°/s [G] | — |

Totals over the 47 registered entries: **MAJ** 4 (L0.1, L3.1, L4.1, L5.3 inherited). **MIN** 38. **KEEP** 5 (L3.4, L8.8, L9.3, L9.4, L9.5). L1.1 is listed for completeness but is not registered.

### D15. Versioning and approval

- Each changed asset bumps its `version` (L4.1 → v3, L3.1 → v2, and so on) and goes to `in review`. Only the owner sets `approved` [G].
- The meta prototype draws a grey stand-in for anything that is not approved at its current version [G]. Agents preview real looks only through the test-only `build-meta --approve <ids>` build [G].
- An entry that `carries` other assets (L5.1 carries L6.1–L6.5) is drawn real only when all of them are approved [G]. So the L5/L6 restyle is reviewed as one batch.
- The DOM overlays and effects bump their `defineOverlay` / `defineEffect` versions [G].
- When everything is approved, the work is released as **Jarvis layout v2** through `layout/build.mjs --release` [G]. v1 stays byte-identical, and `VERSIONS.md` gets a row.

### D16. Design-loop routing

- The brief is the direction (stage 1). It is recorded in the shared look and in this spec, not in `DESIGN.md`, because the Obelisk tokens in `DESIGN.md` govern the real Jarvis, not this prototype (see O8).
- Impeccable owns the critique and audit calls, because the panel already exists.
- The HUD restyle (L2.4, L2.5, L8.3–L8.7) goes through the design loop with a pass record. That closes the gap ticket 15 left.
- The 3D assets are judged on their asset pages and in the meta prototype with Playwright captures [G]. They have no Figma stage. The scene is 3D and the Figma blueprint covers only 2D overlays and `3D_STAGE` frames.

### D17. Implementation sequence

Each step ends with the asset pages and the relevant `check-meta-NN` script passing, captures written, and the assets left at `in review`. Steps 2 to 9 are independent once step 1 lands, except where a step depends on another (noted in brackets).

1. **Baseline (blocking everything).** Add the look-report and geometry-fingerprint probes to the hook. Record the baseline fingerprints, look reports, total panel draw calls, `renderer.info.memory`, and a GPU frame-time baseline (check-meta-17 section 6 on the owner's machine). Write the baseline captures at the cameras and states of the visual evaluation protocol (Testing Decisions). No visual change.
2. **Tokens and material families.** The `cyber*` palette group in both themes, `look.materials` M01–M08, the shared GLSL chunks (fwidth line, Fresnel, facet edge, wireframe curve), the `sceneTheme` rule, and direction-test additions. No visual change until assets adopt them.
3. **Environment.** L0.1 wireframe and void, then L0.2, L0.3, L0.4, L1.2. [2]
4. **Vector structure.** L3.1, L3.3 (fat lines), then L3.2, L1.3 floor, L2.2, L2.3 bezel, L1.4 line. [2]
5. **Cluster gems.** L4.1 M04, then the L5.3 legend icon. [2]
6. **Constellation bands.** L4.2. [4, for the line weight balance]
7. **Semantic glyphs and states.** L5.1 with L6.1–L6.5 as one batch, then L5.2, L5.5, L6.6–L6.8. [2]
8. **Relations and targeting.** L7.1–L7.3, L8.1, L8.2. [7, for the luminance balance]
9. **HUD.** L2.4, L2.5, L8.3–L8.7 through the design loop. [2]
10. **Post.** L9.1, L9.2 tuning. [3–8, because the bloom balance needs the members final]
11. **Composition pass.** Meta prototype with everything approved. Luminance hierarchy check (D12) on the composed panel. Light and dark. High and low tier.
12. **Layout v2.** Build, `check-layout --meta` at 1440 and 1024, release v2, capture `layout-v2/`.

### D18. Performance requirements

The baseline comes from step 1, on the owner's real GPU. The existing GPU check (check-meta-17 section 6) is the instrument. Headless SwiftShader runs at about 10 fps and is **not** valid for performance [G].

- **Frame time:** interval p50 ≤ 1.05 × 16.7 ms and p95 ≤ 2 × 16.7 ms [G], **and** p95 no worse than the baseline by more than 10% [P, 5–15%] at the 808 × 640 region, DPR 1 and DPR 2.
- **Draw calls:** the total for the composed panel at rest is ≤ baseline + 4 [P]. The expected additions are the gem back pass (+1), the ring halo (+1) and the centre-boundary halo (+1). Each asset's `budget.calls` is updated to its measured value and asserted on its asset page [G].
- **GPU memory:** `renderer.info.memory.textures` is unchanged (no new textures). `geometries` ≤ baseline + 3.
- **Shader cost:** the L0.1 fragment shader may evaluate at most 10 curves per fragment, with no loops over data. No new full-screen pass.
- **Overdraw:** the count of full-view transparent layers is unchanged (D13).
- **Interaction:** hover pick to reticle visible ≤ 1 frame after the pointer event at rest [G behaviour]. Flight timing unchanged.
- **Viewports:** 1440 × 900 and 1024 × 768 layouts, plus the meta page at 720 × 720. All checks pass at DPR 1 and 2.
- **Auto tier fallback** (90 of 180 intervals over 50 ms) is unchanged [G].

### D19. Open decisions requiring owner approval

The agent implements the **recommended** option unless the owner rules otherwise. Each item is recorded so that nothing reverses an earlier ruling silently.

| ID | Conflict | Earlier ruling | Brief says | Recommendation |
|---|---|---|---|---|
| O1 | Gem material | L4.1 v2 approved 2026-12-04: **opaque** gem, edges not on the bloom layer | Semi-transparent obsidian, colour-matched glowing edges, restrained bloom | Adopt D7 as L4.1 v3 (brief supersedes; owner re-approves) |
| O2 | Gold and ivory in the structure | Parent spec: antique structure register (ivory rings, gold meander and bezel) | Cyberspace vector language; palette has no gold | D5: gold only for tier identity; structure goes lavender/violet |
| O3 | L2.1 lit wash | "No colour surface"; wash cut to 0.03; the owner may rule it out (issue 19) | "Dark, semi-transparent surface materials" for the platform | Remove the wash; keep the gold outline; substrate role goes to the L1.3 floor (D10) |
| O4 | Rim arch line colour | L1.4 v2: steel edge line, no glow, no hue travel | "Controlled edge glow", violet/cyan illumination | Single-hue `cyberViolet` line, same level, no hue travel |
| O5 | Light theme scene | Light theme is "the panel at dusk" (lifted void, bronze engraving) | Panel stays a dark cyberspace in both themes | Scene renders dark values in both themes (D11) |
| O6 | Display and numeral fonts | Unbounded galaxy word; Marcellus numeral (unbundled) | Monospaced technical typography | Mono numeral; keep Unbounded for the galaxy word |
| O7 | Tier icon legibility in the legend | Open from issue 19 | — | Glyph size 0.5 → 0.6 inside L5.4 (no geometry change to scene assets) |
| O8 | ADR 0005 | Jarvis wears the Obelisk tokens and rejects the reference violet | Violet-dominant cyberspace | Prototype only; a superseding ADR is required before the 3D panel enters the real Jarvis. Not blocking. |
| O9 | Reference images | — | Five references are "provided" | They are not in the repository. The owner commits them to the effort folder (`references/01…05`) before the step 11 composition judgement |
| O10 | Target hardware for the performance baseline | — | "Consider target hardware" | The owner's machine and GPU, named in the step 1 baseline record |

---

## Testing Decisions

### What a good test is here

- It tests **observable facts through the existing seam**: the scene-graph hook in the built pages (`window.metaPanel` on the meta page and layout, `window.assetPage` on asset pages) and the Node tests on the look and registry. It never tests pixels or snapshot diffs [G, parent spec, design loop]. Captures are for the owner's eyes only.
- It asserts **what the spec promises**: inventory frozen, geometry unchanged, luminance ordering, edge hue rule, bloom membership, timing unchanged. It does not assert how a shader is written.
- It is deterministic. Reduced-motion rest state [G], seeded randomness [G], and the reveal clock rather than the wall clock [G].

### The one seam, extended

Each asset handle's existing `group.userData.probe()` grows two read-only fields. The hook exposes them per asset code.

```ts
// Proposed shape: the decision-rich part only.
type LookReport = {
  family: 'M01' | 'M02' | 'M03' | 'M04' | 'M05' | 'M06' | 'M07' | 'M08';
  passes: Array<{
    side: 'front' | 'back' | 'double';
    blending: 'normal' | 'additive';
    transparent: boolean; opacity: number;       // max effective alpha at rest
    depthTest: boolean; depthWrite: boolean; renderOrder: number;
    bloom: 'none' | 'all' | 'partial';           // layer 11 / bloomSource
    lineWidthPx?: number;                        // fat lines and fwidth edges
  }>;
  colours: Record<string, string>;               // resolved hex per role: face, edge, interior...
  peakIndex: number;                             // D12 luminance index at rest
  linePath?: 'fat' | 'basic';                    // D9 fallback visibility
};
type GeometryFingerprint = string;               // hash of positions, index, instance matrices at rest
```

### Global acceptance criteria (every asset)

- **AC-G1 Inventory.** The registry has the same 47 codes, ids, names, layers and `drawnBy` values as the baseline. The registry test pins the list.
- **AC-G2 Geometry.** Each asset's geometry fingerprint at rest equals the baseline. For the allowed second passes (D1), the pass's geometry hash equals the host's.
- **AC-G3 Semantics.** The existing legend-match, liveness-gate, lit-cluster, served-need, neighbourhood and ribbon tests pass unchanged.
- **AC-G4 Interaction.** check-meta 04–18 pass at 1440 and 1024, inside layout v2 as well [G].
- **AC-G5 Motion.** The reduced-motion motion signature of every asset equals the baseline [G].
- **AC-G6 Colour plumbing.** No colour literal outside the shared look [G]. New keys exist in both themes and in `PALETTE_GROUPS` [G]. ADR 0005 ΔE rules hold [G].

### Redesign-specific assertions

- **Luminance order (D12).** On the composed panel at rest, the look reports' `peakIndex` values follow rank 1 > 2 > 3 > 4 > 5 > 6 > 7. Each value lies in its range. The wireframe is ≤ 0.4 × faint.
- **Gem (D7).** L4.1 reports two passes (back: depthWrite false; front: depthWrite true, front opacity < 1). Edge hue is within ±6° of face hue in OKLCH, edge chroma ≥ 0.8 × face. No gem colour role has chroma < 0.04. Bloom is `partial`, and the bloom source contains edges only (the bloom probe's source draw for L4.1 has faces masked). The lit:unlit edge luminance is ≥ 2.5. At the polar extremes 0.18 and 1.2, no two gems' screen boxes overlap.
- **Environment (D8).** L0.1 reports 0 additional draw calls, ≤ 10 curves and no layer 11. With the panel hidden through a test-only fragment, sampling the L0.1 render target at fixed directions returns luminance ≤ the cap. This is a measured value from the probe's own render, not a screenshot comparison.
- **Lines (D9).** L3.1 reports `linePath: 'fat'` (or `'basic'` with the fallback noted) and three distinct core widths in strictly decreasing order outward. Radii are unchanged (check-meta-08 [G]).
- **Bloom membership (D13).** check-meta-17's mask test is extended: no L0.1–L0.3, L1.2, L1.3, L2.x (except ignited L2.3 glyphs), L3.x, L4.2 or L8.x object is on layer 11. L4.1 is `partial`.
- **Themes (D11).** On the meta page in the light theme, every WebGL asset's resolved `colours` equal its dark-theme ones. All in-panel DOM except L8.8 reports dark roles in both themes.
- **HUD.** check-meta-15 and check-meta-16 pass [G]: text ≥ 11 px, controls, isolate and keys. A new assertion: the legend and hover-card swatch roles resolve to the scene tokens (D11).
- **Performance (D18).** check-meta-17 section 6 on the owner's GPU against the baseline file, plus the draw-call and memory comparisons from the hook.

### Where the tests go

- New browser assertions go in a new numbered script, `check-meta-21.mjs`, following the convention that each ticket writes its own script. `check-meta.mjs` stays untouched.
- Node-side token and material checks extend the existing look and direction tests.
- The baseline file (fingerprints, look reports, draw calls, memory, frame times) is written once in step 1 and committed beside the captures.

### Prior art

- `registry.test.ts`: pinned registry list.
- `look.test.ts`: colour literals only in the look; identical keys in both themes.
- `direction.test.ts`: ΔE rules from ADR 0005.
- `check-meta-08`: ring radii.
- `check-meta-17`: bloom source mask, frame budget and GPU relaunch.
- `check-meta-18`: measures on the reveal's own clock.
- `scripts/check.mjs`: per-asset draw-call budget, motion signature and dispose to baseline.
- `l5-need-glyph` silhouette test: silhouettes that must survive.

### Visual evaluation protocol (captures, for judging)

For each of the three levels, capture before (v1 baseline, from step 1) and after, at the same cameras, viewports, data state (`#state=mock`), seed, theme and reduced-motion rest:

1. **Asset level:** the existing asset-page states × views × {1440 × 900, 720 × 720} [G]. Each capture is also taken at DPR 2.
2. **Composed panel:** the meta page, dark and light × high and low × {rest, focus-tool, focus-tier with legend, hover-gem, hover-star, Dim, Hide} at 1440 × 900, DPR 1 and 2.
3. **Integrated layout:** `layout-v2/{dark,light}--{1440,1024}[--centre].png` [G], beside `layout-v1/`.

These representative captures are required: the default view; a close-up of a lit and an unlit gem (top, rim and side presets); the authority and structural layers alone ("form alone" greyscale captures [G] repeated); a tool and need line-up; each liveness state; focused and hovered objects; relations under tool, need and cluster focus; light vs dark; and the full layout.

The owner judges the after captures side by side with the before captures and with the five reference images (O9). Impeccable critique and audit findings go into a design-loop pass record for the HUD (D16).

---

## Out of Scope

- New assets, registry identities, meshes, particle systems, textures, glyph families, panels, readouts, waveforms or targeting components.
- Any change to geometry, placement, layout maths, radii, silhouettes or data-driven sizes.
- Any change to state rules, the liveness gate, the lit-cluster rule, neighbourhood rules, the legend matching logic or the interaction model.
- New animations or motion behaviours, or any change to timing.
- The rest of the Jarvis layout (navigation, focus panel, stack findings, usage, skills catalogue, brain observatory) and the panel header chrome.
- The Galaxy Centre centrepiece (still a separate, later asset).
- The open items from tickets 19 and 20 that this spec does not touch: the hint overlapping T3; the open legend covering T6/T7; Escape clearing both focus and isolation; legend hover hiding the reticle; L7 edges not following the isolate; the 1024–1279 px control wrap; fragment vs query; the edits to `check-meta.mjs`; the unused clocks in the L2.1 factory; the stale L5.4 label. Where this redesign makes one of them worse, the composition pass (step 11) reports it.
- Retiring unused palette keys.
- WebGPU, React Three Fiber in the panel, and any change to the build tool.
- Carrying the 3D panel into the real Jarvis (ADR 0005, O8).
- Modifying the original prototype or layout v1.

## Further Notes

- **Shared factories multiply changes.** A change to `createToolStar` changes six registry entries (L5.1 and L6.1–L6.5). L4.1 drives L5.3, L2.1 and L2.3 drive L5.4, and `createLiveness` drives L6.6–L6.8. Review batches follow the factories, not the codes.
- **L5.3 icons in the legend** are drawn by one shared offscreen renderer. The two-pass gem must work there, without the composer, and render dark [G].
- **Line addon in the single-file build.** `LineMaterial` and `LineSegments2` come from three's `addons/lines`. They must resolve through the same three alias in the Rolldown IIFE build as the core library, or the material classes will not match. D9 defines the fallback.
- **The reveal** fades the wireframe with the void (`uReveal`) [G]. The wireframe must not appear before the void.
- **"No colour surface"** (an owner ruling recorded in project memory, not in the parent spec) is honoured throughout. M03 surfaces have α ≤ 0.06 and carry no hue beyond `cyberSurface`.
- **The brief's role section** asks for a specification that an implementing agent can execute without reinterpreting the art direction. Wherever a value is still an artistic preference, it has a bounded range; wherever it conflicts with a ruling, it is in D19.
- **Suggested ticket split** follows D17: one ticket per step, numbered from 21 in this effort's `issues/`.
