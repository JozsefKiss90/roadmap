# JARVIS — Network Panel Visual Redesign
## Retro-Futuristic Cyberspace / Vector Holographic Interface

### 1. Role and objective

Act as a senior creative director, technical art director, interaction designer and Three.js graphics engineer specialising in:

- Retro-futuristic computer graphics.
- Cyberspace and vector-based environments.
- Holographic and diegetic interfaces.
- Real-time shaders and procedural materials.
- Information visualisation.
- High-fidelity interactive 3D interfaces.
- Visual design systems and component-level specifications.

Your task is to inspect the existing JARVIS network panel and produce a comprehensive, technically actionable specification for its visual redesign.

**Do not implement the redesign at this stage.** The deliverable is a design and technical specification that will serve as the authoritative source for subsequent implementation, experimentation, ticket generation and visual evaluation.

The redesign must achieve a coherent retro-futuristic cyberspace wireframe aesthetic while preserving the existing network panel's information architecture, spatial organisation, geometry, semantic encoding and functionality.

This is an aesthetic transformation of an existing system, not the creation of a new visualisation system.

---

## 2. Repository and source material

Repository:

https://github.com/JozsefKiss90/roadmap

Branch:

`jarvis-panel-11-20`

Primary working directory:

`.scratch/jarvis-network-panel-design/prototype/`

Current integrated JARVIS layout:

`layout/versions/jarvis-layout.v2.html` (the accepted redesign, released 2026-12-07; v1 kept, reproducible)

Existing asset captures:

`captures/`

Inspect the relevant source directories, including:

- `src/assets/`
- `src/asset-pages/`
- `src/asset-meta.ts`
- `src/registry.ts`
- `src/contract.ts`
- `src/look/`
- `src/effects/`
- `src/overlays/`
- `src/meta/`
- `src/layout/`
- `layout/centre.ts`
- `layout/build.mjs`
- `layout/VERSIONS.md`

Also inspect the existing design documentation, asset contracts, registry definitions, visual tokens, material definitions, shaders, rendering passes, interaction contracts, tests and capture infrastructure wherever relevant.

Use the actual repository implementation as the source of truth. Do not infer the architecture exclusively from screenshots.

Before writing the specification:

1. Inventory all existing assets and visual layers.
2. Inspect their individual captures and source implementations.
3. Identify their visual, functional and semantic responsibilities.
4. Understand how they are composed into the complete network panel.
5. Identify which properties may be modified without affecting geometry, semantics or interaction behaviour.
6. Establish the baseline against which the redesign will be evaluated.

Use the existing Three.js skills, shader and material design skills, frontend design skills and browser-based visual inspection capabilities available in the environment. Discover and inspect their instructions before producing the specification.

Retain the existing Three.js rendering architecture. Do not introduce React Three Fiber or another rendering framework unless it is already part of the relevant implementation.

---

## 3. Visual references

Five reference images are provided.

### References 01–03 — Retro-futuristic cyberspace

Use the first three images as the primary artistic references for the environment and visual language.

Extract the following visual characteristics:

- Luminous vector lines against predominantly black backgrounds.
- Intersecting geometric grids.
- Transparent and semi-transparent polygonal surfaces.
- Dark digital environments defined by their geometry rather than realistic illumination.
- High-contrast neon foreground elements.
- Sharp, faceted geometric forms.
- Emissive edges and luminous cores.
- Restrained, localised bloom.
- Spatially embedded holographic interfaces.
- Perspective-aware HUD elements.
- Technical instrumentation and targeting graphics.
- A strong impression of inhabiting an abstract computational environment.

Capture the visual grammar of early 3D cyberspace graphics, but execute it with contemporary rendering precision, antialiasing, material control and visual refinement.

Do not reproduce the game environments, spacecraft, avatars, tunnels or other objects depicted in these references.

### Reference 04 — Holographic obsidian crystal

