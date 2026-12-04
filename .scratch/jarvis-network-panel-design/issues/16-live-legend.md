# 16: Live legend: 3D icon renders, highlight and isolate

**What to build:** The existing two-column legend (Kinds; Status) keeps every entry, but each 2D glyph is replaced by a small live render of its own 3D asset. All icons come from one shared offscreen render and turn slowly. This adds:

- **L5.3 cluster-icon** and **L5.4 tier-icon**, as standalone icons shared with the cartouche and the tier plate;
- hovering an entry highlights every matching element in the scene;
- clicking an entry isolates that kind or status until it is clicked again or Escape is pressed.

"Implemented, raised" and "Catalogued, faint" stay one entry each and show both renders.

**Blocked by:** 07, 09, 10, 11, 12

**Status:** resolved

- [x] Every legend entry, the 5 kinds and the 8 statuses, maps to a registered 3D asset present in the scene, checked through the test hook
- [x] The legend uses one shared offscreen render, not one renderer per icon
- [x] Hovering an entry highlights exactly the matching elements
- [x] Clicking an entry isolates it; clicking again or Escape clears it
- [x] The Legend toggle still opens and closes the legend, which stays inside the panel bounds
- [x] Reduced motion: icons stand still

## Comments

**2026-12-04, orchestrator (merged into `jarvis-panel-11-20` at `dea8454`, worktree commits `57cd3fc`, `5ae335c` and `a66c1ad`).**

### What was built

- **`src/legend-match.ts`:** the one rule for which elements a legend entry stands for, Node-tested.
  - Keys are the kinds (`tool`, `need`, `cluster`, `tier`, `note`) and the status lines (`implemented`, `catalogued`, `retired`, `attention`, `active`, `idle`). An element also matches its own id or its asset's code.
  - `state.hover` carries a hovered entry's key, and `state.isolate` carries a clicked entry's key.
  - Each element reads at one of three levels: lit, receded or isolated away.
- **L5.3 `l5-cluster-icon`:** the L4.1 factory with one tile, facing the camera. 1 call.
- **L5.4 `l5-tier-icon`:** the L2.1 factory with one wedge, plus its numeral and sign drawn with L2.3's glyph shaders. 2 calls.
- In the scene, L5.3 and L5.4 are `sharedWith` L4.1 and L2.1 and draw nothing themselves.
- **`src/meta/legend-icons.ts`:** one WebGLRenderer for all 13 icons, rendered into scissor cells of one offscreen canvas and copied to each entry's 2D canvas.
  - An icon uses the real factory only once every look it shows is approved; otherwise it is a dashed grey stand-in.
  - Icons turn slowly, and stand still under reduced motion.
- **`src/meta/legend.ts`:** hover or keyboard focus highlights an entry. Click, Enter or Space isolates it. Clicking again or Escape clears it.

### Commands

Run from the prototype folder:
- `node scripts/check-meta-16.mjs`, 36 checks, on both the shipped build and the test build. It measures:
  - all 15 codes and 8 statuses are covered;
  - exactly one extra WebGL context for the whole legend;
  - each entry lights exactly the set worked out from mock.json, for example tool 850, implemented 39 and attention 3;
  - isolate, clicking again, Escape and Enter;
  - the Legend toggle and the panel bounds;
  - reduced motion.
- Build and check the new assets: `npm run build:asset l5-cluster-icon|l5-tier-icon`, then `npm run check <id>`.
- Legend captures: `node scripts/capture-legend-16.mjs` writes to `captures/legend/`.

### Shared-file edits

- `src/registry.ts` and `compose.ts`: the L5.3 and L5.4 lines.
- `src/meta/hook.ts`: a `legend()` member under `// ticket 16`. It conflicted with ticket 17's `effects()`; both were kept.
- `src/meta/panel.ts`: `setLegend`, and `metaState` passes the legend's hover and isolate. It conflicted with ticket 17's tier code; both were kept.
- `overlays.ts`, `main.ts`, `meta.css`, `standins.ts`: legend wiring, and the stand-ins honour the legend.
- Asset factories, small edits so they follow the legend:
  - L2.1 states and factory;
  - L4.1;
  - L5.1, where the merge conflicted with ticket 13's dim-and-sink, and the two dims now multiply;
  - L5.2 and L5.5;
  - L6 liveness;
  - L2.3, whose glyph shaders are now exported.

### Waiting on the owner

L5.3 and L5.4 are `in review` at v1. Captures are in `captures/l5-cluster-icon/`, `captures/l5-tier-icon/` and `captures/legend/`.

### For the owner to rule on

- **Attention on triggered tools:** "In attention", "Active" and "Idle" match every implemented tool with that liveness, as the hover card does. So "In attention" highlights 3 stars, 2 of them triggered with no brackets (see ticket 11).
- **Hover previews isolate:** hovering an entry lights its matches and recedes everything else.
- **Closing the legend:** it clears any isolation.
- **Hidden rather than dimmed:** when isolated away, the L6.6 to L6.8 marks, retired strikes and stand-in stems are left out.
- **Dark icons:** the icons always render in the dark theme, and the tier icon is shown in its focused state. It is still faint and small.
- **Unrequested extras:** keyboard-operable entries, dashed stand-in icons, and `probe().legend` on the factories.
- **For ticket 19:** this ticket branched before ticket 13 merged, so the L7 edges do not follow the legend's isolate yet.
