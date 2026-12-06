# Ticket 40 report: post, balance, scaffold removal and the layout v2 candidate (S5)

Branch `redesign-3/40-post`, from `34c04d6`. Nothing in this ticket is approved or released. Every registry entry the ticket touched is bumped once and stays `in review`: L9.1 v3, L9.2 v3, L1.4 v5 and L2.3 v4. Comment-only edits that repoint the S0 citations are not bumps. `layout/build.mjs --release` was never run.

The owner's open items are at the end, as questions (section 9).

## 1. The composed panel beside the direction frame

Before anything was removed, `scripts/capture-direction.mjs` captured the composed real panel and `#direction=s0` side by side. It ran on the approve-all test build at 1440 × 900, DPR 2, with reduced motion, at rest and with the stand-in tags off. The set covers:

- dark and light;
- high and low tier;
- four states: rest, focus on a catalogued tool (`tool:autoresearch`), gem hover (7C), and focus on an implemented tool with neighbours (`tool:gas-town`, added in this ticket so the one-hop and two-hop beams show).

That makes 16 states. All 16 captured clean, and every hover took on both sides. The final images, taken after the post retune, are in [`40-report/side-by-side/`](40-report/side-by-side/), with `index.json`. The composed panel is on the left and the frame on the right.

### Every visible difference, and what was done

| # | Where | Difference | Resolution |
|---|---|---|---|
| 1 | High tier, every state | The tool voxels (L5.1), their outlines and the liveness marks wore a soft green halo that the frame does not have. The frame's voxels read crisp. | **Fixed** by the post retune (section 2). A faint glow remains on the members, as D5 requires them to bloom. |
| 2 | Every state | The needs (L5.2 wire octahedra) are dimmer and thinner than in the frame, most visibly the unserved ones around the inner ring. | Owner question Q5. It is ticket 37's designed served/unserved state, and the frame draws every need alike. |
| 3 | Tool focus, both tools | Tools unrelated to the focus dim to 0.3 (alpha and outline), and catalogued tools turn into hollow outlines. The unrelated crystals and halo particles also fade. The frame keeps every tool lit under focus. | Owner question Q6. The behaviour is v1's (`unrelatedAlpha` 0.3, kept from v1). The frame's S0 drawing had no states at all. |
| 4 | Light theme | The panel header (L8.8) keeps the page's light colours, so a white bar sits over the black scene. The frame's header is identical, because both sides use the real L8.8. | Owner question Q10 (R4: colours only, structure unchanged). |
| 5 | Tool focus | The big `TOOL` word overlaps the tier 4 chip at the bottom left. | The frame does the same: the HUD is the real one on both sides. No change. It is recorded as a deviation from a clean frame (section 5). |
| 6 | Low tier | No visible difference beyond rows 2 and 3. The low tier has no bloom on either side. | None needed. |
| 7 | Gem hover | No difference: the same card, glass and crystal. | None needed. |

The scaffold was removed only after this comparison (section 4). With it went the live way to make such a comparison. The frame's images stay in `direction-s0/`, and the S0 drawings stay in git at `34c04d6`.

## 2. Post-processing (L9.1, L9.2)

| Parameter | Before (v2) | After (v3) | D13 range | Why |
|---|---|---|---|---|
| L9.1 intensity | 0.9 | **0.6** | 0.6 to 1.2 | The frame shows no halo |
| L9.1 threshold | 0.62 | **0.75** | 0.5 to 0.75 | Only the members' brightest faces feed the blur |
| L9.1 smoothing | 0.08 | 0.08 | 0.05 to 0.15 | Unchanged |
| L9.1 blur radius | 0.45 | **0.3** | 0.3 to 0.6 | A tight glow, not a spread halo |
| L9.1 source scale | 0.5 | 0.5 | 0.5 to 1.0 | Unchanged |
| L9.2 scan | 0.03 | **0** | 0 to 0.045 | D5: "Scanlines stay at 0" |
| L9.2 fringe | 0.0004 | 0.0004 | 0 to 0.0008 | Unchanged; the frame does not contradict it |
| L9.2 vignette | 0.14 | 0.14 | 0.1 to 0.2 | Unchanged; the frame's corners are as dark |