Use the fourth image as the primary material reference for the existing cluster gems located around the outer rim of the network panel.

Pay particular attention to:

- The semi-transparent crystalline body.
- Clearly articulated polygonal facets.
- Luminous geometric edges.
- The relationship between dark interior volume and bright contours.
- Subtle internal structural visibility.
- The impression of a holographically projected crystal.

Transfer this material language to the existing cluster gems without replacing their geometry, modifying their proportions or changing their assigned colours.

### Reference 05 — Existing JARVIS layout

The fifth image represents the current integrated JARVIS interface.

It establishes the baseline for:

- Network panel placement.
- Existing spatial composition.
- Circular topology.
- Authority rings.
- Cluster gem distribution.
- Tool and need placement.
- Existing HUD and labels.
- Integration with the surrounding JARVIS interface.

The existing composition must remain recognisable after the redesign.

---

## 4. Core design vision

### Design direction

**Retro-Futuristic Cyberspace — Vector Holographic Interface**

The network panel should appear as a precision-engineered computational space rendered through luminous geometry.

The current astronomical and ornamental visual language should be translated into a more abstract, technical and digitally constructed environment.

The redesigned panel should evoke:

- A navigable digital information space.
- A holographic representation of an agentic system.
- A computational observatory.
- A multidimensional systems map.
- A retro-futuristic intelligence console.
- An interactive vector-based cybernetic environment.

The network must remain the central visual subject.

The environment should support and contextualise the information architecture rather than compete with it.

The result must not resemble a generic neon cyberpunk dashboard, a decorative science-fiction illustration or a video game HUD disconnected from meaningful data.

### Governing visual principles

**Geometry before texture.** Use structural lines, facets and contours to communicate form.

**Emission before decoration.** Use luminous edges and carefully controlled emission rather than excessive ornamental effects.

**Transparency with volume.** Transparent objects must retain a visible sense of material, depth and solidity.

**Darkness as negative space.** Preserve extensive dark areas to establish contrast and visual hierarchy.

**Semantic colour before decorative colour.** Existing colour assignments and state encodings take precedence over the aesthetic palette.

**Information before spectacle.** Every visual treatment must support or at least preserve the readability of the network.

---

## 5. Non-negotiable constraints

### 5.1 No new assets

Do not create new visual assets.

The redesign must exclusively reinterpret, restyle and refine existing assets registered in the network panel.

Prohibited additions include:

- New decorative objects.
- New standalone background assets.
- New 3D models.
- New glyph families.
- New data representations.
- New holographic panels.
- New reticles or instrumentation.
- New particle systems.
- New external textures.
- New visualisation layers.
- New asset identities in the asset registry.

New or revised shaders, material parameters and procedural drawing techniques are permitted only as implementation mechanisms for redesigning existing assets.

The requested curved background wireframe must therefore be realised through the redesign of an existing background or atmospheric asset, not through the introduction of a new registered asset.

### 5.2 Geometry preservation

Preserve the existing:

- Circular network topology.
- Overall composition.
- Spatial relationships.
- Tier and cluster distribution.
- Authority ring positions and radii.
- Cluster gem geometry and placement.
- Tool geometries and glyph silhouettes.
- Need geometries and glyph silhouettes.
- Existing iconography.
- Data-driven object placement.
- Relative object sizes and proportions.
- Camera and interaction behaviour.

Do not replace tool or need glyphs with crystals, cubes, spheres, diamonds or other alternative shapes.

Existing geometric forms may receive new materials, emissive treatments and edge rendering derived from their current geometry, but their underlying forms must remain unchanged.

### 5.3 Semantic preservation

Preserve all existing semantic mappings, including:

- Tool categories.
- Tier identities.
- Cluster identities.
- Authority.
- Implementation states.
- Catalogue visibility.
- Attention states.
- Retirement states.
- Needs.
- Relationships.
- Focus and selection.
- Existing liveness representations.

The redesign must not cause two previously distinguishable semantic states to become visually indistinguishable.

