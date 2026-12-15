# Prompt: holographic galaxy panel mock-up

Paste everything below the line into the Claude design agent.

---

## Task

Render a high-fidelity mock-up of the **holographic galaxy panel**: a visual redesign of the Jarvis Network Panel in the language of Rez Infinite. Draw on its wireframe-of-light look: luminous edges on black, translucent surfaces, particle-built forms, and edges that pulse in time with a beat. Take the language, not the game's models, characters or levels.

Work only in `.scratch/holographic-galaxy-panel/`. Treat `.scratch/jarvis-network-panel-design/` as read-only reference. Do not edit, move or rebuild anything in it. Write no spec, ticket or issue. The deliverable is the mock-up.

**Dark mode only.** Design, render and capture only the dark theme. Leave the light theme out: no light variants, no light-theme colour roles, no theme toggle in the mock-up.

## The rule: one attribute per asset type

For each asset type, change **only its most visible visual attribute**, by changing the **fewest properties of its basic primitive**. Every asset is built on a primitive: a points batch, a line or edge set, a translucent hull, a ring or a plane. That primitive should become its REZ equivalent through one of these three moves, or two of them at most:

1. **Increased luminescence**: raise emission and bloom share, push the hottest values towards white-hot, and keep the black void black.
2. **Transparent surfaces**: lower the face alpha, add a Fresnel rim, and use additive blending with no depth write, so forms read as glass made of light.
3. **Vibrating edges**: a small, fast oscillation of edge brightness or width (a few px at most, synced to one shared pulse clock), never a displacement that changes the layout.

Do not change layout, positions, sizes, counts, orbit radii, labels, interaction or the asset inventory. If a change needs new geometry, it is out of scope.

## Ground truth: what already works

- **L3.4 galaxy-centre sphere** (`prototype/src/assets/l3-galaxy-centre/`): a seeded particle shell, halo and inner specks. It is already REZ-native, and it is the luminance and particle reference for everything else.
- **L3.5 REZ bipyramid / tier pyramids** (`prototype/src/assets/l3-rez-bipyramid/`, `prototype/src/meta/tier-pyramids.ts`, look in `prototype/src/look/assets/l3-rez-bipyramid.ts`): particle-sampled faces, Fresnel, a travelling emissive band, a hot threshold and additive blending. Its look params (`face.alpha`, `face.fresnel`, `face.emission`, `face.shimmer`, `band.*`, `hotThreshold`) are the vocabulary. Express every other asset's change in the same terms.

Match these two. Do not redesign them. Only bring the others up to their level.

## Hero asset: the obsidian crystals (L4.1 cluster-cartouche, L5.3 cluster-icon)

Design these with the most care. Source: `prototype/src/assets/kit/crystal.ts` (MASTER_CRYSTAL: a 13-point convex hull, back and front translucent passes, vector edge lines, a glint along one edge) and `prototype/src/look/assets/l4-cluster-cartouche.ts`.

Keep the master crystal's shape, its lit and unlit sizes, the far-side edge fade and the v7 rule that unlit crystals rest at their legend-highlighted brightness. Change only the material:

- **Glass**: translucent and glass-like. The interior is a dark obsidian violet, close to clear at the facet centres, with the Fresnel rim carrying the colour. Facets stay flat-shaded and sharp. You should be able to see the far-side edges through the glass.
- **Laser edges**: the hull edges become thin, saturated laser lines with a hot white core and a narrow coloured bloom. They vibrate on the shared pulse. The glint becomes a laser pulse running along the edge.
- **Holographic vibrancy**: a faint chromatic shift across the facets as the view angle changes (violet to cyan to magenta, kept low), plus a slow scanline drifting up through the glass.
- **Lit and unlit**: the lit crystal is laser-bright and joins the bloom. The unlit one is the same glass with its edges dimmed, not desaturated into grey. Keep the existing contrast rule: the unlit edge has no more than a third of the lit edge's luminance.
- **No white dots** (the owner's standing request).

Render the crystal at 1×, 2× and 4× close-ups, lit and unlit, on the dark theme.

## Every other asset: one line each

Keep every asset in the registry (`prototype/src/registry.ts`, `ASSETS`), including the removed ones still listed there, which stay removed. For each, apply its one move:

| Code | Asset | Primitive | Move |
|---|---|---|---|
| L0.1 | void-backdrop | plane | deeper black, faint vignette only |
| L0.4 | shooting-star | line + head point | luminescence: white-hot head, longer additive tail |
| L1.3 | ambient-glow | sprite | luminescence: lower and tighter, so the void stays black |
| L1.4 | rim-glow | ring sprite | vibrating edge on the pulse |
| L2.1 | tier-plate | plane | transparency: near-clear glass with a Fresnel rim |
| L2.2 | meander-border | line set | luminescence: a laser line with a hot core |
| L2.3 | sigil-ring | ring lines | vibrating edges |
| L3.1 | authority-rings | rings | luminescence along a travelling band, like the pyramid band |
| L3.2 | orbit-halos | rings | transparency: thinner, additive |
| L3.4 | galaxy-centre | points | unchanged (reference) |
| L3.5 | tier pyramids | points | unchanged (reference) |
| L4.1 / L5.3 | crystals | hull + edges | see the hero section |
| L4.2 | constellation-arc | line | vibrating edge |
| L5.1 | tool-star | point sprite | luminescence: hot core, cross flare |
| L5.2, L5.4, L5.5 | need-glyph, tier-icon, free-note | line glyphs | luminescence: laser stroke |
| L6.1–L6.8 | status states | modifiers | keep each state's hue, map its weight to the emission level |
| L7.1, L7.2 | serve-arcs, focus-beams | lines | luminescence plus a pulse travelling along the line |
| L8.1, L8.2 | hover-reticle, focus-halo | rings | vibrating edges |
| L8.3–L8.8 | DOM overlays | HTML/CSS | transparency: glass panels with a 1 px luminous border; type unchanged |
| L9.1 | selective-bloom | pass | raise strength, keep the threshold so only light sources bloom |
| L9.2 | scanline-grade | pass | the source of the shared scanline and pulse |
| L9.3–L9.7 | motion and light | passes | unchanged |

## Output

In `.scratch/holographic-galaxy-panel/`:

- `index.html`: a self-contained mock-up of the full panel at 1440 × 900 on the dark theme, at rest, with one cluster focused. Use three.js, built from the prototype's primitives, either copied or imported read-only.
- `crystal.html`: the hero crystal close-ups.
- `compare.png`: the current panel (`.scratch/jarvis-network-panel-design/design-loop/pass-4-rest-1440-dark.png`) side by side with the mock-up at the same framing.
- `changes.md`: one line per asset, giving the attribute changed, the old value, the new value, and the look param it maps to. Every new value must be expressible as a change to an existing look param, so it can later move into the prototype's `src/look/assets/*.ts`.

Keep it simple. Prefer changes to uniforms and params over new shaders, and new shaders over new geometry. Honour `prefers-reduced-motion`: with reduced motion, edges hold at their mean brightness and nothing vibrates.
