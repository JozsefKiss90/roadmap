# 05: L0 void: far starfield, nebula veils, shooting star

**What to build:** The rest of the void layer:

- **L0.2 far-starfield:** three instanced point shells with per-shell parallax as the camera turns, and twinkle.
- **L0.3 nebula-veils:** two or three low-alpha noise billboards.
- **L0.4 shooting-star:** an occasional laser streak.

Each asset follows the path set by 01: a factory, an asset prototype, captures, contract checks and a registry entry. Each meets the budget and the low-tier and reduced-motion variants in the spec's L0 table.

**Blocked by:** 03, 04

**Status:** resolved

- [x] Each of L0.2, L0.3 and L0.4 has a factory, an asset prototype stepping through its states, captures and passing contract checks
- [x] The far starfield's shells move against each other as the camera turns
- [x] Low tier: one star shell and no nebulae; reduced motion: no twinkle, no drift, no shooting star
- [x] Each stays within its budget from the spec (about 6,000 points in 3 calls; up to 3 calls; 1 call)
- [x] All three are "in review" in the registry, and the meta prototype draws them once approved

## Comments

**2026-12-04, orchestrator (merged into `jarvis-panel-01-10` at `a3ec362`, with a hook fix on top).**

### What was built

- **L0.2 `l0-far-starfield`:** three point shells at radii 84, 72 and 60, holding 6,000 stars in 3 draw calls.
  - Stars twinkle by magnitude.
  - Parallax: each shell follows the camera's rotation by its own factor (0.4, 0.2 and 0). After an orbit, the three shells had turned 1.28, 0.64 and 0 rad.
  - Low tier shows 1 shell. Reduced motion has no twinkle; parallax still follows the camera.
- **L0.3 `l0-nebula-veils`:** three low-alpha noise billboards in 3 draw calls, drifting slowly. Off on the low tier, still under reduced motion.
- **L0.4 `l0-shooting-star`:** one streak in 1 draw call, appearing every 20 to 40 s on a seeded random schedule. Off under reduced motion. The preview states force a streak so captures show it.

### Commands

Run from the prototype folder:

- `npm run build:asset <id>`, then open `dist/<id>.html`.
- `npm run check <id>`.
- `npm run capture <id>`.
- Meta check: `node scripts/check-meta-05.mjs`. It covers the real assets present, 3 shells and 3 veils on the high tier, 1 shell and 0 veils on the low tier, and no shooting star under reduced motion.

### Shared-file edits

- Registry lines.
- An asset-page hook member, `worldRotations()`.
- A meta hook member, renamed `drawables(code)` when merging with ticket 08, which also added `drawn`.
- Two lines in `panel.ts` so the meta reads `#tier=low` (ticket 17 may own this later).

### Notes

The starfield samples its own clone of the shared star sprite and frees only that clone, so dispose returns to baseline.

The meta prototype draws these assets once they are approved. Until then that is shown only through the `--approve` test build.

### Waiting on the owner

L0.2, L0.3 and L0.4 are all `in review` at v1. Captures are in `captures/l0-*/`.
