# Spec: Galaxy Centre and Network Panel, a layered 3D asset set for Jarvis

Status: ready-for-agent
Parent effort: [Agentic OS observability increment](../agentic-os-observability/map.md), [Jarvis spec](../agentic-os-observability/spec-jarvis.md)
Follow-on spec: [Retro-futuristic vector cyberspace redesign](specs/retro-futuristic-cyberspace-redesign.md) (revision 3, with the S0 direction frame as its design authority) redraws every asset below in a new visual language on the same map, and removes L0.2, L0.3, L1.2 and L7.3.
Source prototype: `jarvis-layout.prototype.html` in the observability effort's prototype folder. It is a frozen wireframe and is never edited.

This is a separate design workflow for one region of the Jarvis layout prototype: the network panel, the centre region that draws the Knowledge Visualizer, and the empty slot at its centre. It produces a set of 3D assets, one prototype for each, a meta prototype that composes them all, and then a new version of the Jarvis layout prototype with the meta prototype folded in.

Vocabulary follows `GLOSSARY.md`. A **galaxy** is a tier as the Knowledge Visualizer draws it, a **constellation** is a cluster, and a **star** is a tool. Needs and free notes keep their own names. This spec adds four working terms of its own, listed under Further Notes: **asset**, **layer**, **asset prototype** and **meta prototype**. It calls the empty slot at the centre of the radial the **Galaxy Centre**.

## Problem Statement

The network panel in the Jarvis layout prototype is already a three.js scene. It has plates per tier, cluster cells at the rim, stars that rise when implemented, cross-reference arcs, dotted orbit halos, tier labels, a hover card, a two-column legend, and controls for Catalogued (Dim or Hide), Legend and Reset. It reads as a flat, violet stone disc, not as a galaxy:

- The legend's kinds and statuses are drawn as small 2D glyphs. In the scene they differ mostly by colour and height. A partner cannot tell an active tool from an idle one, or a tool in attention from a retired one, at a glance or without colour.
- Nothing gives the panel depth, scale or atmosphere. It has no void behind the disc, no stars beyond it, no fog and no glow. It does not feel like looking into a galaxy.
- Tiers are a code and a short label. Nothing in the drawing makes them memorable.
- Dense constellations overlap on one plane, so crowded stars hide each other.
- The panel is mostly static. A focus flies the camera, and a reveal plays once. Little else responds to the partner.
- Every visual is built inline in one module, so it cannot be judged, approved or replaced one piece at a time.
- The middle of the radial, the hub, currently holds a recessed disc. The owner wants it kept free for a separate centrepiece asset that will be designed later.

The owner wants to redesign this panel deliberately. Each visual piece should become an asset that is prototyped on its own, judged, and approved before it is composed into the panel, and none of it should touch the existing prototype file.

## Solution

The network panel is rebuilt as a stack of **layers**, from the void at the back to the interaction overlays in front. Every visible thing in the panel, functional or decorative, is an **asset** that belongs to exactly one layer. The full asset list below gives each asset's properties.

Each asset is built as a framework-agnostic three.js factory. Each one has:

- its own **asset prototype**, an isolated preview page where it can be turned, lit, stepped through its states and judged;
- an approval record.

Once the assets are approved, a **meta prototype** composes every asset into the Galaxy Centre and Network Panel. It is a vanilla three.js scene that keeps every existing UI element of the network panel and leaves the centre empty. It is then integrated into a **new version** of the Jarvis layout prototype. The original file is left exactly as it is.

### Visual direction

The panel combines three registers:

