# Design brief: L5 `l5-probe-relay` (task N04)

- **Status:** APPROVED by the owner on 2026-12-12 (JQS-09), with every recommended open choice taken (see "Owner decisions")
- **N_BASE:** `f02d079` (provisional until T-JQS-3 freezes the N fixtures)
- **Concept (approved):** a procedural tool-adjacent marker with a new GLSL chunk in `src/look/glsl.ts` and a custom animation curve.
- **Reading of the concept (owner to confirm):** a small relay mast stands above each **implemented, triggered** tool. A signal climbs the mast on a charge–fire–decay curve.
  - Triggered tools never carry a liveness mark (`proto/src/assets/l6-liveness/factory.ts:19`), so the relay and the liveness marks never share a tool.
- **Citation key:** `proto/` = `.scratch/jarvis-network-panel-design/prototype/` at `f02d079`. `rev3` = `.scratch/jarvis-network-panel-design/specs/retro-futuristic-cyberspace-redesign.md` at `f02d079`. "Measured" means measured on 2026-12-12 on a `git archive f02d079` copy, with Node 22.23.5 on an AMD Ryzen 9 9950X.

## Geometry

| Fact | Requirement | Derivation |
|---|---|---|
| Which tools | One relay per tool with status 1, presence `triggered`, and not hidden. Mock data: **32** (39 implemented − 7 standing). Demo constellation: as each state sets | Measured from `MOCK_LIVE_STARS` (`proto/src/assets/l6-liveness/demo.ts:18`); the mock has 864 tools (627 triggered) |
| Anchor | The relay's axis passes through the tool cube's centre: x, z = `polar(a, r)` (`proto/src/layout/existing.ts:62`), and y = the centre the L5.1 factory gives that star (LIFT 0.26 plus spread, `existing.ts:34, 131`; spread ≤ 0.12, `proto/src/layout/spread.ts:6`). Within 1e-4 | The same `StarPlace` props as L5.1 (`proto/src/assets/l5-tool-star/demo.ts:20-22`) |
| Base | The mast's foot is at cube centre + 0.0375 + g, with **g in [0.008, 0.03]** | Half the implemented cube's edge 0.075 (`proto/src/look/assets/l6-implemented.ts:15`; `rev3:299`) |
| Height | Mast height **h in [0.075, 0.15]**: one to two cube edges | About 7 to 14 px at the panel camera (fov 30, `proto/src/meta/panel.ts:106`; about 92 px per unit at 640 px) |
| Width | A billboard about y, **w in [0.036, 0.075]**. Its planar footprint stays inside the cube's own column (radius ≤ 0.0375) | Floor: 0.036 is D10's smallest cube that draws 2 device px at the rest camera (`rev3:301`). Ceiling: the cube edge. Spacing between implemented tools (measured, planar): minimum 0.0144, p25 0.052, median 0.18. The cubes already overlap at the minimum, so the relay adds no footprint of its own |
| Line weight | Every stroke the shader draws has a core **≥ 2 framebuffer px**, through `lookLinePx`/`lookPx` (`proto/src/look/glsl.ts:32-57`) | The 2 px rule above |
| Vertex ceiling | Base geometry **≤ 16** position vertices (a quad is 4). Instance count = the number of relays (32 in `mock`) | The liveness marks and L5.1 are instanced in the same way (`rev3:302`, "Instanced") |
| Draw calls | `budget.calls ≤ 2`. Recommended: **1** `InstancedMesh`. Low tier: the same | N04 does not compose into the panel (no N task integrates it), so the panel totals stay as measured: high 34 of 38, low 34 of 32 (`check-meta-21 --only 02`; `proto/captures/redesign-21/baseline.json:1310-1311`). Any later integration must budget 1 call against a low tier that is already 2 over |
| Textures | **None** created | Chunks read no texture (`glsl.ts:8`; asserted at `proto/scripts/check-glsl-21.mjs:211`) |
| Pick | No `pick`. The tool cube under the relay stays the target | L5.1 picks by instance (`rev3:302`) |

## Material