Every value stays inside its range. L9.1 and L9.2 are now `v3, in review`. The look tests now pin the D13 ranges and D5's zero, not the [P] values, as the spec's testing section asks ("never pins a [S0] or [P] number").

**Bloom members against D5** (high tier, from `metaPanel.effects().bloom.members`):

- Members (9 objects):
  - L4.1 crystal edges, halo and core passes, and the crystal nodes. All three are partial: edges only.
  - L5.1 tool voxels and their outline, halo and core. Only implemented voxels feed the source.
  - L6.6, L6.7 and L6.8 liveness marks.
- Never members, as D5 lists: the ground grid (L0.1), the platform (L1.3), the authority tiles (L3.1), the spoke tiles (L2.2), the halo particles (L3.2) and catalogued voxels. The checks hold this in 33-environment, 34-structure, 35-crystals and 36-voxel-tools.
- **Not members, against D5's text:** the lit dial blocks (L2.3) and the tier stacks (L1.4). Ticket 34 kept them off the bloom, because the frame draws them without a halo. This is the D5 spec correction in Q3.

**Low tier:** `effects().composer` is null, the bloom is `on: false` with no members, and the grade is off. In the side-by-side images the low tier still reads as the frame's language.

**L9.3 to L9.5** (the reveal, the camera flight and the idle drift): their effect files are not touched; `git diff 34c04d6 -- src/effects/l9-reveal-sequence src/effects/l9-camera-flight src/effects/l9-idle-drift` is empty. One fix landed in `src/meta/panel.ts` (commit 7360b43): a flight now aims at the idle drift's current turn, not the last drawn one. Before, a slow renderer left the wedge 0.09° off. Timing, easing and the reduced-motion behaviour are unchanged. AC-5 and the motion rows of check-meta-21 pass. check-meta-18 still fails its three plate-settle rows (Q15) and its timing row under SwiftShader (section 8).

## 3. AC-8 hierarchy on the composed panel at rest

The measure is `metaPanel.luminance(code)`: the p99 and the mean linear luminance (Rec. 709) of each entry drawn alone at the rest camera, as the display shows it over black. It is taken **before bloom and the grade**, so the post retune cannot move any of these numbers. Conditions: approve-all build, 1440 × 900, DPR 1, dark, reduced motion, mock data.

| AC-8 rank | Entry | p99 high | mean high | p99 low | mean low |
|---|---|---|---|---|---|
| 1 | L5.1 tool voxels (implemented, with the catalogued ones drawn in the same entry) | 0.8082 | 0.1749 | 0.7976 | 0.1503 |
| 1 | L4.1 crystals (lit edges, with the unlit crystals in the same entry) | 0.7533 | 0.1207 | 0.6955 | 0.0869 |
| 2 | L1.4 tier stacks | **0.8086** | 0.4941 | 0.8039 | 0.4998 |
| 2 | L2.3 dial blocks | **0.7976** | 0.2024 | 0.7976 | 0.1992 |
| 3 | L3.1 authority tiles | **0.1291** | 0.0607 | 0.1145 | 0.0488 |
| 4 | L3.2 halo particles | 0.6274 | 0.2342 | 0.6000 | 0.1145 |
| 4 | L2.2 spoke tiles | 0.6066 | 0.1530 | 0.6066 | 0.1155 |
| 6 | L0.1 ground grid | 0.0212 | 0.0093 | 0.0212 | 0.0093 |

Other entries drawn at rest, for reference (high p99 / mean):

- L6.6 0.6353 / 0.3041; L3.4 centre 0.6206 / 0.4137; L6.7 0.6066 / 0.3216.
- L6.2 0.4158 / 0.1678; L5.2 needs 0.3766 / 0.2036; L3.3 0.2971 / 0.1091.
- L4.2 brackets 0.2104 / 0.0830; L6.5 0.1792 / 0.1076; L6.8 0.1446 / 0.0707; L1.3 platform 0.0147 / 0.0095.