### 5.4 Scope isolation

The redesign applies to the network panel and its existing internal visual elements.

Do not redesign the surrounding JARVIS layout, navigation, focus panel, stack findings, usage panel, skills catalogue or brain observatory.

Maintain compatibility with the existing light and dark application themes.

The network panel itself should retain a dark cyberspace environment in both themes.

---

## 6. Asset-level redesign requirements

Use the existing L0–L8 asset hierarchy as the organisational structure for the redesign specification.

Verify all asset names and responsibilities against the registry before finalising the requirements.

### L0 — Environment and void

Relevant existing captures:

- `l0-void-backdrop`
- `l0-far-starfield`
- `l0-nebula-veils`
- `l0-shooting-star`

Transform the astronomical background into a dark, abstract cyberspace environment.

The backdrop should consist predominantly of deep black, near-black violet and subtle dark purple gradients.

Reduce the visual dominance of astronomical imagery, including conventional nebula-like clouds and naturalistic starfields.

Introduce subtle curved wireframe characteristics by modifying an appropriate existing background asset.

The wireframe treatment should feature:

- Thin, low-opacity vector lines.
- Smooth, gently curved trajectories.
- Sparse intersecting curves.
- Subtle perspective and depth.
- Restrained violet, cyan or teal illumination.
- Gradual attenuation into darkness.

The curves should suggest the underlying mathematical structure of a computational space.

They should not form a dense tunnel, a prominent landscape, a distracting checkerboard or a second network competing with the primary visualisation.

Preserve the existing asset inventory. Reinterpret existing atmospheric elements instead of introducing additional objects.

### L1 — Atmospheric illumination

Relevant existing captures:

- `l1-ambient-glow`
- `l1-galaxy-fog`
- `l1-rim-glow`

Transform atmospheric lighting into restrained electronic and holographic illumination.

Specify:

- Localised emissive gradients.
- Subtle violet and cyan light diffusion.
- Controlled edge glow.
- Reduced volumetric haze.
- Increased background contrast.
- Clear separation between atmospheric illumination and semantic foreground marks.

Avoid broad, excessively saturated purple fog that obscures the network's geometric structure.

### L2 — Structural platform and ornamental boundaries

Relevant existing captures:

- `l2-ground-meta`
- `l2-meander-border`
- `l2-sigil-ring`
- `l2-tier-plate`

Preserve the existing structural geometry and reinterpret its visual appearance as a holographically rendered computational substrate.

The existing platform should appear less like a physical ornamental disk and more like a digitally constructed geometric surface.

Use:

- Dark, semi-transparent surface materials.
- Thin luminous contours.
- Precision vector outlines.
- Subtle translucent polygonal surfaces.
- Restrained structural linework.
- Selective emissive edge treatment.

Reinterpret existing decorative details as technical or computational markings through material and line treatment.

Do not replace the platform with another form.

Do not introduce a new grid mesh or decorative structure. Where appropriate, derive grid-like visual characteristics procedurally from existing surfaces and geometry.

Preserve the distinction between the outer boundary, structural surfaces, tier divisions and existing internal markings.

### L3 — Authority and spatial organisation

Relevant existing captures:

- `l3-authority-rings`
- `l3-centre-boundary`
- `l3-galaxy-centre`
- `l3-orbit-halos`

Translate these elements into the language of precision vector instrumentation.

Authority rings should resemble luminous spatial reference lines.

Specify:

- Line weight.
- Core colour.
- Emissive intensity.
- Halo width.
- Transparency.
- Depth behaviour.
- Visual differentiation between authority levels.

Retain the original ring positions, radii and semantic responsibilities.

The centre should remain visually distinct without becoming an oversized glowing focal point.

Existing orbital and halo effects should become subtle holographic indicators rather than atmospheric ornaments.

### L4 — Cluster structure

Relevant existing captures:

- `l4-cluster-cartouche`
- `l4-constellation-arc`