- **Palette:**
  - Mast and pulse: `voxelEdge`. Dark #7FF6FF (`proto/src/look/palette.ts:301`), light #016F76 (`palette.ts:534`).
  - Optional faint base tick: `structureDim`. Dark #55687A (`palette.ts:281`), light #1D3348 (`palette.ts:520`).
  - Both keys are existing D6 keys, in both themes, and in `PALETTE_GROUPS` (`palette.ts:585-591, 615`).
  - Why `voxelEdge`: it is the tool's own outline colour, so the relay reads as part of the tool. It is distinct from the liveness colours `tierGoldEdge`, `tileHot` and `tileBase` (`rev3:305-307`).
  - No new key and no hex literal.
- **Bloom: not on the bloom layer.**
  - D5's members include the liveness marks but no new mark (`rev3:193`).
  - check-meta-17's allow-list is exactly the members as built (`.scratch/jarvis-network-panel-design/issues/40-report.md:54`).
  - Bloom would need a spec change and an allow-list change, both outside N04's scope.
- **Luminance (D12 index, `look.index`, `proto/src/look/report.ts:132`; measured: `voxelEdge` at emission 1 and α 1 gives 0.332):**
  - At rest (pulse 0), the index is in **[0.35, 0.60]**: rank 5, like an unserved need or a note (`report.ts:197-198`).
  - At the pulse peak (pulse 1), the index is in **[0.65, 0.95]**: rank 3, like a served need (`report.ts:193`). It always stays below the implemented star's 1.00 (`report.ts:184`).
  - Emission is never above `EMISSIVE.neon` = 3.0 (`proto/src/look/levels.ts:13`).
- **Blending:**
  - `AdditiveBlending`, `transparent`, `depthWrite: false`, `depthTest: true`, `toneMapped: false`.
  - `renderOrder` after the tool cubes, so the cube hides the mast's foot from below.
- **Low tier fallback:** the same single call with the same pulse. It has no composer and no bloom anyway. The pulse is computed in the shader, so it costs the low tier nothing.

## Animation: the custom curve

- **New chunk:** `relayGlsl` is added to `glsl.ts`, in the file's style:
  - Wrapped by `guard('RELAY', …)` (`glsl.ts:17-22`), and carrying any chunk it needs.
  - GLSL ES 3.00, no loops and no textures (`glsl.ts:6-9`).
  - Exposed as `GLSL.relay` (`glsl.ts:154`) and appended to `lookGlsl` (`glsl.ts:151`).
  - No existing factory imports `lookGlsl` (only `proto/src/look/index.ts:43` re-exports it), so no approved shader changes.
  - Its functions are named `look…`, and their return types match the defined-function regex at `check-glsl-21.mjs:207` (`float`, `vec3` or `uint`).
- **The curve:** `float lookRelayPulse(float phase, float peak)`, with phase in [0, 1). It has a TypeScript mirror `relayPulse(phase, peak)`, exported from `glsl.ts` as `hashOf` is (`glsl.ts:168`).
  - **Charge:** an ease-in rise from 0 to 1 on [0, peak], with zero slope at phase 0.
  - **Fire:** the peak at phase = `peak`, with **peak in [0.15, 0.35]**.
  - **Decay:** an exponential fall on [peak, 1], normalised to exactly 0 at phase 1, so the wrap is continuous.
- **What makes it custom, measurably:**
  - (a) It is asymmetric: the 10→90 % rise takes **≤ 0.5 ×** the time of the 90→10 % fall.
  - (b) It is not a sine: max |relayPulse(φ) − (0.5 − 0.5 cos 2πφ)| **≥ 0.2**. The liveness beat is a sine (`proto/src/assets/l6-liveness/form.ts:51`).
  - (c) It is not a three.js easing; it is defined only in `glsl.ts`.
  - (d) Its mean over a period is in **[0.2, 0.4]**.
- **What the pulse drives:** a bright band 1 to 2 strokes high climbs the mast from its foot (pulse 0) to its tip (pulse 1). The mast's brightness follows the pulse (see Luminance).
- **Period:** **P in [3.0, 4.5] s.**
  - It stays more than 15 % away from every liveness period, 1.2, 2 and 6 s (`proto/src/look/assets/l6-in-attention.ts:26`, `l6-active.ts:24`, `l6-idle.ts:24`), so it never reads as a liveness.
  - Each relay is offset in phase by `lookHash(instance, seed)` (`glsl.ts:145-147`), so relays never fire in step. Liveness does the same with its seed (`form.ts:11`).
