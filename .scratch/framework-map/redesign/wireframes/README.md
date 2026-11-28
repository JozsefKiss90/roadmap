# Wireframes of the redesign

Made by `build-wireframes.mjs` in this folder, in place of the Figma file of ticket 22 while the Figma MCP takes no calls. Run it again after the built map changes.

| Screen | Size | Camera preset | Fragment | Files | What it shows |
|---|---|---|---|---|---|
| `3D_STAGE/DesktopOverview` | 1920×1080 | `stack` | `(none)` | `desktop-overview-1920x1080.html`, `.png` | The stack at rest. Every plate, cell and tier title stands where the map draws it today. |
| `3D_STAGE/FocusedTierT6` | 1920×1080 | `tier` | `tier=T6` | `focused-tier-T6-1920x1080.html`, `.png` | The T6 tier. The cluster names and their leaders stand where the map draws them today. The tier above is faded, as the map fades it. |
| `3D_STAGE/ClusterWithCard` | 1920×1080 | `cluster` | `tier=T6&select=tool:serena` | `cluster-with-card-1920x1080.html`, `.png` | One tool chosen, so the map stands at its cluster and the detail card is open. The camera fit is the one the map uses today. The names the map draws at this distance are left out. |
| `3D_STAGE/PhoneOverview` | 390×844 | `stack` | `(none)` | `phone-overview-390x844.html`, `.png` | The stack at rest on a phone held upright, with the wrapped tiers and the bar as built. |

- **Where things stand.** Plates, cells, tier titles, cluster names and panels are measured from the built map. Nothing is moved.
- **What is new.** The plates are solids in the colours of `DESIGN.md`: a top face, the side faces that show, and a rim line. A plate is 0.24 of a mark's pitch thick, under its top face.
- **What is left out.** The marks, the light and the reflection. They belong to the scene (ticket 23).
- **Layer names.** Each element has the name it would have in Figma in `data-layer`. Each stage has `data-cam-preset` and `data-scene-spec` (`framework-map/src/scene-spec.json`).