**What holds:**

- The ground grid is at most half the catalogued voxels. By colour: grid near 0.0417 against the catalogued top face at its alpha, 0.1417. Drawn alone: the grid's p99 0.0212 against the cap 0.0834.
- Ranks 1 and 2 sit far over ranks 3 to 6.
- The bands (L3.1) rank under the dial and the stacks.

**What fails, and why it is not settled here:**

- **Tools against stacks** (36-voxel-tools, FAIL): L5.1 at p99 0.8082 against L1.4 at 0.8086, a difference of 0.0004. Both are drawn in `voxel.lit` with the kit's face shades, which is what the frame does. L2.3 at 0.7976 also sits over L4.1's 0.7533. In the composed frame the bloom adds to L5.1 and L4.1 but not to L1.4 and L2.3, so the order on screen is likely right. The measure, however, is before bloom. Making the check pass honestly would take one of three things:
  - dimming the stacks below the frame;
  - brightening the tools over `voxel.lit`;
  - redefining the measure to include bloom.

  None of these has the frame's or the spec's support. This is Q2a. The check is not loosened.
- **Authority tiles against spoke tiles and halo particles** (34-structure, WARN): L3.1 at 0.1291 against L2.2 at 0.6066 and L3.2 at 0.6274, by p99 and by mean. The frame draws the bands in deep violet and the spokes in cyan, and violet is dimmer by luminance. This is Q2b.

## 4. The scaffold removed

Removed:

- `#direction=s0` in `src/meta/main.ts`;
- `s0Label`;
- the `Direction` type and option of `composeScene` (`src/meta/compose.ts`) and of `createPanel` (`src/meta/panel.ts`);
- `src/direction-s0/drawings.ts` (the folder);
- `src/look/direction-s0.ts`;
- `scripts/capture-direction.mjs`, which only drew the scaffold.

A smoke test (`src/smoke.test.ts`) holds the removal. Comments that cited the S0 drawings now point at `34c04d6`.

Kept: the frame images in `direction-s0/` (the authority record) and the frame's palette roles (D6), which the real assets read.

Dead old-check gating also removed:

- `check-21/50-hud.mjs`: the 14 rows gated on `PENDING.has(39)`, and their helpers. 39-hud holds the HUD's look.
- `check-21/40-stars.mjs` and `45-glyphs.mjs`, which returned early.
- `check-21/25-substrate.mjs`, which checked zero entries.
- In `check-21/01-geometry.mjs`, the unreachable v1 hash, placement and frame branch. A verdict now says every baseline entry is redrawn: if one were not, it fails. That is stricter than the old branch, not looser.

No file deletion was refused.

## 4b. check-meta 04 to 18 rewritten (AC-4)

Old-look assertions were rewritten to the new forms that the spec (D2, D8 to D11) and tickets 33 to 39 name. Behaviour rows keep their meaning. Rows that need a design decision are left failing and put to you (Q13, Q15, Q16).

- **05:** the L0.2 and L0.3 rows are retired (removed, AC-2) and a row now checks they stay gone. L0.4's packet shows on the high tier only and never under reduced motion.
- **06:** the L1.1 and L1.2 rows are retired and both are checked as gone. L1.3 is checked as the platform (D8). L1.4 is checked as the tier stacks (R2): one cube per implemented tool, between the orbits. Hovering a tier lights exactly its stack, in both motion settings.
- **07:** L2.1 draws nothing but stays the pick target ([designed: 34]). The dial's 8 bars and 16 pick bands replace the sigils. The spokes hold still under focus. The bar light eases in. The reveal-settle row fails (Q15).
- **08:** the forms are now bands of 3, 2 and 1 rows; a 1,400-point halo that turns once in 600 s and holds still under reduced motion; the centre's ring, ticks and pixel circle; and a 35-cube pyramid. The two centre rows fail (Q16).
- **10:** voxel tools (D10). Every implemented tool, and only those, stands on its stem. Every retired tool, and only those, is a hollow cube. Placement, Dim and Hide, hover and click are unchanged.
- **11:** voxel liveness marks (in attention: 4 corner voxels; active: a ring of 8; idle: 1 tile). The gate and day-1 are unchanged.
- **12:** needs and notes are one line object (two calls) plus a pick target.
- **17:** scanlines at 0 (D5). The low tier's packet and glint. Retired assets' rows are retired. The approval-gate rows are unchanged.
- **18:** the void's fade is read from L0.1's grid alpha. The plate rows fail (Q15) and the timing row fails under SwiftShader.