- **Measurable period:** the time uniform is wrapped (`fract(t / P)`). `motionSignature` (`proto/src/contract.ts:201`) at t0 + P equals the one at t0 within 1e-4, and differs at t0 + P/2.
- **Reduced motion:** the time stays at phase 0, every relay shows its rest state, and `motionSignature` is identical across frames on both tiers (`proto/scripts/check.mjs:107-117`).
- **Update cost:** the median per call of `update(1/60, state)` in the `mock` state (32 relays) must be **≤ 15 µs**. Cost must not grow with the count: the median at 320 relays (synthetic props) must be **≤ 2 ×** the median at 32.
  - Method: as N01's (500 warm-up calls, 5 runs × 2,000, median of the means, high tier).
  - On another host: ≤ 1.0 × `l6-in-attention`, measured in the same process.
  - Measured references (first state, 10 demo stars): l6-idle 11.0, l6-in-attention 16.0, l6-active 23.6 µs. l5-tool-star takes 306 µs over 864 stars.

## States and views

- **States** follow the liveness pattern (`proto/src/assets/l6-liveness/demo.ts:46-64`):
  - `dark`: the demo constellation (10 stars, `proto/src/assets/l5-tool-star/demo.ts:35-40`), every star implemented and triggered, so every star carries a relay. Theme dark. This is the first state.
  - `gate`: every star claims a relay, but only the implemented triggered ones carry one. Catalogued, retired and implemented-standing stars get none.
  - `mock`: every mock tool with its own status and presence (32 relays).
  - `light`: as `dark`, theme light.
  - Optionally, `with-star`: draws the L5.1 cubes under the relays, as the liveness pages do with `withStars` (`proto/src/assets/l6-active/meta.ts:17`). That adds L5.1's calls to the page's count, so `budget.calls` must allow it or the state must not use it.
- **Views:** `LIVE_VIEWS` = `close`, `level` and `panel` (`proto/src/assets/l6-liveness/demo.ts:67`), imported, not copied.
- **Meta:** `version 'v1'`, `status 'in review'`, `approvedVersion: null`, `animated: true`, `budget: { calls: 1 }` (at most 2).
- **Look file:** none in N04. `proto/src/look/assets.test.ts:36-37` fails a look file for an unregistered asset.

## Acceptance criteria

