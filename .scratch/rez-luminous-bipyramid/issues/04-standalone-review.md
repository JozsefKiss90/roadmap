# 04: Standalone verification and visual refinement

**Status:** ready-for-agent

**Blocked by:** 03

**What to build:** Reviewer-owned visual verification of the accepted 03 candidate. Qwen runs only if the reviewer writes a bounded diagnosis (executable brief: [04.brief.md](04.brief.md), compiled with the notes file). If 03 is approved as-is, skip Qwen and record the 03 candidate here.

## Ticket card

| | |
|---|---|
| Reuse | Accepted 03 asset in full; the normal asset page, `build:asset`, `check`, `capture`, `scripts/page.mjs` `openAsset`/`settle` via a staging-only registration (no new renderer or harness) |
| Transform | Only what the diagnosis names: look `p`/`g` values, shader gain constants, view presets, the six `rezBipyramid*` hex values |
| Preserve | All 03 invariants; sampler sealed; no lifecycle/identity/metadata status/registry change; palette lines unchanged except hex |
| Context | Reviewer diagnosis (≤4,000 bytes), spec starting values, sphere shading excerpt `factory.ts:147–178`, sphere look 35–57 |
| Files | Same write set as 03 (palette: hex values only); seal `bipyramid.ts` |
| Checks | Agent: quiet `typecheck`. Independent: geometry + factory oracles, hex-only palette diff, G-H1, G-H2; then reviewer captures and owner verdict |
| Timebox | 1,200 s runner; 6k generated; 90k logical input target; at most two targeted visual passes in total |

## Acceptance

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

### 2026-12-15 — standalone candidate awaiting owner review

Candidate `7a3676de82c9113a1e2568f7bfd6c7abbf202409`. Local evidence `.scratch/.logs/rez-7a3676d/`, `manifest.sha256` digest `b98cfe6c3ffb15d4983c89731c427239c31444d014ab60779c417686ecccb8c7`. Open `preview.html` for motion, `paper.html` for real paper. PNGs and JSON record the views and browser facts (SwiftShader, DPR 1, 720² except 808×640 panel).

Pass 1 vs abd7a86, rubric 1–3: projected lanes collapsed into one stripe, the side controls covered the tip and paper facets were faint. In `meta.ts` moved three-quarter from [.95,.49,1.65] to [.77,.19,2.03] and side Z 1.80→2.15. In the look, face alpha .10→.19, Fresnel .08→.10, edge .10→.14, lower .65→.70, emission 1.1→1.4, band alpha .24–.50→.18–.65. Both tips clear the controls and the broken crossing is more legible. Low tier is dimmer. Owner to judge visual match and motion direction.

Direct `scripts/q` runs passed: rez04-types, rez04-tuned (stage 04 oracle), rez04-scope (all five staged files byte-equal to commit), rez04-build, rez04-browser, rez04-review-frames, rez04-paper-final-build, rez04-paper-final and rez04-frozen. One draw, high bloom membership, low composer off, unchanged geometry, reduced freeze/full motion change, clean console/network and memory back to baseline. Temporary registration and light override only in reviewer copy. JLCP1 runner metrics and gate verdicts unavailable in direct mode.

2026-12-15 — Owner response in the direct OpenCode session to the preview above: “yes approved”. `rez05-evidence` verified manifest `b98cfe6c3ffb15d4983c89731c427239c31444d014ab60779c417686ecccb8c7` and its files; `rez05-seal` verified no source changes since `7a3676de82c9113a1e2568f7bfd6c7abbf202409`.
