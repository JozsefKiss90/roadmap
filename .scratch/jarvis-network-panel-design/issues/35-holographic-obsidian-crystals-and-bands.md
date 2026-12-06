# 35: Holographic obsidian crystals and bands (S3)

**What to build:** The cluster gem (L4.1) becomes the direction frame's vertical holographic obsidian crystal (spec revision 3, D7):
- a seeded faceted hull drawn in two translucent passes;
- a dark violet interior with lavender edges;
- vertex nodes and interior specks on lit crystals;
- a two-ring projector pad under each lit crystal.

The legend's cluster icon (L5.3) shows the same crystal. The cluster bands (L4.2) become the frame's bracket arcs in `tile.hot`. The glint and the focus sweep are re-expressed on the new gem.

**Blocked by:** 32

**Status:** resolved

**Read first:** spec D0, D7, D13. The S0 drawings `crystals` and `brackets`. Then the direction frame images and references 03 and 04 (the owner's gem references).

- [ ] At the rest camera, dark, high tier, the composed real panel matches the frame for these entries (AC-9). A close-up capture of lit and unlit crystals sits beside a crop of the frame
- [ ] Two passes, neither writing depth, front α < 1; 13-point hulls seeded by cluster id; lit crystals are taller and wider than unlit ones. Bloom takes edges and nodes only. Nothing on a crystal is opaque pink
- [ ] 57 crystals, the lit rule, picking, hover and focus behave as today. The glint becomes one travelling bright edge, and the focus sweep a pad-ring pulse. Their periods are unchanged (9 s and 0.9 s), they are static under reduced motion, and they are recorded `[designed: 35]`
- [ ] Crystals do not overlap on screen at either polar limit; no sorting artefact is visible at the rest camera or at the limits
- [ ] L5.3 draws the crystal in the shared legend renderer at least 22 device px tall at DPR 2, with lit and unlit distinguishable
- [ ] L4.2 brackets match the frame's arcs and end ticks, in `tile.hot`, and keep today's band geometry
- [ ] Light theme, low tier (no bloom) and both viewports: the crystal still reads as dark translucent glass with lavender edges
- [ ] Anchors equal the baseline. Every touched entry is one version up and `in review`. Nothing is approved. Values are look parameters with ranges and the colours are D6 roles
- [ ] This ticket's `check-21` section (with the spec's gem assertions), coherence, typecheck, `npm test`, the asset page checks and `check:meta` pass. The composed capture set is attached

## Comments

**2026-12-07, owner:** approved as it stands, with every deviation and open question in `issues/40-report.md` accepted unchanged; promoted to layout v2 (`prototype/layout/versions/jarvis-layout.v2.html`). Closed.