- **Network elements are synthwave arcade.** Every kind and status in the legend gets a distinct 3D icon: crystalline or faceted forms with laser-sharp neon edges, emissive cores, and hard specular glints. The obsidian asset in the Obelisk R3F prototype is the reference for craft and lighting: glass plate, crystal cubes, bevelled neon edges and corner-bracket marks. These icons are more vivid and more saturated than that reference.
- **Structure and ornament are antique and minimal.** The panel's framing, its rings, its tier markers and its sigils draw on ancient Greek, Egyptian and Roman sources, kept minimal:
  - each tier is marked by both a Roman numeral (T0 is "N" for nulla, as the obelisk's numeral helper already does) and a zodiac sign;
  - the rings are engraved like an astrolabe bezel;
  - the wedge borders use a Greek-key meander;
  - the cluster tiles at the rim are cartouches.
- **The whole is a real galaxy.** The panel has a deep void with layered starfields, a disc of glowing dust and fog, soft bloom, and slow breathing light. Its mood is calm, glowing and ambient. The neon icons are the brightest things in the panel, and everything else recedes.

### Spatial rules

- Strictly organised and symmetric elements stay on one fixed plane at y = 0. These are tier wedges, wedge borders, guide rings, the zodiac and numeral ring, cluster cartouches at the rim, and the empty Galaxy Centre.
- Free, data-placed elements may leave the plane: stars, needs and free notes. Where elements crowd, each gets a small, bounded, deterministic spread in y, seeded by its id and scaled by how crowded its neighbourhood is. The same data always gives the same spread.
- The lift for implemented stars ("raised") and the y-spread add together, but the spread never moves a star out of its constellation's angular arc or radial band.
- Inside a reserved radius at the centre, nothing is rendered: no geometry, no label, no fog density and no picking target. The meta prototype exposes a mount point there for the future centrepiece.

### The wireframe rule

The Jarvis layout prototype is treated as a strict wireframe for this panel:

- No existing UI element of the network panel is removed. Each one is kept and may only change through the visual enhancements given here.
- New functional and decorative elements may be added.
- The existing elements are those listed under "Existing elements to preserve" in the asset list. Each is mapped to the asset that now draws it.

## User Stories

### Reading the network

1. As a partner, I want every node kind (tool, need, cluster, tier, free note) to have its own distinct 3D form, so that I can tell kinds apart by shape alone, without colour.
2. As a partner, I want every status (implemented, raised, catalogued, faint, retired, in attention, active, idle) to have its own distinct 3D treatment, so that a star's standing reads at a glance.
3. As a partner, I want the status treatment layered on the kind form, not replacing it, so that I can read both what a thing is and where it stands.
4. As a partner, I want an implemented star raised above the plane on a visible light pillar, so that the deployment stands out from the catalogue.
5. As a partner, I want catalogued stars drawn faint, as dim crystals with no glow, so that the catalogue stays visible without competing with the deployment.
6. As a partner, I want the Catalogued Hide control to still hide faint stars completely, except the focused one, so that the existing control keeps its meaning.
7. As a partner, I want a retired star drawn as a cracked, desaturated crystal with a struck laser line, so that retirement reads as an ending, not as a fault.
8. As a partner, I want a star in attention drawn with sharp, pulsing warning brackets, so that trouble draws my eye before anything else.
9. As a partner, I want an active star to have a fast orbiting laser ring, so that I can see it is running now.
10. As a partner, I want an idle star to have a slow, steady breathing glow, so that I can tell healthy-but-quiet from running.
11. As a partner, I want active, idle and attention shown only on implemented standing tools, so that the drawing never claims a liveness the glossary says cannot apply.
12. As a partner, I want a need drawn as a hollow form that fills with light when an implemented tool serves it, so that uncovered needs stand out.
13. As a partner, I want a free note drawn as its own small form in the notes wedge, so that notes are never mistaken for tools.
14. As a partner, I want each cluster drawn as a cartouche tile at the rim on the fixed plane, evenly spaced, so that the frame of the radial stays strict and symmetric.
15. As a partner, I want a cluster cartouche to light up when any of its tools is implemented, so that I can see which constellations have a foothold.

### Tiers as memorable places

16. As a partner, I want each tier wedge marked by its Roman numeral and its zodiac sign, so that each galaxy has an identity I can remember.
17. As a partner, I want T0 written "N", as the obelisk's numerals write it, so that Jarvis and the map agree.
18. As a partner, I want the tier sigils set on an engraved bezel ring on the plane, so that the tiers read like the dial of an astrolabe.
19. As a partner, I want wedge borders drawn as a fine Greek-key meander, so that the divisions feel deliberate and calm, not technical.
20. As a partner, I want the existing tier labels kept and restyled to carry the numeral, so that nothing I relied on disappears.
21. As a partner, I want hovering a tier to sweep a soft light across its wedge and brighten its sigil, so that I know what a click will focus.

### A real galaxy

22. As a partner, I want a deep void behind the disc with several layers of distant stars, so that the panel has depth and scale.
23. As a partner, I want the distant star layers to move against each other as the camera turns, so that I feel the depth.
24. As a partner, I want a glowing dust and fog layer across the disc, densest along the arms and absent at the centre, so that the panel reads as a galaxy.
25. As a partner, I want the ambient light to breathe slowly, so that the panel feels alive and calm, not busy.
26. As a partner, I want bloom only on the neon icons and the glow layers, so that text and structure stay crisp.
27. As a partner, I want a faint distant nebula or two in the void, so that the background is not a flat black.

### Interaction and motion

28. As a partner, I want a laser-cut corner-bracket reticle to snap round the star under my pointer, so that I always know what I'm pointing at.
29. As a partner, I want the focused node ringed by a slowly turning selection halo, so that the focus stays visible as the camera moves.
30. As a partner, I want the two-hop neighbourhood of a focus drawn as bright laser beams with light pulses running along them, so that I can see what flows to and from the focus.
31. As a partner, I want unrelated stars to dim and sink a little when something is focused, so that the neighbourhood stands out.
32. As a partner, I want the cross-reference ribbons between constellations drawn as soft, glowing arcs over the disc, so that dependencies read without clutter.
33. As a partner, I want the camera flights between foci to ease smoothly along an orbit, so that I never lose my place.
34. As a partner, I want a reveal on first load where the void fades in, the disc settles, and the stars ignite from the centre outward, so that the panel opens with a moment of arrival.
35. As a partner, I want an idle drift when I haven't touched the panel for a while, a very slow turn of the disc, so that it feels ambient when left on screen.
36. As a partner, I want the idle drift to stop the moment I touch the panel, so that it never fights me.
37. As a partner, I want the hover card restyled as a neon-edged HUD card, so that it belongs to the scene.
38. As a partner, I want the legend's 2D glyphs replaced by small live renders of the same 3D assets, so that the legend shows exactly what the scene shows.
39. As a partner, I want hovering a legend entry to highlight every matching element in the scene, so that the legend also works as a filter preview.
40. As a partner, I want clicking a legend entry to isolate that kind or status until I click again or press Escape, so that I can study one kind or status at a time.
41. As a partner, I want the existing controls (Catalogued Dim or Hide, Legend, Reset), the galaxy word at the lower left, and the drag and click hint all kept, so that nothing I used is gone.
42. As a partner, I want keyboard focus, Escape and R to work as before, so that the panel stays usable without a mouse.

### Comfort and fallback

43. As a partner who prefers reduced motion, I want every animation replaced by a static or instant equivalent, so that the panel is calm for me.
44. As a partner on a weaker machine, I want the panel to drop to a lower effects tier (fewer star layers, no bloom) and stay smooth, so that it is still usable.
45. As a partner whose browser has no WebGL, I want the existing SVG fallback radial kept, so that I still see the network.
46. As a partner, I want the page theme (light or dark) to keep working, so that the panel follows the rest of the page.

### Designing and approving the assets

47. As the owner, I want a full asset list, grouped by layer, with every asset's properties, so that I can see the whole design at once and hold it to account.
48. As the owner, I want a separate prototype for every asset, so that I can judge each piece alone before it is composed.
49. As the owner, I want each asset prototype to step through all of the asset's states and to offer fixed camera presets, so that judging it is repeatable.
50. As the owner, I want each asset prototype captured as reference screenshots at fixed sizes, so that I can compare passes side by side.
51. As the owner, I want an approval status on each asset, so that I know what is approved, what is in revision and what is not started.
52. As the owner, I want the meta prototype to compose only approved asset versions, with a clearly marked stand-in for any asset not yet approved, so that the meta prototype never silently ships an unapproved look.
53. As the owner, I want the meta prototype to show the Galaxy Centre and Network Panel alone, at the size the region has in the Jarvis layout, so that I judge the composition in its real frame.
54. As the owner, I want the Galaxy Centre left empty, with a reserved radius and a mount point, so that the future centrepiece drops in without rework.
55. As the owner, I want the integrated result saved as a new version of the Jarvis layout prototype, with the original left untouched, so that I can always compare against the wireframe.
56. As the owner, I want each later iteration saved as a further new version, never an overwrite, so that every approved state stays reviewable.
57. As a developer, I want every asset to be one framework-agnostic three.js factory with no React imports, so that the same code runs in the R3F previews and in the vanilla meta prototype.
58. As a developer, I want each asset to state its performance budget (draw calls, instance count, shader cost), so that the composed panel stays within frame budget.
59. As a developer, I want many-instance assets (stars, needs, distant stars, dust) built on instancing, so that about 850 tools and their marks draw in a handful of calls.

## Implementation Decisions

### Modules

- **Asset core.** One module per asset. Each is a pure three.js factory with no React and no DOM, beyond an optional canvas for generated textures. Every asset honours the asset contract below.
- **Asset registry.** A single index of every asset: its id, layer, version, approval status, and a pointer to its factory. The meta prototype resolves assets only through the registry.
- **Shared look.** One module holds the palette, emissive levels, bloom layer ids, the reduced-motion flag, the effects tier, and generated textures such as the meander strip, the zodiac and numeral glyph atlas, and the starfield sprite. This is the only place colours are named. Colours follow the ADR 0005 rule: node kinds do not reuse the four decision-class colours, and each kind also differs by shape.
- **Layout maths.** These are pure functions with no three.js scene objects. The existing tier, wedge and cluster layout comes over unchanged. To it are added the deterministic y-spread for crowded elements, the cluster ring placement (planar and evenly spaced), the sigil ring placement, and the reserved centre radius.
- **Asset prototypes (R3F).** One preview page per asset. Each wraps the asset's group as a primitive inside React Three Fiber with drei and a post-processing composer. Each page provides camera presets, a state stepper, a theme switch and a reduced-motion switch, and sets a ready signal. The pages follow the obelisk-r3f obsidian asset page: its own entry, a URL fragment to select state and view, and Playwright captures.
- **Meta prototype (vanilla three.js).** One page that composes every registered asset into the panel at the Jarvis region size. It has its own effect composer, the existing overlays (labels, hover card, legend, controls, galaxy word, hint), mock data from the existing prototype's mock dataset, and no React runtime.
- **New Jarvis layout version.** A new versioned copy of the Jarvis layout prototype. Its centre region uses the meta prototype's scene. It is built with the same single-file offline build (Rolldown, three aliased, one IIFE galaxy module). The original prototype and its sources are not modified.

### The asset contract

From the owner's hybrid decision, sketched here as a type shape:

```ts
interface AssetHandle {
  group: THREE.Group;                       // added to a scene by R3F (<primitive>) or vanilla three
  update(dt: number, state: AssetState): void; // per-frame; pure function of dt + state
  setTheme?(theme: 'light' | 'dark'): void;
  pick?: THREE.Object3D[];                  // raycast targets, if functional
  dispose(): void;
}
interface AssetState {
  reduced: boolean; tier: 'high' | 'low';   // reduced motion, effects tier
  hover?: string | null; focus?: string | null; isolate?: string | null;
  nodes?: Record<string, { status: 0|1|2; live: 0|1|2|3; hidden?: boolean }>; // as sceneState() today
}
type AssetFactory = (props: AssetProps, look: SharedLook) => AssetHandle;
```

`nodes` keeps the existing scene state encoding: status 0 is catalogued, 1 implemented and 2 retired; live 1 is active, 2 idle and 3 attention. The meta prototype therefore takes the same state the existing galaxy module's update already receives.

### Layers and the full asset list

Layers are listed from back to front. Each asset has an id, a role (F for functional or D for decorative), what it represents, its form, its look, its states, its motion, its interaction, its plane policy (P for fixed on y = 0, S for spread allowed, V for volume or background) and its budget. Every asset has a reduced-motion variant (static or instant) and a low-effects-tier variant. Rows only mention these where they are special.

**L0. Void**

| Id | Role | Represents | Form | Look | States | Motion | Interaction | Plane | Budget |
|---|---|---|---|---|---|---|---|---|---|
| L0.1 void-backdrop | D | Deep space | Inverted sphere with a gradient shader | Near-black indigo to violet, faint vignette | theme | Imperceptible hue drift | none | V | 1 call |
| L0.2 far-starfield | D | **Removed by the owner, 2026-12-06** (spec revision 3, D2; ticket 32): no longer drawn or registered. Was: distant stars | Three instanced point shells at increasing radii | Cool white, faint cyan and magenta tints, size by magnitude | theme, tier | Twinkle; per-shell parallax as the camera turns | none | V | 3 calls, about 6,000 points (low tier: 1 shell) |
| L0.3 nebula-veils | D | **Removed by the owner, 2026-12-06** (spec revision 3, D2; ticket 32): no longer drawn or registered. Was: distant nebulae | Two or three large billboards with noise shaders | Magenta and teal haze, very low alpha | theme | Slow drift | none | V | Up to 3 calls (low tier: off) |
| L0.4 shooting-star | D | Ambient event | Thin laser streak | Cyan and white, additive | none | One every 20 to 40 seconds, random | none | V | 1 call (reduced: off) |

**L1. Galactic atmosphere**

| Id | Role | Represents | Form | Look | States | Motion | Interaction | Plane | Budget |
|---|---|---|---|---|---|---|---|---|---|
| L1.1 disc-dust | D | **Removed by the owner, 2026-12-04** (ticket 19): no longer drawn or registered. Was: dust lanes of the galaxy | Instanced soft sprites in log-spiral arms, one arm per tier wedge | Warm violet and orange glow, additive | focus dims it | Slow rotation of the dust field | none | V, thin slab about the plane | 1 call, about 4,000 sprites |
| L1.2 galaxy-fog | D | **Removed by the owner, 2026-12-06** (spec revision 3, D2; ticket 32): no longer drawn or registered. Was: volumetric haze | Layered fog cards or a raymarched slab | Violet haze, densest mid-disc, **zero in the centre radius** | theme | Breathing density, 12-second period | none | V | 1 to 2 calls (low tier: 1 card) |
| L1.3 ambient-glow | D | The calm light of the panel | Hemisphere light, a low key light and an emissive bloom floor | Soft violet key, cool rim | theme | Breathing intensity | none | V | lights only |
| L1.4 rim-glow | D | Edge of the galaxy | v2: a carved obsidian circular arch, a full ring between the two dotted orbits (clear of the sigil bezel and the cluster gems), standing on y = 0; its cross-section is a carved moulding: stepped plinths, ledges, a cove, a half-round bead with a channel cut along its crest. Changed by the owner, 2026-12-04 (ticket 19); v1 was a glowing magenta-to-cyan torus band | Opaque obsidian glass in the Obelisk tokens (DESIGN.md): near-black body, lit top and side faces, glossy studio streak and hard specular, cool Fresnel rim, crisp carved edges; one thin steel edge line on the inner ledge, the only part on the bloom layer | tier hover tints its arc: gold fills that arc of the crest channel and of the edge line | A faint glint travels slowly round the edge line (carving light); no glow, no hue travel | none | P (stands on y = 0, rises to a 0.11 crest) | 2 calls |

**L2. Ground (tier galaxies)**

| Id | Role | Represents | Form | Look | States | Motion | Interaction | Plane | Budget |
|---|---|---|---|---|---|---|---|---|---|
| L2.1 tier-plate | F | Tier (its wedge), and the notes wedge | Thin bevelled annular sector, kept whole as the pick target | v3: fully transparent at rest, nothing drawn (no outline, no fill); hovered or focused it turns gold, a gold outline of the top face and a faint gold wash (alpha at most 0.03) that never hides the stars. Changed by the owner, 2026-12-04 (ticket 19); v2 drew the gold outline at rest too | idle (invisible), hover, focused, dimmed (invisible) | Reveal settle | Click focuses the tier; hover | P | 9 meshes, or 1 merged mesh with ids |
| L2.2 meander-border | D | Divisions between wedges | Greek-key strip along each wedge edge | Thin gold-ivory line, engraved | focus brightens the focused wedge's edges | none | none | P | 1 call |
| L2.3 sigil-ring | F | Tier identity | Engraved bezel ring with, per wedge, a **Roman numeral** (T0 is N) and a **zodiac glyph** | Ivory and gold, Marcellus-style capitals; the glyph lights neon when its tier is hovered or focused | idle, hover, focused | Glyph ignite on hover | Click focuses the tier, the same as the plate | P | 1 to 2 calls (glyph atlas) |
| L2.4 tier-label | F | **Existing** tier labels, kept | HTML overlay label, clamped inside the panel edges as now | Neon-edged HUD chip with the numeral, code and short name | idle, hover, focused | Fade and lift with tier hover | as now | screen | DOM |
| L2.5 notes-wedge-label | F | **Existing** "notes" wedge label, kept | as L2.4 | Papyrus-tinted chip | as now | as now | as now | screen | DOM |

**L3. Reference rings**

| Id | Role | Represents | Form | Look | States | Motion | Interaction | Plane | Budget |
|---|---|---|---|---|---|---|---|---|---|
| L3.1 authority-rings | F | **Existing** three guide rings (authority falls off outward) | Engraved concentric rings with astrolabe tick marks | Thin ivory lines, faint | focus fades them | none | none | P | 1 call |
| L3.2 orbit-halos | D | **Existing** two dotted orbits beyond the disc | Dotted rings | Follow theme (HALO); laser-dot sparkle | theme | Dots creep slowly along the orbit | none | P | 1 call |
| L3.3 centre-boundary | F | **Removed by the owner, 2026-12-07** ("keep only the sphere"): no longer drawn or registered; the centre holds only the L3.4 particle sphere. Was: the edge of the reserved centre | One hairline ring at the reserved radius, nothing inside | Faint ivory | none | none | none | P | 1 call |
| L3.4 galaxy-centre | F | **Empty slot** for the future centrepiece | No geometry: a named, empty group as the mount point, with the reserved radius exposed | none | none | none | none (no pick target) | P | 0 |

**L4. Constellations at the rim**

| Id | Role | Represents | Form | Look | States | Motion | Interaction | Plane | Budget |
|---|---|---|---|---|---|---|---|---|---|
| L4.1 cluster-cartouche | F | Cluster (at the rim), replacing the recessed cluster cells | v2: a 3D cut gem per cluster (table, crown, girdle, pavilion; 49 flat facets), its culet on y = 0 at the cartouche slot, evenly spaced inside its wedge, the oval along the arc. Changed by the owner, 2026-12-04 (ticket 19); v1 was a flat stone tile with a neon outline | Opaque and coloured: a saturated rose-magenta gem with an inner fire when status is 1 (any implemented), a duller garnet otherwise; hard specular glints, crisp facet edge lines; not on the bloom layer | unlit, lit, hover, focused, dimmed | A band of light sweeps across the gem on focus; a slow sparkle over a lit gem | Click focuses the cluster; hover card | P (anchored on y = 0; the gem rises at most 0.14 above it) | 1 instanced call |
| L4.2 constellation-arc | D | A cluster's angular arc of stars | Very faint arc band behind its stars | Low-alpha tint | focus brightens the focused one | none | none | P | 1 call |

**L5. Network elements: kinds**

Every kind icon is a synthwave-arcade 3D form. Each is a faceted crystal or solid with bevelled neon edges and an emissive core, made in the craft of the obsidian asset's cubes. Kinds differ by **silhouette**, not only by colour.

| Id | Role | Represents | Form | Look | States | Motion | Interaction | Plane | Budget |
|---|---|---|---|---|---|---|---|---|---|
| L5.1 tool-star | F | Tool, a star | Octahedral crystal star with laser-edge outline; size by authority, as now | v2: pale green-white core, green neon edges (changed by the owner, 2026-12-04, ticket 19: tools in a contrasting green); was ivory-white core, violet neon edges | carries every status (L6) | Slow spin on its own axis; ignite on reveal | Hover reticle; click focus | **S** | 1 instanced call for about 850 |
| L5.2 need-glyph | F | Need, filled when served | Hollow faceted ring (an ankh-loop silhouette) that fills with a light core when served | Electric blue neon; the core fills when status is 1 | hollow, filled, hover, focused, dimmed | Fill animation when it becomes served | Hover; click focus | **S** | 1 instanced call |
| L5.3 cluster-icon | F | Cluster (legend icon and hover thumbnail) | v2: the cut gem, as L4.1 v2 (changed by the owner, 2026-12-04, ticket 19), as a standalone icon | as L4.1 | as L4.1 | as L4.1 | n/a | P (anchored) | shared with L4.1 |
| L5.4 tier-icon | F | Tier, its wedge (legend icon) | A small wedge plate with its sigil | as L2.1 and L2.3; v3 (the owner, 2026-12-04, ticket 19): the plate shows L2.1's active gold look at rest, so the icon stays visible | as L2.1 | as L2.1 | n/a | P | shared with L2.1 |
| L5.5 free-note | F | Free note | Small folded papyrus shard or scroll prism | Warm rose (the existing note colour), neon edge | idle, hover, focused, dimmed | Gentle bob | Hover; click focus | **S** | 1 instanced call |

**L6. Network elements: status overlays** (each one composes onto a kind form)

| Id | Role | Represents | Form | Look | Applies to | Motion | Plane | Budget |
|---|---|---|---|---|---|---|---|---|
| L6.1 implemented | F | Implemented | Full-brightness crystal, neon edges at full emissive | Hot neon on the kind's colour | tool | Ignite on change | S | in L5.1 shader |
| L6.2 raised | F | Raised (the lift of an implemented star) | Vertical laser light pillar from the plane to the lifted star, and the lift itself | Thin beam, gradient fade upward | tool (implemented) | Beam shimmer | S (the lift adds to the spread) | 1 instanced call |
| L6.3 catalogued | F | Catalogued | Unlit crystal, no glow, edges at about 20% | v2: muted green glass (changed by the owner, 2026-12-04, ticket 19); was grey-violet glass | tool | none | S | in L5.1 shader |
| L6.4 faint | F | Faint (how catalogued is drawn under Dim) and hidden (under Hide) | Opacity and scale ramp; under Hide the star is removed except the focused one | as L6.3 at reduced alpha | tool (catalogued) | Fade on toggle | S | in L5.1 shader |
| L6.5 retired | F | Retired | Cracked crystal (split facets) with a struck diagonal laser line | Desaturated, cold grey with a dim red strike | tool | none | S | in L5.1 shader, plus 1 instanced strike |
| L6.6 in-attention | F | In attention | Four laser-cut corner brackets round the star, as the obsidian asset's guarded cube | Magenta-red neon | tool (implemented, standing) | Bracket pulse, 1.2-second period (reduced: steady) | S | 1 instanced call |
| L6.7 active | F | Active | Tilted orbiting laser ring | Cyan neon | tool (implemented, standing) | Fast orbit, 2-second period (reduced: static ring) | S | 1 instanced call |
| L6.8 idle | F | Idle | Soft halo sprite | Dim teal glow | tool (implemented, standing) | Slow breathing, 6-second period (reduced: steady) | S | 1 instanced call |

**L7. Cross-references**

| Id | Role | Represents | Form | Look | States | Motion | Interaction | Plane | Budget |
|---|---|---|---|---|---|---|---|---|---|
| L7.1 serve-arcs | F | **Existing** serve edges (implemented tool to need) | Arcs rising over the disc, as now | Thin violet laser line | base, dimmed under focus | Faint flow shimmer | none | V | 1 call |
| L7.2 focus-beams | F | **Existing** one-hop and two-hop neighbourhood (`one` and `near`) | Bright laser beams; one-hop brighter than two-hop | Cyan and magenta neon | shown on focus | Light pulses travel along the beams | none | V | 2 calls |
| L7.3 constellation-ribbons | F | **Removed by the owner, 2026-12-06** (spec revision 3, D2; ticket 32): no longer drawn or registered. Was: cross-reference ribbons between constellations | Soft wide arcs between cluster arcs, width by count | Low-alpha violet glow | base, focus brightens the related ones | Slow flow | none | V | 1 call |

**L8. Interaction overlays**

| Id | Role | Represents | Form | Look | States | Motion | Interaction | Plane | Budget |
|---|---|---|---|---|---|---|---|---|---|
| L8.1 hover-reticle | F | Pointer target | Four corner brackets snapping round the hovered element | White-cyan laser | shown on hover | Snap-in, 120 ms | follows the pointer | screen-aligned 3D | 1 call |
| L8.2 focus-halo | F | **Existing** focus ring, restyled | Rotating segmented ring with Greek-key ticks | Ivory with neon accents | shown on focus | Slow turn | none | follows the target | 1 call |
| L8.3 hover-card | F | **Existing** hover card, kept | HTML HUD card | Neon-edged, panel background | as now | Fade | as now | screen | DOM |
| L8.4 legend | F | **Existing** two-column legend, kept (Kinds; Status) | HTML panel; each glyph replaced by a small live render of its L5 or L6 asset | as now, plus neon icon renders | open or closed (Legend toggle) | Icons turn slowly | Hover highlights matches; click isolates | screen | 1 shared offscreen render |
| L8.5 controls | F | **Existing** Catalogued Dim or Hide as one toggle, Titles (the tier titles on or off; the owner, 2026-12-07), Legend, Reset | HTML | Restyled to the HUD | as now | none | as now | screen | DOM |
| L8.6 galaxy-word | F | **Existing** big word and caption at the lower left, kept; the galaxy view's caption reads "N / M tools implemented" (the owner, 2026-12-07) | HTML | Unbounded display word with a faint neon glow | as now | Crossfade on focus change | none | screen | DOM |
| L8.7 hint | F | **Existing** drag and click hint, kept | HTML | as now | as now | Fades after the first interaction | none | screen | DOM |
| L8.8 panel-header | F | **Existing** region header and counts meta, kept | HTML | as now | as now | none | as now | screen | DOM |

**L9. Effects and motion**

| Id | Role | Represents | Form | Look | Notes |
|---|---|---|---|---|---|
| L9.1 selective-bloom | D | Neon glow | Bloom on a dedicated layer only: L5, L6, L7 and the L1 glows | Soft threshold | Low tier: off |
| L9.2 scanline-grade | D | Synthwave arcade finish | Very light scanlines, a chromatic edge fringe and a vignette | Barely perceptible | Off under reduced motion's flicker rules |
| L9.3 reveal-sequence | F | **Existing** reveal, extended | Void fades in, the plates settle, stars ignite from the centre outward | 1.5 to 2.5 seconds | Reduced: instant |
| L9.4 camera-flight | F | **Existing** orbit-tween flights, kept | Spherical orbit tweens, as now | ease-out | Reduced: jump cut |
| L9.5 idle-drift | D | Ambient turn when untouched | Disc yaw about 0.5 degrees a second after 20 seconds idle | | Stops on any input; reduced: off |
| L9.6 legend-float | D | The legend's kinds, alive (the owner's request, 2026-12-07) | Tools with their marks, needs, clusters with their brackets and notes each float a few pixels up and down, each kind together on its own period and phase | Slight: about 3 px | Rings, spokes, plates and the centre hold still; reduced: off |
| L9.7 light-scene | D | A light mode (the owner's request, 2026-12-07) | In the light page theme the void, its grid and the HUD invert to paper; the galaxy keeps its form, every lit colour its hue a step deeper; what added light on the void darkens toward its colour on paper | Slightly higher contrast than the dark theme's | Dark page theme unchanged; reduced: no motion of its own |

### Existing elements to preserve

Each of these elements of the network panel in the Jarvis layout prototype must be present in the new version, drawn by the asset named:

- tier plates → L2.1
- notes wedge → L2.1
- tier labels → L2.4
- notes wedge label → L2.5
- recessed cluster cells → L4.1
- guide rings → L3.1
- dotted orbit halos → L3.2
- stars → L5.1 with L6
- needs → L5.2
- serve arcs → L7.1
- two-hop beams → L7.2
- focus state → L8.2
- hover card → L8.3
- legend (both columns, every entry) → L8.4
- Catalogued Dim or Hide, Legend and Reset → L8.5
- galaxy word → L8.6
- hint → L8.7
- header and meta counts → L8.8
- reveal → L9.3
- camera flights → L9.4
- orbit drag and zoom limits → meta prototype controls
- tier hover → L2.1 and L2.3
- Escape and R keys → meta prototype
- the SVG fallback when WebGL is missing → kept as is
- the light and dark theme → shared look

The recessed hub is the one element whose content changes on purpose. It becomes the empty Galaxy Centre (L3.3 and L3.4), as the owner asked.

### Workflow and approval

1. **Direction.** One direction pass records the palette, the glyph set (12 zodiac signs, numerals for T0 to T7), emissive levels and bloom thresholds in the shared look. Per the design loop, Hallmark owns the calls on new pages and Impeccable owns them on the existing one.
2. **Asset prototypes.** Assets are built layer by layer, back to front: L0 to L9, then L5 and L6 together. Each asset prototype is captured by Playwright at fixed sizes and views, for every state. Each asset's approval status (not started, in review, changes requested, approved) and the approved version id are recorded in the registry.
3. **Meta prototype.** The meta prototype composes the registry. An asset that is not approved is drawn by a clearly labelled grey stand-in, never by an unapproved look.
4. **Integration.** A new Jarvis layout version takes the meta prototype's scene into the centre region. Versions are numbered, and every later pass is another new version.

## Testing Decisions

- **One seam: the asset contract, observed through built pages.** Tests drive the built asset prototypes, the meta prototype and the new Jarvis layout version in Playwright. They check behaviour visible from outside: ready signal, states, positions and console. They never check shader internals or factory internals. This follows the owner's choice of one contract.
- **What makes a good test here.** It opens the built file offline. It waits for the ready signal and for rest. It asserts measured facts, such as screen-space boxes, scene-graph queries exposed through a small read-only test hook, and console output. It does not compare pixels. Screenshots are taken for human judging, not for assertions. This follows the design loop's "measured boxes, not pixels" rule.
- **Per asset prototype:**
  - the page reaches ready;
  - every declared state renders with no console error and no network request;
  - reduced motion leaves no running animation;
  - the low effects tier renders;
  - the factory disposes cleanly, with geometry and texture counts back to baseline after dispose.
- **Meta prototype:**
  - every legend entry, the 5 kinds and 8 statuses, maps to a registered 3D asset that is present in the scene;
  - every element in the preserve list is present;
  - every P-policy asset (cluster cartouches, plates, borders, rings, sigils) sits at y = 0;
  - S-policy elements stay inside their spread bound and inside their constellation's arc and band;
  - the y-spread is deterministic: the same data gives the same positions across two loads;
  - nothing renders or picks inside the reserved centre radius, and the mount point exists;
  - Catalogued Hide hides catalogued stars except the focus;
  - Escape and R behave as before;
  - the hover card, labels and legend stay inside the panel bounds;
  - frame time stays within budget at the Jarvis region size, on the low and high tiers.
- **New Jarvis layout version:** the same checks as the meta prototype, run inside the full layout at 1440 px and 1024 px. It also checks that the original Jarvis layout prototype file is byte-identical to its state before this workflow.
- **Layout maths** (the y-spread, cluster ring placement, sigil ring and centre radius) are pure functions. They are tested directly, with plain Node tests, on the mock dataset.
- **Prior art:**
  - the obelisk-r3f capture scripts for asset capture (asset-shot, capture, the page helper) and its verify script for measured-box comparison against a baseline;
  - the Playwright checks run on the Jarvis prototype in the previous session (keyboard, labelled buttons, minimum text size);
  - the design loop's Observe stage: the page signals ready, comes to rest, and has no console errors.

## Out of Scope

- The centrepiece asset for the Galaxy Centre. Only its empty slot and mount point are specified here.
- Any region of the Jarvis layout other than the network panel: the top strip, tabs, focus panel, findings, usage, skills, brain and tier cards. Their look may be harmonised in a later pass, but not here.
- Changes to the existing Jarvis layout prototype file or its build output. It stays as it is.
- Porting into the real Jarvis page in the Agentic OS repo. That needs a decision that supersedes ADR 0005's rejection of a three.js centre (see Further Notes).
- Real health checks. Active, idle and attention are shown from mock data only, as now.
- Changing the Knowledge Visualizer's data model, metrics or stack findings, or its tier, cluster and star layout. Only the y-spread and the rendering change.
- Sound.

## Further Notes

- **Working terms.** An **asset** is one visual piece with a factory, a prototype and an approval status. A **layer** is a depth group of assets, L0 to L9. An **asset prototype** is the isolated preview of one asset. The **meta prototype** composes all assets into the Galaxy Centre and Network Panel. Add these to `GLOSSARY.md` if the workflow keeps them.
- **"Galaxy Centre" and the glossary.** The glossary defines a galaxy as one tier. Here "Galaxy Centre" names the centre of the whole radial, the old hub. If that clashes in later work, rename it in the glossary pass, for example to "Centre" or "Core".
- **Raised and faint.** The legend writes "Implemented, raised" and "Catalogued, faint" as one entry each. Following the owner's list, raised and faint are separate assets: raised is the lift and light pillar of an implemented star, and faint is the Dim treatment of a catalogued star, with Hide as its extreme. The legend keeps its entries and shows both renders on each line.
- **Active, idle and attention** apply only to implemented standing tools, per the glossary. Their assets must never be drawn on catalogued, retired or triggered tools.
- **ADR 0005 tension.** ADR 0005 rejected a three.js centre for this increment because of frame-rate, fallback and accessibility work. The Jarvis layout prototype already uses three.js, and this workflow stays in prototypes. Carrying the result into the real Jarvis needs a new ADR that supersedes that consequence, and the budgets, effects tiers and SVG fallback specified here are meant to answer its concerns.
- **Stack (the owner's hybrid decision).** Asset core is pure three.js with no React. Asset prototypes are R3F, drei and a post-processing composer, wrapping each asset's group as a primitive, matching the obsidian asset page. The meta prototype and the Jarvis integration are vanilla three.js and import the same factories, so nothing is ported.
- **Mock data.** The existing prototype's mock dataset is used: 850 tools, 33 needs and 499 edges. It ranks by degree share rather than PageRank, so star sizes and distances may differ from the real Jarvis.
- Before changing the look, read the design loop doc. Its sources-of-truth rule applies: colours live once, in the shared look.
