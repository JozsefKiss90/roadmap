# 19: Meta prototype composition pass

**What to build:** The meta prototype with every asset approved and composed, judged as one Galaxy Centre and Network Panel at the Jarvis region size. Fix any composition problems found, such as clashes between layers, bloom balance or crowding, and send changes back through each asset's registry status. The full meta prototype test suite passes.

**Blocked by:** 05, 06, 07, 08, 09, 10, 11, 12, 13, 14, 15, 16, 17, 18

**Status:** resolved

- [x] No stand-in is left: every registry entry is approved and drawn by its approved version
- [x] Every legend entry maps to a 3D asset present in the scene; every element in the preserve list is present
- [x] Every P-policy asset sits at y = 0; S-policy elements stay inside their spread bound, arc and band
- [x] Positions are the same across two loads
- [x] Nothing renders or picks inside the reserved centre radius; the mount point exists
- [x] Catalogued Hide hides catalogued stars except the focus; Escape and R behave as before
- [x] The hover card, labels and legend stay inside the panel bounds
- [x] Frame time stays within budget on the low and high tiers
- [x] Captures of the composed panel at fixed views are saved for the owner's sign-off

## Comments

**2026-12-04, orchestrator, at the owner gate (after tickets 11 to 18 merged into `jarvis-panel-11-20`).**

### Status

Tickets 05 to 18 are resolved. No asset or effect is `approved` yet, so this ticket waits on the owner. Its first criterion, "every registry entry is approved and drawn by its approved version", is the owner's to meet. Status is left as it is.

### Composition preview

- Every built asset and effect is treated as approved through the test-only override. Run from the prototype folder: `node scripts/capture-composition.mjs`. It builds `dist/meta.approve-test.html` and never `dist/meta.html`.
- The shots are at the Jarvis region size (808 × 640), in both themes, both tiers and three views: rest, a tool focus, and a tier focus with the legend open.
- They are in `captures/composition-preview/<theme>--<tier>--<view>.png`.

### Composition problems seen in the preview

1. **DOM overlays crowd the panel edges.**
   - At rest, the hint ("drag to turn…") sits on the T3 label, and the galaxy word sits just above the T4 label.
   - With a tool focus, the camera comes close. Then the galaxy word ("TOOL") covers the T4 label and the hint covers T3.
   - Ticket 15 noted the hint overlap as inherited from the original.
2. **The open legend covers the top-left tier labels.** In the tier-focus preview, the T6 and T7 chips, and the T7 label's text, show through or behind the legend's edge. The "notes 0" chip abuts the legend's right edge.
3. **Bloom balance on the high tier.**
   - The pink neon cartouche rings (L4.1) at the rim, and the pink disc-dust arms (L1.1), are the brightest things in the scene.
   - The tool stars (L5.1), the subject of the panel, read small and faint against them.
   - The cartouches are not on the bloom layer, so this is emissive weight, not bloom. Consider toning down L4.1's rest neon and the L1.1 dust, or raising the stars.
4. **Little difference between tiers.** High and low look nearly the same at this size. Bloom is subtle once it is selective, so check whether it earns its cost.
5. **Ribbons under a tier focus.** The brightened constellation ribbons (L7.3) draw long violet arcs across the disc, through the reserved-centre area's surroundings and over other wedges. That is busy against the lit wedge. Consider dimming related ribbons outside the focused wedge, or capping their brightness.
6. **Light theme.**
   - The scene and the HUD glass stay dark, while the page header and text are light. Ticket 15 kept this on purpose.
   - The light-theme galaxy word and hint sit on the dark scene.
   - The L8.1 reticle is hard to see on the asset page's light stage (ticket 14).
   - Decide one rule for light-theme chrome over a dark scene.
7. **Interaction between tickets, to verify with real assets:**
   - The L7 edges do not follow the legend's isolate, because ticket 16 branched before ticket 13.
   - Check whether the L6.6 to L6.8 marks follow a star when it sinks under focus (ticket 13).
8. **Registry entries with no version.** The 8 DOM entries are still `not started` with no version: L2.4, L2.5 and L8.3 to L8.8. Ticket 15 restyled them but registered no version, so the owner cannot approve them, and criterion 1 cannot be met as written. Either:
   - give DOM overlays records (as tickets 17 and 18 did for effects with `defineEffect`); or
   - rule that criterion 1 covers only 3D assets and effects.
9. **No free notes in the mock data.** With "notes 0" in the mock data, L5.5 shows only with `#notes=demo` (ticket 12).

**2026-12-04, orchestrator, after the code review of tickets 11 to 18 (fixed point `jarvis-panel-01-10`).**

### Fixed

- **Item 7b above:** the L6.6 to L6.8 marks now sink with an unrelated star under focus. They take the `related` prop and use the star's `UNRELATED.height` and `DIM_S`. There is a Node test in `src/assets/l6-liveness/factory.test.ts`.
- **Legend icons and the tier:** the icons (L5.3, L5.4 and the others) now follow the scene's live tier, through `effects.tier`, including the auto fallback. Before, they read `#tier` once at load.
- **Frame-time check:** `check-meta-17.mjs` also asserts that the frame's own work at the 95th percentile is within the 16.7 ms budget. The frame interval alone is capped by vsync. Measured: 1.9 ms on high and 1.6 ms on low.
- **Shadowed parameter:** the legend's per-element local in the L5.1, L5.2, L5.5 and L6 factories was called `look`, shadowing the shared-look parameter. It is now `legendView`.

### Still open, for the owner