Fixes these needed:

- **Hook (`src/meta/hook.ts`):** unused line slots parked at the origin no longer count as drawn. That was a false "inside the centre" hit for L5.1, L5.5, L6.2 and L6.5. A read-only `segments(code)` seam was added. `elements()` now gives each piece of a liveness mark its tool's id.
- **L1.4 (now v5) and L2.3 (now v4):** both keep the panel drawing while their tier light settles. Before, the hover light could freeze half-lit. Both are in review.
- **`src/meta/panel.ts`:** the flight fix described in section 2.

Not changed: check-meta-13's star-dim row (Q13). check-meta-15's hint fade, which failed once, passed in three later runs; the failure was a timing flake on SwiftShader.

## 5. Deviations from the frame

These are the differences that remain after this ticket. Each is designed or ruled, not a defect:

1. The high tier blooms its D5 members faintly; the frame shows no bloom.
2. Needs: served and unserved forms (ticket 37). The unserved ones are dimmer than the frame's needs (Q5).
3. Focus dims unrelated tools to 0.3 and fades the field (v1 behaviour); the frame keeps them lit (Q6).
4. Ticket 36's statuses. Catalogued is a solid `voxel.catalogued` cube of 0.046; the frame's own catalogued drawing is the Dim rest, which is L6.4 faint at 0.036, not the frame's 0.026 (Q4, Q3). Retired, raised and the three liveness marks are designed (R6).
5. The L0.4 packet is a 0.12 voxel, not D8's 0.04 (Q3). The frame has no packet (R6).
6. The light theme keeps the header in page colours (R4, Q10).
7. Beams and serve arcs draw on focus. Serve arcs draw on hover too; the focus beams do not (Q12).
8. The dial blocks and the tier stacks are off the bloom (Q3).
9. The legend reads "Tier, its wedge" beside "Tool, a voxel" (Q11).
10. The `TOOL` word overlaps the tier 4 chip under a focus, in the frame too.

## 6. Every `[designed: N]` state (grep of `src/look/`)

There are 130 lines in all. By entry:

| Ticket | Entry and the designed states |
|---|---|
| 33 | **L0.1** void: motion (grid fixed; the reveal only), low tier, light theme. **L0.4** packet: the whole design (a lime voxel gliding a grid line, 0.12, alpha, glide length, fade, which lines); none on the low tier or under reduced motion. **L1.3** platform: no states, no motion; low tier and light theme the same. **L3.2** halo: one turn in 600 s, no sparkle; held still under reduced motion; low tier and light theme the same. **L3.3** centre boundary: no states; low tier and light theme the same. **L3.4** pyramid: no states, no motion; low tier and light theme the same |
| 34 | **L2.1** tier plate: draws nothing in any state and stays the pick target; the tier light (how far a hovered tier lights). **L2.2** spokes: no states; light theme. **L2.3** dial: what a lit tier's unlit blocks lift toward, the lit multiplier, the pick band, dimmed, low, light. **L1.4** stacks: lit multiplier (R2), dimmed, low, light. **L3.1** bands: no states; light theme. **L5.4** tier icon: block over cube, gap, raise, outlines, lit, dimmed |
| 35 | **L4.1** crystals: edges and nodes as bloom members, hover widening, focus, dim, the glint (one travelling edge), the focus sweep (a pad-ring pulse). **L4.2** brackets: the focused band. **L5.3** cluster icon: the legend cell, the glass multiplier |
| 36 | **L5.1** tools: focus outline and emission, the ignite flash. **L6.2** raised: a 1 px `voxel.lit` stem at 0.4. **L6.3** catalogued: a solid cube 0.046 and its alpha. **L6.4** faint: 0.036, raised from S0's 0.026 for AC-7. **L6.5** retired: a hollow cube, its outline and emission. **L6.6** in attention: four amber corner voxels pulsing at 1.2 s. **L6.7** active: a ring of flat tiles, one turn per 2 s. **L6.8** idle: a flat tile breathing at 6 s |
| 37 | **L5.2** needs: served halo and core, unserved wire alpha, core reach, hover and focus scale and alphas, legend recede and dim. **L5.5** free note: the whole design (tile, fold, fold alpha, no halo at rest, hover and focus, legend) |
| 38 | **L7.1** serve arcs: drawn for hover and focus alike, no purple. **L7.2** focus beams: one hop and two hops told apart without colour, two hops flat with no halo, no purple or magenta, light and low the same. **L8.1** reticle: four `hud.neon` corner voxels, size, turn, one draw. **L8.2** focus halo: a pixel-stepped ring, its radius, cell, ticks, one line object |
| 39 | **L2.4** tier label: the focused chip (ice tint and underline), hover, focus and fade in the ice roles. **L8.3** hover card and **L8.4** legend: the chips' ice glass, clipped corner and no brackets; the legend's hovered and isolated tints |

