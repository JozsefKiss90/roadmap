# Designer brief · The Obsidian Obelisk

Create a high-fidelity Figma prototype and a set of publication-quality concept images for the **Agentic OS tool framework**. The first desktop frame should read as a single polished obsidian body sectioned into eight horizontal plates. At closer range, the viewer should see cells cut into the same stone and coloured crystal cubes that communicate each tool’s decision step.

Use Figma MCP to inspect the target file and work with its design context. Use an available Figma plugin or MCP write capability to build editable frames, components and prototype links. Use image generation or 3D rendering for material studies, lighting references or isolated surfaces. Build text, marks, controls and data geometry as editable layers. If the connection cannot write to Figma, deliver an import-ready package with named layers, frame dimensions and asset placement notes, and state which Figma operations were unavailable.

## Lock the geometry before styling

Use `obsidian-obelisk-prototype-blueprint.md` as the design brief. Use the framework screenshots for camera pose, composition and UI placement, and the black-glass specimen for its dark core, polished edge and readable side face. Use the [Roadmap repository](https://github.com/JozsefKiss90/roadmap) to obtain the reference geometry where available.

Start by aligning an unstyled frame to the reference at the same viewport and camera pose. Overlay the two to check the eight tier positions, 55 cell footprints, variable plate lengths, gaps and fixed tool centers. Preserve decision-step ordering and derive counts from the graph chosen for the comp. Use the same graph snapshot for each before-and-after pair. If only the screenshots are available, trace the visible geometry and label the result as a screenshot-based study.

## Build the materials in this order

1. **Obsidian plates.** Keep the existing horizontal profiles and shared left alignment. Build a dark, mostly opaque top face, a visible side face below the existing top plane and a crisp chamfer. Start with `#0D0D0E` for the stage, `#1A1B20` for the top face and `#101116` for the dark side face. Use one broad, cool-neutral light from the upper left. Let a soft reflection line up across several separated plates. Create quiet, moderate and bright edge variants at identical geometry, camera and exposure. Carry forward the quietest version whose thickness and tier gaps are still visible with glow off.
2. **Inset cells.** Use the same obsidian with a darker floor, a square inner bevel and a weaker reflection inside the recess. Compare a compact cell beside a dense one. Keep their boundaries and tool centers precisely aligned with the baseline.
3. **Crystal cubes.** Give each tool the same cube proportions and orientation, with a tinted or smoked core and restrained facets. Preserve the four glyphs at overview scale. **Committed** is solid green. **Planned** has a strong cyan outline. **Optional** has a fine muted lavender outline. **Guarded** has pink dashed corners with open mid-edges. At close range, show the crystal sides and bevels. At overview size, prioritize the original glyph silhouette when the facets become too small to resolve.
4. **Tier index.** *Superseded on 2026-11-28: not to be built. The tier titles stay in the scene as built, and the mobile tier picker is dropped; see `DESIGN.md` and ticket 24.* Replace the desktop tier-title column with eight screen-aligned rows, T7 through T0. Each row pairs an equal-sized polished onyx obelisk with the existing tier code, full title and count. Give the current tier a pale marble plinth and a clear active indicator. Keep the labels horizontal and use Instrument Serif for desktop tier titles, Geist for controls and Geist Mono for codes and counts. On mobile, use a compact picker that opens the same eight rows.

Keep reflection and glow subordinate to the information. Use localized highlights so adjacent cubes, cell boundaries and tier gaps stay distinct. Keep the search, filters, legend and detail panel crisp and quiet.

## Deliver these final frames

| Frame | Figma size | PNG export | What it proves |
|---|---:|---:|---|
| Desktop overview | 1920 × 1080 | 3840 × 2160 | The eight sections read as one body, and the tier index and legend remain readable. |
| Focused T6 tier | 1920 × 1080 | 3840 × 2160 | Dense cells stay legible and the active tier is apparent. |
| Four-step material study | 1600 × 1000 | 4800 × 3000 | At matched scale, all four glyphs retain their silhouettes and show the crystal finish. Use real marks with the legend in the same frame. |
| Mobile tier picker | 390 × 844 | 1170 × 2532 | The picker fits above the wrapped stack, and touch rows have at least 44 × 44 px targets. |

Link the desktop prototype from **Stack → T6 → cluster → Stack**, and link the mobile picker from opening the list to selecting a tier. Show default, hover, keyboard-focus and active variants for the index row. Keep the before-and-after overlay and three plate-lighting variants on a separate review page.

## Verify before handing off

Inspect the exports at intended display size and at 100%. Check that text and contours are sharp, that guarded dashes stay open, and that adjacent glows never merge. Use pixel alignment for screen-space UI and consistent antialiasing for the oblique geometry. Check ordinary text at **4.5:1** and meaningful non-text cues at **3:1** against the composited background. Export the PNGs at the stated dimensions directly from the source frames, using native-resolution raster assets where needed. Return the editable Figma deliverable, the prototype link, the four PNGs and a short note naming the chosen edge treatment and any geometry reconstructed from screenshots.