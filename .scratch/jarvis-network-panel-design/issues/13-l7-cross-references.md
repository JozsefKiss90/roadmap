# 13: L7 cross-references: serve arcs, focus beams, constellation ribbons

**What to build:** The edges:

- **L7.1 serve-arcs:** thin violet laser arcs from implemented tools to the needs they serve, dimmed under focus.
- **L7.2 focus-beams:** the existing one-hop and two-hop neighbourhood of a focus, drawn as bright laser beams with light pulses travelling along them; one-hop is brighter than two-hop. Unrelated stars dim and sink a little under focus.
- **L7.3 constellation-ribbons:** soft arcs between constellations, with width by reference count, brightened when they relate to the focus.

**Blocked by:** 03, 04

**Status:** resolved

- [x] L7.1 to L7.3 each have a factory, an asset prototype, captures and passing contract checks
- [x] Focusing a node shows exactly its one-hop and two-hop neighbourhood, matching the current prototype's sets
- [x] Unrelated stars dim and sink under focus, and return on Escape
- [x] Reduced motion: no travelling pulses or flow
- [x] Each stays within its budget (1, 2 and 1 calls); all are "in review" in the registry

## Comments

**2026-12-04, orchestrator (merged into `jarvis-panel-11-20` at `019c955`, worktree commits `b165114` and `2b208b0`).**

### What was built

All three assets draw through one shared ribbon geometry and laser shader, `src/assets/l7-serve-arcs/ribbon.ts`. Its arc path is the galaxy.js formula, kept clear of the reserved centre.

- **L7.1 `l7-serve-arcs`:** thin violet arcs, one per serve edge of an implemented tool, 24 in the mock data. One mesh, so 1 call.
  - Under focus they dim, keeping the original's ratio of 0.13 to 0.05.
  - A faint shimmer flows along them.
- **L7.2 `l7-focus-beams`:** two meshes, so 2 calls.
  - One-hop beams are wide cyan neon; two-hop beams are magenta, narrower and dimmer (2.85 vs 0.50).
  - Light pulses travel along them, and the beams draw out over about 0.5 s from a new focus.
  - As in the original, no focus or a tier focus draws nothing.
- **L7.3 `l7-constellation-ribbons`:** 88 soft arcs between constellation centres. One mesh, so 1 call.
  - Width grows with reference count, counted like the original's cluster × cluster matrix.
  - Ribbons related to the focus brighten.
- **Neighbourhood sets:** `ctx.neighbourhood` is tested against a line-for-line copy of the original `app.js` logic. In Node it is tested for every tool, need, cluster and tier; in the browser for 7 targets. Every set is equal.
- **Unrelated stars dim and sink** (L5.1 factory, new optional `related` prop from `src/assets/l7-focus-beams/hood.ts`):
  - unrelated stars drop to 30% opacity and 40% edge brightness, and sink to 65% of their height;
  - their pillars and strikes go with them;
  - Escape restores them all.
- **Reduced motion:** no pulses and no flow, and the beams appear at once.

### Commands

Run from the prototype folder:
- Build and check an asset: `npm run build:asset <id>`, then `npm run check <id>`, for `l7-serve-arcs`, `l7-focus-beams` and `l7-constellation-ribbons`. renderer.info gives 1, 2 and 1 calls.
- Meta check: `node scripts/check-meta-13.mjs`, 22 checks.
- Node tests: `src/assets/l7-focus-beams/l7.test.ts`.

### Shared-file edits

- `src/registry.ts`: the L7 lines.
- `src/meta/compose.ts`:
  - `props` on the L7 lines;
  - `related: relatedOf(ctx)` added to the L5.1, L6.2 and L6.5 lines.
  - The merge conflicted with tickets 11, 12 and 14 on these lines and the imports; each side's addition was kept.
- `src/assets/l5-tool-star/factory.ts` and `meta.ts` (ticket 10's asset):
  - the additive `related` prop, plus `dimmed` in `formOf`;
  - a new `neighbourhood` state, captured in `captures/l5-tool-star/neighbourhood--*.png`.
  - With no `related` prop the star draws exactly as before.

### Waiting on the owner

L7.1, L7.2 and L7.3 are `in review` at v1. Captures are in `captures/l7-serve-arcs/`, `captures/l7-focus-beams/` and `captures/l7-constellation-ribbons/`. L5.1 changed while still unapproved, so it stays at v1.

### For the owner to rule on

- **Unrequested extras:**
  - the beams draw out over about 0.5 s;
  - brightened ribbons fade up over 0.25 s;
  - ribbons also brighten for a tier focus and for a star or need focus;
  - the ribbons' rest opacity was lowered to 0.09.
- **Flat ribbons:** they lie flat, so they nearly vanish in the "side" camera preset.
- **Grey stand-in star:** it does not dim. The behaviour shows only with the real L5.1.
- **For ticket 19 to check:** the liveness overlays (ticket 11) are placed at a star's resting height. Check whether they follow an unrelated star when it sinks under focus.
