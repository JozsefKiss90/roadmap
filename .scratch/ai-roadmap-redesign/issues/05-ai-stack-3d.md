# 05: AI stack in 3D

**What to build:** The page "A few inputs sit under everything". The owner sees the AI stack as layers and pulls them apart in 3D to see who controls which input (OECD competition paper, figure 3).

This is the first 3D page and sets the pattern for the other two (the iceberg and the scale): Three.js through React Three Fiber inside the single self-contained file, as in the obelisk prototype; a still version that says the same thing; and the rule for when the still is shown (reduced motion, 3D unable to start, the exported image).

**Blocked by:** 02.

**Status:** done

- [x] The stack renders in 3D and its layers separate and close on the owner's action; each layer names who controls it, from ledger rows
- [x] A still version made with the diagram-design skill (exploded axonometric or layer stack) carries the same claim ids as the 3D version
- [x] The still is shown under reduced motion, when 3D cannot start, and in the exported image
- [x] The 3D code ships inside the single file; no request leaves it and the console shows no error
- [x] The probe reports when the drawing's motion has settled, and the export waits for it
- [x] The drawing takes its colours from the named tokens
- [x] The page passes the per-page checks, and the implementing agent reports the frame rate observed on a mid-tier laptop
- [x] The way a later ticket adds another 3D page is written down briefly beside the code

## Done

- The page is page 3, `few-inputs-under-everything` (shift act, conceptual), in `infographics/src/pages/few-inputs-under-everything/`. `stack.ts` describes the parts, their words and claim ids once; the still and the 3D scene both read it.
- The still is `diagrams/03-few-inputs-under-everything.html`, an exploded axonometric written by `infographics/scripts/drawings/03-few-inputs-under-everything.ts`. It passes the diagram-design skill's `verify-exploded.py`, `self_check.py` and `verify_geometry.py`. The exported image is `export/03-few-inputs-under-everything.png`.
- The 3D scene is `Stack3D.tsx`: the slabs under an orthographic camera set to the still's 2:1 dimetric view, so at rest every slab and leader lands where the still draws it. Its words are the still's own `<svg>` laid over the canvas with the solids hidden, so the two carry the same claim ids by construction. It opens on arrival; "Close the stack" and "Pull it apart" close and open it; dragging turns it a little.
- The 3D pattern for tickets 07 and 10 is written at the top of `infographics/src/three/Drawing3D.tsx`.
- Frame rate: 60 fps (p95 frame 17 ms) on the owner's laptop (RTX 4060 Laptop GPU, Chrome, 1920x1080) while opening, closing and turning; 27 to 47 fps with Chrome's software renderer (SwiftShader), the floor for a machine with no usable GPU.
- Who controls each layer: the ledger names a holder for one layer only. The application layer carries "OpenAI, Google, Anthropic: over 84% of measured agent use, May 2026" (`comp-concentration-84`, now also on page 3). Compute, data and talent carry the earlier work's access risks (`comp-key-inputs`); the other layers say "The paper names no supplier" (`comp-bottlenecks`).
- Shared changes: `comp-concentration-84` names page 3 in the ledger and the page plan; `probe.ts` gains `report.moving`; measurement 5 skips a fill in the ground's own colour (the exploded view's opaque base), which is not a mark. The conceptual grade's mark (a dashed outline) is in the page's `page.css` until the grade marks are gathered in `styles.css`.
