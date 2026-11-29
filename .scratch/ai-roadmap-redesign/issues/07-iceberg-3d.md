# 07: Iceberg in 3D

**What to build:** The page "The visible exposure is a fifth of the whole". The owner sees a 3D iceberg whose part above the surface is the visible exposure and whose part below is the hidden exposure, each with its share of wage value and its money value (Project Iceberg), so that the difference is felt, not read. The volumes are in proportion to the values in the ledger.

Use the 3D pattern set by the AI stack page.

**Blocked by:** 05 (the 3D pattern and the still fallback).

**Status:** done

- [x] The parts above and below the surface are sized in proportion to the ledger's values, and both values with their wage totals are labelled
- [x] The page is graded modelled and states that the index measures technical exposure, not displacement or adoption timing
- [x] A still version made with the diagram-design skill carries the same claim ids and is shown under reduced motion, when 3D cannot start, and in the exported image
- [x] Motion never hides a value that the still shows
- [x] The page passes the per-page checks, uses tokens only, and the implementing agent reports the frame rate and has viewed the exported image

## Done

- The page is page 7, `visible-is-a-fifth` (exposure act, modelled), in `infographics/src/pages/visible-is-a-fifth/`. `iceberg.ts` describes the two solids, their words and claim ids once; the still and the 3D scene both read it.
- Proportion: the iceberg is two faceted solids that meet at the surface. The depth of the part below is fixed and the height of the part above is solved from the volumes of the two meshes, so volume above to volume below is 2.2 to 11.7 (`ice-surface-share` to `ice-hidden-share`) for the shapes as drawn; the build fails if it is not. A stacked bar beside the iceberg draws the same two shares as lengths on one scale.
- Labels: each part carries its share of US wage value and its money value (2.2% and about $211 billion; 11.7% and about $1.2 trillion), with 1.9 million workers, the fivefold ratio and the 151 million simulated workers. All nine ledger rows the page plan gives page 7 are drawn.
- The page is graded modelled. Its lede says the Iceberg Index measures technical exposure and does not measure displacement or when adoption happens (`ice-technical-exposure`, `ice-not-forecast`); the drawing repeats both under the iceberg, so the standalone still says it too.
- The still is `diagrams/07-visible-is-a-fifth.html`, written by `infographics/scripts/drawings/07-visible-is-a-fifth.ts`, made with the diagram-design skill: its exploded axonometric type's projection, faces, label column and one focal part, as a declared variant (faceted solids parted by the water surface, not rounded prisms pulled apart), with a stacked bar of the two shares. It passes the skill's `self_check.py` and `verify_geometry.py`. The exported image is `export/07-visible-is-a-fifth.png`, viewed: no overlap, no clipped text.
- The 3D scene is `Iceberg3D.tsx`, after the pattern in `src/three/Drawing3D.tsx`: an orthographic camera at the still's view, so at rest every face and leader lands where the still draws it. On arrival only the part above the surface shows and the part below grows down to its depth; "Hide what is below" and "Show what is below" repeat it; dragging turns the iceberg and lowers the view. The words are the still's own `<svg>` over the canvas and never leave, so motion hides no value the still shows.
- Frame rate: 59 fps (p95 frame 17 ms) on the owner's laptop (RTX 4060 Laptop GPU, Chrome, 1920x1080) while hiding, showing and turning; 32 fps (p95 frame 67 ms) with Chrome's software renderer (SwiftShader), the floor for a machine with no usable GPU.
- Check: every measurement passes with the page in the set, except measurement 9, the expected failure that waits for page 18 (ticket 10). The page has 52 words outside the drawing's labels.
- Shared files: one import and one line each in `infographics/scripts/draw.ts` and `infographics/src/plan.ts`. Nothing else shared was changed.
- Found on the way, not changed: page 3's leaders are misplaced while its stack is being turned, because `Stack3D.tsx` projects them before the camera's matrices are brought up to date. `Iceberg3D.tsx` calls `camera.updateMatrixWorld()` before projecting; the same line fixes page 3.
- For the owner: the ledger notes that the paper does not say plainly whether the 11.7% includes the 2.2%. The iceberg draws them as two separate volumes, as the ticket asks, and the headline calls the visible exposure "a fifth of the whole" as the page plan has it (2.2 is 19% of 11.7, and 16% of the two added together).