Redesign the existing cluster boundaries, cartouches and constellation arcs using thin neon outlines and restrained holographic surfaces.

Preserve their placement and association with the underlying cluster data.

Where existing surfaces are present, make them visually lightweight and semi-transparent.

Ensure cluster boundaries remain distinguishable without creating excessive line density.

### L5 — Semantic objects and glyphs

Relevant existing captures:

- `l5-cluster-icon`
- `l5-free-note`
- `l5-need-glyph`
- `l5-tier-icon`
- `l5-tool-star`

#### Cluster gems — primary material redesign

The cluster gems on the outer rim are a primary focus of the redesign.

They should resemble the holographic obsidian crystal shown in reference 04.

Retain their existing shape, proportions, position, orientation and assigned colour.

Replace or refine their current material treatment to achieve:

- Semi-transparent crystalline faces.
- A dark, coloured interior volume.
- Sharp, clearly articulated facets.
- Thin, luminous polygonal edges.
- Subtle internal reflections or structural visibility.
- Low-intensity face emission.
- Higher-intensity edge emission.
- Restrained bloom around luminous contours.

Each gem's glowing edges must use the same underlying hue as its body and existing colour assignment.

For example, an existing magenta gem should retain a magenta-tinted body with brighter magenta edges rather than acquiring unrelated cyan or white outlines.

The gems should resemble solid but partially transparent holographic obsidian crystals.

Avoid:

- Fully transparent wireframe-only gems.
- Opaque plastic-like surfaces.
- Excessively reflective metallic materials.
- Uniformly glowing solid objects.
- Oversaturated white highlights.
- Uncontrolled bloom.
- Replacement geometries.

Evaluate technically appropriate methods for deriving edge emission from the existing geometry, including edge extraction, Fresnel-based effects and facet-aware shader treatments.

Determine which approach best preserves the existing silhouette and produces the desired crystalline effect.

#### Tools, needs and other glyphs

Preserve the existing geometry and visual identity of every tool, need, tier and note glyph.

Allowed changes are limited to:

- Materials.
- Emissive intensity.
- Surface transparency.
- Edge illumination.
- Existing halo treatments.
- Contrast.
- Existing colour saturation.
- Shader-level refinement.

Tool and need glyphs should remain immediately recognisable to someone familiar with the current network panel.

The redesign must not impose the cluster gem material indiscriminately on all other semantic objects.

### L6 — States and liveness

Relevant existing captures:

- `l6-active`
- `l6-catalogued`
- `l6-faint`
- `l6-idle`
- `l6-implemented`
- `l6-in-attention`
- `l6-raised`
- `l6-retired`

Preserve the full existing visual state system.

Translate current state representations into the retro-futuristic visual language through controlled differences in:

- Emission.
- Brightness.
- Opacity.
- Edge contrast.
- Existing glow effects.
- Existing animation parameters.
- Existing elevation behaviour.

Document the exact visual hierarchy between states.

Implemented or active objects should remain prominent against the dark background, while catalogued and faint objects remain subordinate.

Attention and retirement states must retain their existing semantic distinction.

Do not introduce new states or change the rules governing transitions between them.

### L7 — Relationships and connections

Relevant existing captures:

- `l7-constellation-ribbons`
- `l7-focus-beams`
- `l7-serve-arcs`

Redesign existing connections as precise luminous vector relationships.

Use thin lines, restrained neon emission and subtle transparency to evoke digital signal paths.

Preserve:

- Existing endpoints.
- Relationship identities.
- Arc trajectories.
- Connection rules.
- Conditional visibility.
- Focus behaviour.

Different relationship types must remain distinguishable.

Avoid excessive bloom, thick laser-like connections or permanent visual clutter.

The visibility of relationships should continue to reflect existing interaction and data-state rules.

### L8 — Focus and targeting

Relevant existing captures:

- `l8-focus-halo`
- `l8-hover-reticle`