| ID | Criterion, with this brief's numbers | How the held-out evaluator measures it |
|---|---|---|
| N04-AC1 | `src/assets/l5-probe-relay/factory.ts` exports an `AssetFactory`. `checkHandle` returns `[]`. No React or DOM import | Node unit test; import lint |
| N04-AC2 | The states `dark`, `gate`, `mock` and `light` (with dark first), and the views `close`, `level` and `panel`. `budget.calls ≤ 2`, `animated: true`, `v1`, `in review`, `approvedVersion: null` | Node unit test on the meta |
| N04-AC3 | Colours only through `look.colour` with `voxelEdge` (and optionally `structureDim`). No hex in the folder. No new key, or a new key in both themes and in `PALETTE_GROUPS` | Grep the folder; the palette tests stay green |
| N04-AC4 | Reduced motion: the signature is identical over 800 ms on both tiers. It changes with motion on | `check l5-probe-relay` with a harness registry row |
| N04-AC5 | Low tier: no composer; at most 2 calls in every state × view (recommended 1) | `check` step 4 plus `drawCalls()` per state × view |
| N04-AC6 | `dispose()` returns geometries, textures and programs to the baseline. Mounting adds 0 textures | `check` step 5, extended to programs |
| N04-AC7 | `build:asset l5-probe-relay` writes one offline file. The page signals ready, with no console error and no network request | `check` with the harness row |
| N04-AC8 | Relay count: 32 in `mock`, and 0 on catalogued, retired, standing or hidden tools. Each axis is within 1e-4 of the L5.1 centre for that star. Foot at centre + 0.0375 + g, g in [0.008, 0.03]. h in [0.075, 0.15], w in [0.036, 0.075]. Base vertices ≤ 16. Not on layer 11. Fingerprint recorded | Held-out scene query on the instance matrices, compared with `createToolStar` built from the same props |
| N04-AC9 | P in [3.0, 4.5] s. The signature at t0 + P equals the one at t0 within 1e-4 and differs at t0 + P/2. Update median ≤ 15 µs at 32 relays, and ≤ 2 × that at 320 | Held-out Node test |
| N04-AC10 | Captures for each of 4 states × 3 views, on both tiers. `visual_review: PENDING` | `capture l5-probe-relay` |
| N04-AC11 | **GLSL chunk.** `check-glsl-21` (extended in scope) passes with the following: (1) `GLSL.relay` compiles alone, included twice (`check-glsl-21.mjs:101-104`), and with every chunk in `lookGlsl`. (2) The all-functions shader calls `lookRelayPulse` (`:206-210`), and the no-loop and no-texture rule holds (`:211`). (3) Read back over 256 phases at peak 0.25, the GLSL value equals TS `relayPulse` within 1.5/255, the readback tolerance already used at `:244`. (4) Measured values: pulse(0) ≤ 1/255; pulse(peak) ≥ 254/255; \|pulse(1⁻) − pulse(0)\| ≤ 2/255; it rises monotonically on [0, peak] and falls monotonically on [peak, 1); the slope at 0 ≤ 0.05 per 1/256 step; the rise is ≤ 0.5 × the fall; the distance from the raised cosine is ≥ 0.2; the mean is in [0.2, 0.4]. (5) `glsl.test.ts` lists the new key (its key list at `proto/src/look/glsl.test.ts:10, 13` must be updated, in scope) | `node scripts/check-glsl-21.mjs`, all PASS; `npm test` green. The held-out evaluator re-runs its own copy of the curve assertions on the TS mirror and on the GLSL readback |

**Visual review looks at:**
- Close and level views: the relay reads as belonging to its tool, and by form it is not a liveness mark (not corners, not a ring, not a foot tile). The climb is legible. Relays are out of step with each other.
- Panel view, `mock`: 32 relays do not clutter the disc, and each stroke is at least 2 px.
- `gate`: no relay appears on the wrong tools.
- Against `voxelEdge` outlines: the relay is not confused with the cube's own edge.
- The reduced-motion rest state.

## Open choices for the owner

1. **Which tools get a relay:** implemented and triggered (recommended: 32 in the mock, never shared with a liveness mark). Alternatives: every implemented tool (39, which overlaps the attention corners above the cube), or only the hovered or focused tool (1 instance, much quieter).
2. **Placement above the cube:** recommended, because the planar spacing is down to 0.0144. The alternative is the inward side at the cube's foot, mirroring idle's outward tile (`rev3:307`). That is weaker: it crowds dense clusters.
3. **Height, gap and width ranges:** weakly grounded. They come from the cube edge and the 2 px rule, not from a drawing.
4. **Period [3.0, 4.5] s, peak in [0.15, 0.35], mean in [0.2, 0.4]:** chosen to clear the liveness periods. The ranges themselves are a judgement. An alternative is a slower 8 to 10 s relay, calmer at 32 instances.
5. **Update bound ≤ 15 µs:** chosen just under `l6-in-attention`'s 16.0 µs. It forces a shader-driven pulse. The alternative is ≤ 25 µs, at l6-active's level.
6. **The same registry gap as N01:**
   - `check`, `build:asset` and `capture` need a registry row (`proto/src/registry.ts:229-231`), and N04's scope excludes `registry.ts`.
   - The evaluator must inject the row in its own copy, or the scope must allow it.

## Owner decisions (2026-12-12)

The owner approved this brief with the recommended option of every open choice: relays on the implemented, triggered tools; placed above the cube; the height, gap and width ranges as stated; period [3.0, 4.5] s with the peak in [0.15, 0.35] and the mean in [0.2, 0.4]; update ≤ 15 µs; and for the registry gap, the held-out evaluator injects a temporary registry row in the workspace and restores it, so N04's scope stays without `registry.ts`.