- **L5.3 hover thumbnail:** the spec's L5.3 row also names a "hover thumbnail", which no ticket asked for. The hover card has no thumbnail.
- **Escape:** one press clears both the focus and a legend isolation.
- **Legend hover and the reticle:** while a legend entry is hovered, its key replaces the pointer hover, so the L8.1 reticle hides.
- **Judgement calls left as they are:**
  - the `ctx.elements(...).filter(kind)` pattern is repeated on five `COMPOSITION` lines;
  - the fragment is parsed in several places;
  - `effectApproved` duplicates `drawModeOf`;
  - `reveal` is cast onto `AssetState` rather than added to the contract;
  - `registry.ts` gained an `EFFECTS` list beyond "imports and BUILT names" (tickets 17 and 18);
  - `check-meta.mjs`'s reveal check was changed by the orchestrator for ticket 18's ready-after-rest rule.

**2026-12-04, orchestrator, owner approvals.**

- The owner approved v2 of the tool star with the looks its shader draws (L5.1, L6.1 to L6.4) and of the tier plate with its icon (L2.1, L5.4). Commit `9ff138a`.
- **Item 8 above:** the owner ruled "all approved". Each DOM overlay (L2.4, L2.5, L8.3 to L8.8) now has its own record in `src/overlays/<id>/meta.ts`, through `defineOverlay`, the same way the effects have theirs. Each is at v1 and approved by the owner. `src/registry.test.ts` checks this.
- **Still in progress:** three more owner adjustments, made before this ticket closes. The cluster cartouche (L4.1, L5.3) becomes coloured, opaque gems. The tier plate (L2.1, L5.4) becomes fully transparent until hovered or selected. The rim (L1.4) becomes a carved obsidian circular arch. These versions go back to "in review" until the owner approves them.

**2026-12-04, orchestrator, the three owner adjustments merged.**

- **Merged:** the adjustments are merged from `jarvis-panel-19-owner-adjustments`. Commit `6e6d6c3` there is titled "WIP" because a hook blocked rewording it; the merge commit names what it holds.
  - **L4.1 and L5.3, v2:** each cluster is an opaque cut gem with 49 facets, coloured rose-magenta when lit and garnet when unlit.
  - **L2.1 and L5.4, v3:** the tier plate draws nothing at rest or when dimmed, and it stays pickable. When hovered or selected it shows a gold outline with a gold wash of at most 0.03 alpha. The owner can rule the wash out. The legend icon shows the active look.
  - **L1.4, v2:** a carved obsidian arch between the two dotted orbits: stepped plinths, a cove, a half-round bead and a crest channel, in the Obelisk tokens. Only one thin steel edge line blooms. Hovering a tier fills that tier's stretch of the channel with gold.
  - All five are "in review".
- **check-meta-18:** "the reveal lasts 1.5 to 2.5 s" failed at 2.55 s, which is wall-clock time. The reveal's clock advances at most 100 ms per frame, by design, so under the headless software renderer (about 10 fps) it stretches rather than skipping steps. The check now subtracts the time frames spent over 100 ms. Measured: 2037 ms on the reveal's clock, 2555 ms wall.
- **For the owner:** in the legend, the tier icon ("Tier, its wedge") reads faint at legend size (`captures/composition-preview/dark--high--focus-tier-legend.png`).
- **Suite:** typecheck passes; 315 tests pass; build, all 531 asset checks, the direction sheet, `check-meta` and `check-meta-05` to `-18` all pass; the original's checksums are unchanged.

**2026-12-04, orchestrator, closed: the owner approved the three adjustments and closed the ticket.**

- **Approved:** L4.1 and L5.3 at v2, L2.1 and L5.4 at v3, L1.4 at v2. Every registry entry is now approved at its version: the 34 3D assets, the 5 effects and the 8 DOM overlays. The shipped `dist/meta.html` draws no stand-in. `src/registry.test.ts` checks this, as does `check-meta.mjs` ("stand-ins: none").
- **Criteria, and the checks that measure them:**
  - Legend entries and the preserve list: `check-meta-16` and `check-meta`.
  - Plane and spread policies: `check-meta` and `src/meta/compose.test.ts`.
  - Same positions across two loads, and the reserved centre and mount point: `check-meta` and `compose.test.ts`.
  - Catalogued Hide, Escape and R: `check-meta` and `check-meta-14`.
  - Overlays inside the panel: `check-meta-15` and `check-meta-16`.
  - Frame time on both tiers: `check-meta-17`.
  - Captures for sign-off: `captures/meta/` (recaptured on the approved build) and `captures/composition-preview/`.
- **Suite on the approved state:** typecheck passes; 315 tests pass; build, all 531 asset checks, the direction sheet, `check-meta` and `check-meta-05` to `-18` all pass; the original's checksums are unchanged.
- **Test change:** with nothing left unapproved, the plane-policy stand-in test in `compose.test.ts` now builds the stand-ins directly from `COMPOSITION`.
- **Composition notes still open.** The owner closed the ticket with these from the preview list above not acted on:
  - item 1, overlays crowding the panel edges (the hint over the T3 label, the galaxy word near T4);
  - item 2, the open legend covering the T6 and T7 labels;
  - item 4, little visible difference between the tiers;
  - item 5, busy ribbons under a tier focus;
  - item 6, the rule for light-theme chrome over the dark scene;
  - item 7a, the L7 edges not following the legend's isolate;
  - item 9, no free notes in the mock data;
  - the faint tier icon in the legend.
  - Item 3, bloom balance, changed with the green stars, the gems and the removal of the disc dust.
