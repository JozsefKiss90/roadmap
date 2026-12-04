# 14: 3D interaction overlays: hover reticle and focus halo (L8.1, L8.2)

**What to build:** The in-scene pointer and focus marks:

- **L8.1 hover-reticle:** four white-cyan laser corner brackets that snap round the hovered element in 120 ms.
- **L8.2 focus-halo:** the existing focus ring, restyled as a slowly turning segmented ring with Greek-key ticks that follows the focus target.

**Blocked by:** 03, 04

**Status:** resolved

- [x] L8.1 and L8.2 each have a factory, an asset prototype, captures and passing contract checks
- [x] The reticle follows the pointer over stars, needs, notes, cartouches and plates, and is hidden otherwise
- [x] The halo stays on the focus while the camera moves
- [x] Reduced motion: the reticle appears instantly and the halo does not turn
- [x] Both are "in review" in the registry

## Comments

**2026-12-04, orchestrator (merged into `jarvis-panel-11-20`, worktree commit `ae8b96c`).**

### What was built

- **L8.1 `l8-hover-reticle`:** four white-cyan laser corner brackets in one ShaderMaterial mesh, one draw call.
  - They are laid out in screen pixels round the hovered element's world place, so they stay a constant size whatever the camera does.
  - Size goes by kind: star, need, note, cartouche, plate.
  - They snap in over 120 ms with ease-out, and slide from one element to the next.
  - It works off any hover id through a `locate(id, nodes)` prop (`src/assets/l8-hover-reticle/compose.ts`), so needs and notes need no change.
  - Reduced motion: at rest on the first frame.
- **L8.2 `l8-focus-halo`:** a segmented ivory ring lying flat round the focus, with a Greek-key tick in each of its 8 gaps. One mesh, one draw call.
  - It turns at 0.18 rad/s and does not turn under reduced motion.
  - It is placed each frame at the focus's world position, so it follows camera flights.
  - Like the original, there is no halo on a tier focus.

### Commands

Run from the prototype folder:
- Build and check an asset: `npm run build:asset l8-hover-reticle` (or `l8-focus-halo`), then `npm run check <id>`.
- Meta check: `node scripts/check-meta-14.mjs`, 20 checks. They cover:
  - the reticle sits exactly on a star, a need, a cartouche and a tier plate;
  - it hides over empty space;
  - the snap takes about 120 ms;
  - the halo tracks the focus to within 0.000 px on every frame of a camera flight;
  - reduced motion.
- Node test: `src/assets/l8-hover-reticle/factory.test.ts`.

### Shared-file edits

- `src/registry.ts`: the L8 lines.
- `src/meta/compose.ts`: `props: overlayProps` on the L8.1 and L8.2 lines.
- `src/meta/panel.ts`, `tick()`: one line that keeps the render loop running while any asset's `group.userData.busy()` returns true. It stops the loop from halting mid-snap.

### Waiting on the owner

L8.1 and L8.2 are `in review` at v1. Captures are in `captures/l8-hover-reticle/` and `captures/l8-focus-halo/`, including composed panel screenshots `meta-dark--808x640.png` and `meta-light--808x640.png`.

### For the owner to rule on

- **Reticle on the focused element:** the reticle shows even when the hovered element is the focus. The original's hover ring hid it there.
- **Slide:** the reticle slides between elements. The spec doesn't ask for this.
- **Light theme:** the near-white reticle can't be seen on the asset page's pale light stage. It reads fine on the composed panel.
- **Free notes:** the mock data has none, so notes are covered only by the Node test.