## 7. Rulings R1 to R6, each taken as recommended (D17, accepted 2026-12-06)

| Ruling | Decision | Where |
|---|---|---|
| R1 | The dial's lit share on the log scale `round(n × log(1+share×99)/log(100))` | L2.3 (ticket 34) |
| R2 | The tier stacks show the implemented count | L1.4 (ticket 34) |
| R3 | The galaxy centre is the frame's voxel pyramid | L3.4 (ticket 33) |
| R4 | The header is restyled in colours only; structure unchanged | L8.8 (ticket 39) |
| R5 | The L7.3 ribbons are removed | Registry (ticket 32) |
| R6 | The designed-not-shown states (retired, liveness, notes, reticle, halo, packet) are the agent's, for the owner to judge | Section 6 |

## 8. Validation

### Run, with results

All of these ran at the branch head.

| Command | Result |
|---|---|
| `npx tsc --noEmit` | clean |
| `npm test` | 585 tests, 585 pass, 0 fail (the base had 584; this ticket adds the scaffold-removal smoke test) |
| `npm run check:meta` | `all meta checks pass` |
| `node scripts/check-meta-21.mjs` | exit 1: one FAIL, the AC-8 tools-against-stacks row (Q2a), and the AC-8 bands WARN (Q2b); 313 PASS. The check is not loosened |
| check-meta 04 to 18 on the meta page | 04, 05, 06, 09 to 12 and 14 to 17 pass. Still failing: 07 (1 row, Q15), 08 (2 rows, Q16), 13 (1 row, Q13), 18 (3 rows Q15, and 1 timing row from the software renderer, see the performance note) |
| check-meta 04 to 18 inside the layout at 1440 and at 1024 (`META_LAYOUT=<w> META_LAYOUT_FILE=dist/jarvis-layout.next.html`; the scripts build `dist/layout.approve-test.html`, the approve-all layout, which is the candidate's content) | The same as the meta page, row for row, at both widths. The flight measured 1001 ms at 1440 and 1011 ms at 1024 |
| `node layout/build.mjs --candidate` | `built layout/candidates/jarvis-layout.v2-candidate.html 1735 KB (review only: 40 entries not approved at their version: L0.1 … L9.2)` |
| `node layout/build.mjs --verify v1` | `layout/versions/jarvis-layout.v1.html is what its release commit e83a90e builds (the sources have moved on since)` |

### Performance (D16)

Measured with `node scripts/perf-21.mjs --label ticket40`, written to `prototype/captures/redesign-21/perf-ticket40.json`.

- **This is not the owner's GPU.** It is this machine: ANGLE on Vulkan, AMD Radeon (RADV GFX1201), headless Chromium, 808 × 640 region, full motion, 240 frames. The owner's run stays open.
- Baseline: `captures/redesign-21/perf-baseline-provisional.json`, the same machine and instrument at the redesign's base. It was recorded under concurrent load.

| Tier, DPR | Interval p50 | Interval p95 (baseline) | Work p50 / p95 (baseline) | Draw calls in motion |
|---|---|---|---|---|
| high, 1 | 16.70 ms | 17.10 ms (16.80) | 1.70 / 2.30 ms (1.20 / 1.60) | 41 |
| high, 2 | 16.70 ms | 16.80 ms (16.80) | 1.60 / 2.10 ms (1.10 / 1.60) | 41 |
| low, 1 | 16.70 ms | 16.90 ms (16.80) | 1.50 / 2.00 ms (1.00 / 1.40) | 39 |
| low, 2 | 16.70 ms | 17.10 ms (16.80) | 1.50 / 2.00 ms (1.00 / 1.30) | 39 |

- **The budget holds on this machine.** p50 is at most 17.5 ms (1.05 × 16.7) and p95 at most 33.4 ms. p95 is at most 1.8 % over the baseline, within D16's 10 %.
- **Draw calls at reduced-motion rest:** 39 on the high tier and 39 on the low, against layout v1's 38 and 32 (`baseline.json` totals). D16 asks for no more than the baseline, so this fails on both tiers: by 1 on the high tier and by 7 on the low (Q14).
- **The software renderer still drops to the low tier.** check-meta-17 on SwiftShader: "the auto tier dropped to low (source fallback): 180/180 frames slower than 50 ms, median interval 246.3 ms".
- **Note on check-meta-18's timing row.** The check pages run on SwiftShader at about 6 frames a second, so a 700 ms flight measures 932 to 1011 ms against the row's 600 to 900 window. This is the environment, not the design. The threshold is not lowered; the row should pass on a GPU run.

### Could not be run

- **The owner's GPU.** Every frame time here is this machine's. D16's budget is set on the owner's GPU, and that run stays open.
- **The Impeccable critique and audit for ticket 39** (Q9): not run in this ticket.
- **AC-9's coherence reviewer.** No separate reviewer was run on the final set. The comparison in section 1 is this ticket's own.
- **The greyscale capture comparison per state (AC-3):** not re-run beyond what check-meta-21 holds.
- **A live frame comparison after section 4.** The scaffold is gone, so the side-by-side set can no longer be made from the sources at the branch head. It can be made from `b993610`, the last commit with the scaffold.

## 8b. The layout v2 candidate, and the before and after captures

`node layout/build.mjs --candidate` built `layout/candidates/jarvis-layout.v2-candidate.html`. It is a review candidate: its version string says "v2 review candidate (not released, not approved: 40 of 43 entries are not approved at their version and are drawn through the test-only approval override)". Because it draws through that override, the page carries the override's own banner ("Test build … Never ship this file.") across the top. `--release` was never run, `layout/versions/` still holds only v1, and `node layout/build.mjs --verify v1` reports v1 byte-identical to what its release commit builds.

Captures, from `node layout/capture-layout.mjs`:

- before: `prototype/captures/layout-v1/` (layout v1, already committed);
- after: `prototype/captures/layout-v2-candidate/` (this ticket).

Each holds the whole page and the centre region, at 1440 and 1024 px, dark and light.

## 9. Open questions for the owner

1. **Crystal overlap.** At polar 1.2, neighbouring crystals overlap by 11.6 px at the rest camera. Accept it, as the frame's own placement, or space them? Spacing would touch the frozen map (D1).
2. **AC-8:**
   - a. The tool voxels (p99 0.8082) and the tier stacks (0.8086) are the same `voxel.lit` in the frame. Does AC-8 rank 1 against rank 2 hold if they are equal before bloom, with the bloom lifting only the tools? Or should AC-8 be measured after bloom?
   - b. The authority tiles (p99 0.129) sit under the spoke tiles (0.607) and the halo particles (0.627), as the frame draws them: violet bands, cyan spokes. Should AC-8 rank 3 against rank 4 follow the frame, which means correcting the spec, or should the bands be brightened beyond the frame?
3. **D5 and D8 spec corrections.** May the spec be corrected to what was built from the frame?
   - The dial blocks and the stacks are off bloom.
   - The L0.4 packet is a 0.12 voxel, not 0.04; at 0.04 it draws about 2 device px.
   - The faint tools are 0.036, not the frame's 0.026; 0.026 draws 1.5 device px, under AC-7's 2.
4. **Catalogued in D10.** Ticket 36 ruled a solid `voxel.catalogued` cube of 0.046 for catalogued, because the frame's own catalogued drawing is the Dim rest (faint). Accept that as D10, or name the catalogued form?
5. **Unserved needs.** They are dimmer than the frame's needs, which draws every need alike. Keep the served/unserved difference at this strength, or lift the unserved alpha nearer the frame?
6. **Focus dimming.** Under a focus, unrelated tools dim to 0.3 (v1's rule), where the frame keeps them lit. Keep v1's dimming, soften it, or drop it to match the frame?
7. **Look parameters whose range equals their value (min = max).** Should these get ranges so they can be tuned without you? 16 bare `p(value)` remain, for example:
   - L4.1's hull geometry: points, segments, inner and outer, front and back, y;
   - L4.2's emission, length and y;
   - L5.2's and L5.5's encoded alpha power and filter;
   - L1.1's lift share;
   - L2.5's bracket arm.
8. **HUD contrast.** Over the brightest star core the HUD text holds 4.33:1, against WCAG AA's 4.5. Accept it, since it happens only where a chip crosses a star core, or darken the chip glass?
9. **Impeccable.** The critique and audit for ticket 39 have not been run. Run them before approval?
10. **The light-theme header (R4).** It keeps the page's light colours over the black scene. Is that what R4 meant, or should the header take the scene's dark roles in both themes, as the rest of the HUD does?
11. **The legend wording.** It reads "Tier, its wedge" beside "Tool, a voxel", but the tier's mark is now the dial and the stack, not a wedge. Reword it, for example "Tier, its dial block"?
12. **Beams on hover.** Ticket 38's text says the focus beams draw on hover too; they draw on focus only (the serve arcs draw on both). Add the beams on hover, or correct the ticket?
13. **check-meta-13's star-dim row.** 834 of 836 unrelated stars dim and sink under a focus. The two that fail are the retired tools, `tool:tradingagents` and `tool:pyportfolioopt`. A retired tool is a hollow cube with no fill, so its opacity reads 0 before and under the focus and can never be "fainter". Its dimming is in its outline alpha, which `formOf` does not report. Should the row count a retired tool's outline alpha as its faintness (this needs a new read-only `formOf` field), or skip tools that have no fill? The row is left as it is.
14. **Draw calls.** At reduced-motion rest the panel draws 39 calls on the high tier and 39 on the low, against layout v1's 38 and 32 (`metaPanel.totals()`, one plain render without the composer's passes). D16 says "at most the v1 baseline"; 02-budget still allows the old D18's +4 on the high tier, so it passes there. Accept 39 on both tiers, or should calls be found? The likely sources are the new kit line groups and the voxel sets the low tier now draws, and merging them is a look decision.
15. **The reveal's plate settle.** The spec keeps L9.3 unchanged, including "the plates settle up into y = 0". But ticket 34's L2.1 (v5) draws nothing, so nothing settles. This fails check-meta-07's settle row and three plate rows of check-meta-18. Should L9.3 drop the plate phase, or should something that is drawn (the dial or the stacks) rise in its place?
16. **The reserved centre.** Under ruling R3 the L3.4 pyramid (2,520 vertices) and L3.3's pixel circle and inner ticks (180 vertices) draw inside the reserved radius. That fails check-meta-08's two "nothing draws inside the centre" rows. Nothing picks or labels there; those rows pass. Should the rule exempt L3.3 and L3.4, or should the reserved radius shrink?
17. **The v2 candidate.** It is built and is not released and not approved. Review it, and if you approve, run `--release` yourself.