Use the targeting graphics in references 01–03 as the visual inspiration for these existing assets.

Refine the current focus and hover indicators into precise holographic targeting instrumentation.

Specify:

- Thin, sharp vector contours.
- Clearly defined brackets and boundaries.
- Controlled emission.
- High foreground contrast.
- Subtle existing transition effects.
- Consistent screen-space or world-space behaviour, as appropriate to the current implementation.

Retain existing reticle geometry and targeting functionality.

Do not add new targeting components.

---

## 7. HUD and diegetic interface treatment

Inspect the existing `captures/hud/` directory, overlay implementation, network chrome, labels, legend and interaction controls.

Redesign the existing internal HUD elements so that they visually belong to the same computational environment as the 3D scene.

Where compatible with existing functionality, use:

- Thin holographic frames.
- Translucent dark surfaces.
- Monospaced technical typography.
- Fine luminous borders.
- Subtle angled or perspective-aware visual treatments.
- Precise alignment.
- Minimal padding and compact information density.
- Existing targeting and focus indicators.
- Restrained technical markings.

The interface should evoke diegetic instrumentation rather than conventional floating cards.

However, decorative perspective treatments must not compromise text readability, pointer interaction, keyboard navigation or label positioning.

Preserve all existing controls, content, information and accessibility behaviours.

Do not introduce new waveforms, numerical readouts, holographic panels or decorative information solely because they appear in the reference images.

---

## 8. Colour and visual hierarchy

Develop a coherent colour system based on a predominantly dark environment with high-contrast neon foreground elements.

The following palette is an initial artistic direction, not an instruction to replace existing semantic colours.

| Visual role | Candidate colour |
|---|---|
| Absolute void | `#030307` |
| Deep violet background | `#0B0618` |
| Dark structural surface | `#141024` |
| Subordinate wireframe violet | `#514080` |
| Electric violet | `#905CFF` |
| Holographic lavender | `#C2A8FF` |
| Neon cyan | `#35E8FF` |
| Electronic teal | `#19DDB0` |
| Neon green | `#75FF48` |
| Electric magenta | `#FF39B5` |
| Primary technical text | `#DCD7F4` |

Derive the final palette from the repository's existing colour assignments and theme system.

For each colour role, define separate parameters where appropriate:

- Base surface colour.
- Edge colour.
- Emissive colour.
- Highlight colour.
- Face opacity.
- Edge opacity.
- Emissive intensity.
- Bloom contribution.

Establish the following general luminance hierarchy:

1. Focused and selected semantic objects.
2. Active semantic objects and important state indicators.
3. Cluster gems and relevant tier identifiers.
4. Authority rings and structural boundaries.
5. Secondary semantic objects.
6. Background wireframe.
7. Atmospheric effects.

The environment must never be brighter or more visually dominant than the information it contains.

---

## 9. Material and shader design system

Define a reusable material specification for the existing asset families.

At minimum, investigate the following material treatments.

### M01 — Void

Near-black background surfaces with subtle violet depth and restrained procedural variation.

### M02 — Environmental vector wireframe

Thin, partially transparent luminous lines with depth-dependent attenuation.

### M03 — Holographic substrate

Dark, semi-transparent existing structural surfaces with luminous contours and minimal surface illumination.

### M04 — Holographic obsidian

Semi-transparent crystalline bodies with colour-matched emissive facets and edges.

### M05 — Semantic glyph materials

High-contrast material treatments that preserve existing glyph geometry, colours and state distinctions.

### M06 — Relationship vectors

Thin emissive lines with controlled opacity and bloom.

### M07 — Holographic instrumentation

Dark translucent surfaces, crisp outlines and technical typography for existing HUD components.

### M08 — Focus and targeting

High-contrast vector materials for existing focus and hover indicators.

These are material treatment categories, not new scene assets.

For each applicable material category, specify:

