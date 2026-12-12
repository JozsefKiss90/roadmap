# Design brief: L1 `l1-signal-aurora` (task N01; also N02, N03 and N08)

- **Status:** APPROVED by the owner on 2026-12-12 (JQS-09), with every recommended open choice taken (see "Owner decisions")
- **N_BASE:** `f02d079` (provisional until T-JQS-3 freezes the N fixtures)
- **Concept (approved):** an animated ribbon band of light around the galaxy rim at layer L1.
- **Citation key:** `proto/` = `.scratch/jarvis-network-panel-design/prototype/` at `f02d079`. `rev3` = `.scratch/jarvis-network-panel-design/specs/retro-futuristic-cyberspace-redesign.md` at `f02d079`. "Measured" means measured on 2026-12-12 on a `git archive f02d079` copy, with Node 22.23.5 on an AMD Ryzen 9 9950X.

## Geometry

The ribbon is one closed band around the y axis. It stands above the plane: a vertical curtain whose crest may wave.

| Fact | Requirement | Derivation |
|---|---|---|
| Nominal radius | R0 = 516 layout units = **5.16 world** | The midpoint of the two orbit radii `halos: [492, 540]` (`proto/src/layout/existing.ts:49`), times `S = 0.01` (`existing.ts:32`) |
| Radial band | Every vertex has hypot(x, z) in **[5.10, 5.40]** | Inner edge: the tier stacks sit at `STACK_R = halos[0] + 10` = 5.02 (`proto/src/assets/l1-rim-glow/stacks.ts:15`). Their cubes are 0.075 wide (`rev3:289`), so they reach 5.0575; 5.10 leaves 0.04 of clearance. Outer edge: `halos[1]` = 5.40, which is inside the notes-label anchor at 545 → 5.45 (`existing.ts:50`) |
| Height | Every vertex has y in **[0.05, 0.50]** | Floor: the L3.2 particle halo lies at y 0.03 ± 0.01 (`rev3:256`). Ceiling: seen from the panel camera at (0, 10.32, 13) (`proto/src/asset-meta.ts:34`), a point at r 5.10, y 0.50 projects to r 4.70 on the plane. That is outside the dial at `sigilRing: 462` = 4.62 (`existing.ts:44`), so the front of the ribbon never covers the dial. A crest of 0.60 would project to r 4.61 and cover it |
| Band height | At every angle, top y minus bottom y is in **[0.12, 0.40]** | Weakly grounded (see Open choices) |
| Smoothness | At least **128** distinct angles around the ring, and a closed seam: the ribbon's two ends meet within 1e-4 | The panel camera has fov 30 (`proto/src/meta/panel.ts:106`) and stands about 12.96 from the front rim, which gives about 92 px per world unit at 640 px height. With 128 segments the chord sagitta is 5.16 × (1 − cos(π/128)) = 0.0016, about 0.14 px |
| Vertex ceiling | At most **4,096** position vertices in total (the sum of each geometry's `position.count`). Suggested: 256 × 4 rows = 1,024 | For scale (measured): L3.2 orbit halos 1,400, L3.4 galaxy centre 6,824, L1.4 rim glow 40 (instanced), L1.3 ambient glow 530 |
| Draw calls | `budget.calls ≤ 2` (N01-AC2). Recommended: **1** (one mesh, one material). Low tier: **0** (see Material) | Panel totals at N_BASE, measured with `check-meta-21 --only 02`: **high 34** of its baseline 38 (`proto/captures/redesign-21/baseline.json:1310`), headroom 4. **Low 34** of 32 (`baseline.json:1311`), headroom **−2**: already failing, which is N06's defect. Geometries 37 of 39 + 3 (`proto/scripts/check-21/02-budget.mjs:17`), headroom 5. Textures 18 of 21, headroom 3 |
| Textures | It creates **no texture**. The band is procedural | Texture headroom is 3. The chunks rule is "no chunk … reads a texture" (`proto/src/look/glsl.ts:8`) |
| Pick | No `pick`: the band is ambient, not functional | `proto/src/contract.ts` (AssetHandle.pick is optional) |

## Material

- **Palette keys (existing, in both themes and in `PALETTE_GROUPS` through `DIRECTION_NAMES`, `proto/src/look/palette.ts:585-591, 615`):**
  - Base: `crystalSpeck`. Dark #9A84FF (`palette.ts:296`), light #4D01B2 (`palette.ts:531`).
  - Crest: `orbitSpeck`. Dark #D8CCFF (`palette.ts:298`), light #4A2C99 (`palette.ts:532`).
  - These two belong to the lavender family of the L3.2 halo, which already fills this band. The band must not use `voxelLit`/`voxelEdge` (the tool and stack semantics), `tileHot` (the active liveness mark), the decision-class colours, or any `RETIRED_STRUCTURE_KEYS` key (`palette.ts:612`). It adds no new key.
- **Theme:** the scene is painted in `SCENE_THEME = 'dark'` whatever the page theme (`proto/src/look/levels.ts:35`). The `light` state must still build and resolve every colour through `look.colour('light', …)`.
- **Bloom: not on the bloom layer.** The asset stays on `layers.base` (0) only and is never enabled on layer 11 (`levels.ts:17`).
  - Why: D5 lists the bloom members (`rev3:193`), and `check-meta-17`'s allow-list is exactly D5's members as built (`.scratch/jarvis-network-panel-design/issues/40-report.md:52-54`).
  - An ambient L1 band is not among them, so under N03 it would fail check-meta-17.
- **Emission and luminance:**
  - Emission is at most `EMISSIVE.glow` = 1.25 (`levels.ts:13`).
  - The crest's peak D12 index (`look.index({colour, emission, alpha})`, `proto/src/look/report.ts:132`) must lie in **[0.25, 0.45]**. That is the rank-4 range of the L1 rim contour (`report.ts:195`).
  - Measured: `orbitSpeck` at emission 1 and α 1 gives an index of 0.319. So emission × α for the crest must be in [0.78, 1.41]; for example 1.25 × 0.9 gives 0.36.
  - The base fades to α 0 at the bottom edge and at the top edge.
- **Blending:**
  - `AdditiveBlending`, `transparent: true`, `depthWrite: false`, `depthTest: true` (the disc, stacks and gems hide it where they stand in front).
  - `side: DoubleSide`. `toneMapped: false`, as every emissive look material.
  - It is not a full-view layer: D16 allows that only to the platform (`rev3:369`).
- **Low tier fallback:** on `tier: 'low'` the group is hidden (`visible = false`, 0 calls).
  - The precedent is L0.4, which is "shown only on the high tier" (`rev3:252`).
  - The low tier is already 2 calls over its budget (above). The alternative is in Open choices.
- **Look file:** do not add `src/look/assets/l1-signal-aurora.ts` in N01.
  - `proto/src/look/assets.test.ts:36-37` fails any look file that names no registry entry, and N01 does not register.
  - Keep the numbers in the asset folder until N02.

## Animation

- **Form:** the crest height and the brightness travel around the ring as a slow wave. It has k crests (k a whole number in [3, 7]) and moves at an angular speed of 2π / (k · P), so the shape repeats every P seconds. There is no hue cycling.
- **Period:** **P in [12, 30] s.** Every periodic component is a harmonic of 1/P, so the whole band repeats exactly every P.
  - Lower bound: P stays well clear of the semantic liveness periods 1.2, 2 and 6 s (`proto/src/assets/l6-liveness/form.ts:23-26`), so the band never reads as a status pulse.
  - Upper bound: P stays far faster than the L3.2 creep of 600 s (`proto/src/look/assets/l3-orbit-halos.ts:46`), so the motion is visible within the 800 ms check window (`proto/scripts/check.mjs:23`).
- **Measurable period:**
  - The time state is wrapped to the period, for example a uniform `uPhase = fract(t / P)`, not an unbounded clock.
  - So `motionSignature` (`proto/src/contract.ts:201`) at t0 + P equals the one at t0, number for number within 1e-4, and differs at t0 + P/2.
- **Reduced motion:** `update(dt, { reduced: true })` changes nothing. The band holds its phase-0 pose and stays visible. `motionSignature` is identical across frames on both tiers (`check.mjs:107-117`).
- **Update cost:** the median per call of `update(1/60, state)` must be **≤ 5 µs**.
  - Method: Node 22.23.5, high tier, first state, 500 warm-up calls, then 5 runs of 2,000 calls; take the median of the run means.
  - On another host the bound becomes ≤ 1.75 × the median of `l3-galaxy-centre`, measured in the same process.
  - Measured references: L3.2 orbit halos 0.16, L0.4 shooting star 0.12, L1.4 rim glow 0.35, L3.4 galaxy centre 2.90, L5.5 free note 4.15 µs.
  - In practice this means the wave runs in the vertex or fragment shader, driven by uniforms, with no per-frame rewrite of the position buffer.

## States and views

- **States** follow the L1.3 pattern: dark and light, painted the same (`proto/src/assets/l1-ambient-glow/meta.ts:14-17`).
  - `dark` is first, theme `dark`.
  - `light` has theme `light`.
  - There are no hover or focus states: L1.4's tier states belong to the stacks (`proto/src/assets/l1-rim-glow/meta.ts:18-23`), and this band has no pick.
- **Views:** `DEFAULT_VIEWS`, namely `panel` (0, 10.32, 13), `top` (0, 16.6, 0.01) and `side` (0, 1.2, 16.6) (`proto/src/asset-meta.ts:33-37`). Either omit `views` or list exactly these three.
- **Meta:**
  - `version: 'v1'`, `status: 'in review'`, `approvedVersion: null`. The type requires the field (`asset-meta.ts:47`), so "no approvedVersion" means null.
  - `animated: true`, `budget: { calls: 2 }` or less.

## Acceptance criteria

| ID | Criterion, with this brief's numbers | How the held-out evaluator measures it |
|---|---|---|
| N01-AC1 | `src/assets/l1-signal-aurora/factory.ts` exports an `AssetFactory`. `checkHandle` (`contract.ts:155`) returns `[]`. The folder has no React, DOM or `document`/`window` import | Node unit test builds `factory({theme:'dark'}, look)`; an import lint over the folder |
| N01-AC2 | `meta.ts` has the states `dark` and `light` (dark first) and the views `panel`, `top` and `side` at the `DEFAULT_VIEWS` positions. `budget.calls ≤ 2`, `animated: true`, `version 'v1'`, `status 'in review'`, `approvedVersion: null` | Node unit test on the imported meta |
| N01-AC3 | Every colour comes from `look.colour` with the keys `crystalSpeck` and `orbitSpeck` (or other existing keys that are in both themes and in `PALETTE_GROUPS`). No hex literal in the folder. No new palette key; any new key would have to be in both themes and in `PALETTE_GROUPS` | Grep the folder for hex and `new Color(`; the existing palette tests (`look.test.ts`, `assets.test.ts`) stay green |
| N01-AC4 | With `reduced: true`, `motionSignature` is identical over 800 ms on both tiers. With motion on, it changes | `check l1-signal-aurora` steps 3 (`check.mjs:107-128`), with a harness registry row (see Open choices) |
| N01-AC5 | Low tier: no composer; draw calls ≤ 2 in every state × view (recommended 0). High tier: ≤ 2 (recommended 1) | `check` step 4, plus `assetPage.drawCalls()` per state × view on both tiers |
| N01-AC6 | `dispose()` returns `renderer.info.memory` geometries and textures, and `renderer.info.programs.length`, to the page baseline. Mounting adds 0 textures and at most 2 geometries | `check` step 5 (`check.mjs:144-158`), extended to count programs |
| N01-AC7 | `build:asset l1-signal-aurora` writes one offline file. The page signals ready, with no console error and no network request | `check` with the harness registry row |
| N01-AC8 | Every vertex has radius in [5.10, 5.40] and y in [0.05, 0.50]. The band height per angle is in [0.12, 0.40]. There are at least 128 distinct angles and the seam is closed within 1e-4. Total position vertices ≤ 4,096. The asset is not on layer 11. The geometry fingerprint (`proto/src/fingerprint.ts`) is recorded | Held-out scene query: world-space vertices after `updateMatrixWorld`, at phase 0 and at P/4. If the wave runs in the vertex shader, the evaluator reads the probe's analytic `yMax(θ, t)`, checked against the uniforms |
| N01-AC9 | P (from the probe or the meta) is in [12, 30] s. The signature at t0 + P equals the one at t0 within 1e-4 and differs at t0 + P/2. The median `update` cost is ≤ 5 µs, or ≤ 1.75 × `l3-galaxy-centre` on the same host | Held-out Node test, with the method in Animation |
| N01-AC10 | Captures for each of 2 states × 3 views, on both tiers. `visual_review: PENDING` | `capture l1-signal-aurora`; the owner reviews |

**Visual review looks at:**
- Panel view, high tier: the band reads as light around the rim and not as structure. It does not compete with the lime tier stacks or the crystal gems, and it does not cover the dial at the front.
- Top view: a true circle with no visible seam.
- Side view: the height profile is soft at the top and at the bottom.
- Motion over one full period: calm, with no beat against the liveness marks.
- The reduced-motion still: does it read well?
- Low tier: the band is absent, and nothing looks missing.

## Open choices for the owner

1. **Low tier:** hidden (recommended; L0.4 precedent; the low tier is already at 34 of 32), or 1 static call (better tier parity, +1 on a failing budget).
2. **Band height [0.12, 0.40] and crests k in [3, 7]:** weakly grounded. They are chosen to sit under the 0.50 ceiling and to read at 92 px per unit. The alternative is a fixed 0.20 band with a ±0.06 crest wave.
3. **Update cost ≤ 5 µs:** this forces a shader-driven wave. If CPU-side vertex animation is acceptable, use ≤ 20 µs (≈ l6-idle's measured 11 µs × 2).
4. **Colours:** lavender `crystalSpeck` → `orbitSpeck` (recommended, the halo family). The alternative is a cool accent `sphereAqua` (#00F0FF, index 0.318). It ties to the centre sphere, but it brings a second hue to the rim.
5. **Scope conflict to settle before freezing:**
   - `check`, `build:asset` and `capture` resolve ids only through the registry (`proto/scripts/check.mjs:18-22`, `proto/scripts/build.mjs:10-14`, `proto/src/registry.ts:229-231`).
   - N01's scope excludes `registry.ts`.
   - Either the held-out evaluator injects the row in its own copy (an `ASSETS` entry at `registry.ts:152` plus a `BUILT` import), or AC4–AC7 and AC10 run through a harness page. Recommended: the evaluator injects.
6. **Probe:** to make AC8 and AC9 exact, require `group.userData.probe()` to return `{ radius: [min, max], y: [min, max], periodS, crests, vertices }`, as L1.4 does (`proto/src/assets/l1-rim-glow/factory.ts:114`). The scene query then cross-checks it.

## Owner decisions (2026-12-12)

The owner approved this brief with the recommended option of every open choice:

1. Low tier: hidden (0 calls).
2. Band height [0.12, 0.40] with k in [3, 7] crests, as stated.
3. Update cost ≤ 5 µs (or ≤ 1.75 × `l3-galaxy-centre` on another host): a shader-driven wave.
4. Colours `crystalSpeck` → `orbitSpeck`.
5. Registry gap: the held-out evaluator injects a temporary registry row in the workspace for `check`, `build:asset` and `capture`, and restores it; N01's scope stays without `registry.ts`.
6. Probe: `group.userData.probe()` returns `{ radius: [min, max], y: [min, max], periodS, crests, vertices }`; the scene query cross-checks it.
