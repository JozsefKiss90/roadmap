# 04: Standalone verification and visual refinement

**Status:** ready-for-agent

**Blocked by:** 03

- [ ] Independent geometry, factory and scope checks pass at the reviewed commit.
- [ ] Drawn captures show sphere-quality particle rendering and one target-like golden electronic diamond.
- [ ] Owner signs the exact standalone candidate and evidence before integration.

## Operator review

In an isolated, reviewer-owned scratch copy of the exact candidate (with prototype dependencies), temporarily register `l3-rez-bipyramid`: mirror the L3.4 import, `BUILT` member and `ASSETS` row in `src/registry.ts` using `L3.5`/`rez-bipyramid`. That local staging registration is never part of the candidate. Keep the unmodified candidate's scope evidence. This reuses the normal asset page instead of adding a new renderer or harness.

From the staging repo root set `P=.scratch/jarvis-network-panel-design/prototype`. Run `scripts/q rez-review-build -- npm --prefix "$P" run build:asset -- l3-galaxy-centre l3-rez-bipyramid`, `scripts/q rez-review-check -- npm --prefix "$P" run check -- l3-rez-bipyramid`, and `scripts/q rez-review-capture -- npm --prefix "$P" run capture -- l3-rez-bipyramid l3-galaxy-centre`. Use the original local images from the operator checkout if unavailable in the clone. Use the existing `scripts/page.mjs` `openAsset`/`settle` for targeted frames or open the HTML directly for interactive review. Ensure the render is scheduled per [packet](../packet.md); force `--use-angle=swiftshader --enable-unsafe-swiftshader` in the reviewer launch when marking evidence as software (the stock launcher alone does not force the renderer). Record renderer, viewport, DPR, fragment and candidate hash. For true paper scene capture, build a second reviewer-only page with `look.sceneTheme:'light'` (override in the staging copy's `src/look/index.ts`, no changes to shipped sources).

Required evidence: 720², `three-quarter`, dark/high/reduced still; same view dark/low; real paper dark-ink still; side view (lower tip and rear facet legibility); panel view at 808×640; two full-motion frames at least .4 s apart plus interactive judgement of the direction. At normal zoom and panel scale assess:

1. `pyramids.jpg`: one elongated diamond, two pointed halves and deep facets; at the primary view apparent height roughly 1.25–1.65× **shell** width (ignore lanes), both tips visible and distinct from the equatorial crossing. One equator-local bundle of parallel, broken +X light packets; no orbit, scene-wide beam or extra silhouette.
2. `pyramids.jpg`: orange body moving toward gold at the equator and selective edge/grain highlights. Black gaps remain between grains, upper/lower contrast stays legible, and upper half and equator carry the reference's energy. No solid emissive triangles, pure wireframe or generic wandering cloud.
3. `sphere.jpeg` and approved sphere page: graded small/large grains, soft sprites with crisp point cores, near/far layering and faint hollow interior. Overlap blooms selectively without swallowing the silhouette. At panel size the body still reads as a 3D diamond. Low tier still reads as the same asset; paper keeps plane separation under multiply blend.
4. Browser facts via `window.assetPage` after ready and after drawn frames for changes: `drawCalls()===1`, high bloom contains the named point batch, low composer is off, reduced signatures stabilize and full signatures change without changed geometry; clean console/network; teardown returns to renderer memory baseline. Screenshots are for human judgement only.

If needed, supply Qwen a short diagnosis keyed to a failing rubric item and specific property (e.g. lower-normal alpha or tail gain). One refinement, then one corrective attempt at most; capture again and stop for owner judgement. Never tweak after approval; a different candidate requires a renewed verdict. Owner records one plain line in Comments in the form `Owner verdict: approved <40-character candidate commit> <64-character capture manifest SHA-256>` (use `rejected` for rejection), followed by reviewer, date, evidence location and rationale. Commit the verdict before compiling 05; the compiler requires the latest verdict to approve the exact pinned asset bytes. No agent sets `approvedVersion` or writes the verdict.

## Comments