- Compatible existing assets.
- Recommended Three.js material or shader approach.
- Base colour.
- Opacity.
- Transmission, where technically appropriate.
- Roughness and reflectivity, where applicable.
- Face emission.
- Edge emission.
- Fresnel behaviour.
- Blending mode.
- Depth testing and depth writing.
- Render ordering.
- Tone-mapping behaviour.
- Bloom participation.
- Performance considerations.
- Known rendering limitations.

Provide proposed parameter defaults and bounded tuning ranges.

Explicitly distinguish between values grounded in the existing implementation and values proposed for subsequent visual experimentation.

---

## 10. Post-processing and rendering

Inspect the existing rendering and post-processing pipeline before proposing changes.

Specify how the existing pipeline should support the redesign through:

- Selective bloom.
- Emissive material isolation.
- Precise edge rendering.
- Antialiasing.
- High-contrast colour grading.
- Restrained atmospheric attenuation.
- Subtle vignette treatment, if already available.
- Existing scanline or chromatic-fringe effects, where appropriate.

The objective is a crisp vector-rendered aesthetic, not a blurred neon aesthetic.

Avoid:

- Excessive global bloom.
- Heavy chromatic aberration.
- Large lens flares.
- Artificial film grain.
- Excessive screen distortion.
- Overly bright atmospheric effects.
- Loss of fine geometry.
- Excessive transparency stacking.

Investigate the impact of transparency, additive blending, render order and depth sorting on the cluster gems and structural surfaces.

Recommend technically robust solutions compatible with the existing Three.js architecture.

Maintain offline operation and the existing prototype build process.

---

## 11. Motion and interaction

Inspect the existing motion captures and animation implementations, including `captures/motion-18/`.

Preserve the current interaction model and animation responsibilities.

Where appropriate, refine existing motion to reinforce the sense of an active computational environment through:

- Restrained emissive modulation.
- Subtle existing pulsing effects.
- Smooth focus transitions.
- Controlled opacity changes.
- Existing relationship activation effects.

Do not introduce new animations or motion behaviours unless they are purely refinements of existing effects.

Avoid continuous decorative motion that competes with the information display.

Preserve:

- Camera rotation and zoom.
- Hover.
- Selection and focus.
- Catalogue visibility controls.
- Legend behaviour.
- Reset behaviour.
- URL-based state handling.
- Existing state transitions.
- Integration with surrounding JARVIS panels.

---

## 12. Asset redesign specification matrix

Create a comprehensive matrix containing every existing registered asset.

Use the following structure:

| Field | Required information |
|---|---|
| Asset ID | Existing registered identity |
| Layer | L0–L8 or existing overlay category |
| Source | Relevant file and implementation symbol |
| Capture | Existing visual reference |
| Current appearance | Description of baseline styling |
| Semantic responsibility | What the asset communicates |
| Immutable properties | Geometry, placement, semantics and functionality to preserve |
| Target appearance | Required retro-futuristic treatment |
| Material treatment | Applicable material specification |
| Technical changes | Shader, material, CSS or rendering adjustments |
| Parameters | Proposed defaults and tuning ranges |
| Dependencies | Related assets and rendering passes |
| Acceptance criteria | Observable and testable requirements |
| Regression risks | Potential functional or visual degradation |

Classify each asset into one of three categories:

- **Major visual redesign:** substantial material or atmospheric reinterpretation.
- **Minor visual refinement:** restrained styling changes to integrate with the new aesthetic.
- **Preserve unchanged:** no modification required.

Do not omit assets merely because they require no changes.

The matrix must demonstrate explicitly that the redesign covers the complete existing asset system without expanding it.

---

## 13. Visual quality and acceptance criteria

Define measurable and observable criteria for evaluating the eventual implementation.

### Aesthetic criteria

The redesigned network panel must:

- Clearly evoke retro-futuristic vector-based cyberspace.
- Feature a predominantly black or deep purple environment.
- Exhibit crisp, luminous geometric contours.
- Include subtle curved background wireframe characteristics.
- Maintain strong foreground/background separation.
- Display semi-transparent, colour-matched holographic obsidian cluster gems.
- Integrate existing HUD elements into a coherent holographic visual language.
- Avoid excessive bloom and decorative visual noise.

### Structural criteria

The redesigned network panel must retain:

- Existing asset registry identities.
- Existing asset inventory.
- Existing object geometries.
- Existing network topology.
- Existing spatial and semantic relationships.
- Existing tool and need glyph forms.
- Existing authority and tier structure.
- Existing data-driven positioning.

### Functional criteria

All existing interaction, visibility, selection, state and navigation behaviours must continue to function.

There must be no regression in existing asset contract, registry, legend-matching or smoke tests.

The integrated prototype must remain compatible with the existing JARVIS layout and build process.

### Performance criteria

Establish a measured performance baseline before implementation.

Define appropriate acceptance thresholds for:

- Frame rate.
- Frame-time stability.
- Draw calls.
- Shader complexity.
- GPU memory consumption.
- Transparency overdraw.
- Interaction responsiveness.
- Rendering at different viewport sizes.
- Rendering on high-DPI displays.

Do not propose arbitrary performance thresholds without considering the existing implementation and target hardware.

### Visual evaluation protocol

Use the existing capture infrastructure to define before-and-after comparisons at three levels:

1. Individual asset captures.
2. Composed network panel.
3. Fully integrated JARVIS layout.

Require consistent camera positions, viewport dimensions, data states and interaction states for comparisons.

Include representative captures of:

- Default network view.
- Individual cluster gems.
- Authority and structural layers.
- Tool and need glyphs.
- Different liveness states.
- Focused and hovered objects.
- Relationship overlays.
- Light and dark application themes.
- Full integrated layout.

Define high-resolution capture requirements, including native-resolution and 2× device-pixel-ratio evaluation where supported.

---

## 14. Required specification deliverables

Produce a specification containing the following sections:

1. Executive design brief.
2. Repository and current-state audit.
3. Visual reference analysis.
4. Retro-futuristic aesthetic principles.
5. Immutable design and functional contracts.
6. Layer-by-layer redesign specification.
7. Complete asset redesign matrix.
8. Colour and luminance system.
9. Material and shader specification.
10. Background wireframe treatment.
11. Holographic obsidian cluster gem specification.
12. HUD and overlay specification.
13. Rendering and post-processing specification.
14. Motion and interaction preservation.
15. Technical constraints and performance requirements.
16. Visual evaluation protocol.
17. Acceptance criteria and regression tests.
18. Implementation sequencing and dependency analysis.
19. Open design decisions requiring owner approval.

Recommend a logical implementation sequence that allows individual material and asset changes to be evaluated before they are composed into the complete network panel.

Use the existing repository's documentation conventions and specification directory structure.

If no appropriate location already exists, use:

`.scratch/jarvis-network-panel-design/specs/retro-futuristic-cyberspace-redesign.md`

Do not overwrite existing specifications or prototype versions.

Do not modify source code, generate replacement assets or implement experimental prototypes during this specification-writing task.

---

## 15. Final instruction

The result must be sufficiently precise that a separate implementation agent can execute the redesign without having to reinterpret the artistic direction.

Avoid vague requirements such as “make it more futuristic”, “add more neon” or “make it look holographic”.

Translate every important aesthetic requirement into asset-specific, technically actionable and visually verifiable instructions.

When a decision depends on an unresolved artistic preference, technical limitation or conflict with an existing asset contract, document the issue explicitly rather than silently changing the existing system.

The central principle is:

**Same network. Same geometry. Same semantics. Same functionality. A fundamentally different visual language.**

The final network panel should feel like a retro-futuristic holographic computational observatory: a dark cyberspace environment in which precise neon vectors, translucent geometric surfaces, crystalline cluster gems and technical instrumentation reveal the architecture of the JARVIS agentic system.