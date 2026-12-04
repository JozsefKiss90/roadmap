# 11: Liveness overlays: in attention, active, idle (L6.6 to L6.8)

**What to build:** The three liveness overlays, composed onto the tool star:

- **in attention (L6.6):** four magenta-red corner brackets pulsing with a 1.2-second period.
- **active (L6.7):** a tilted cyan laser ring orbiting with a 2-second period.
- **idle (L6.8):** a dim teal halo breathing with a 6-second period.

Per the glossary, they appear only on implemented standing tools, from the mock liveness data.

**Blocked by:** 10

**Status:** resolved

- [x] L6.6, L6.7 and L6.8 each have an instanced asset, an asset prototype, captures and passing contract checks
- [x] No liveness overlay is ever drawn on a catalogued, retired or triggered tool, checked through the test hook across the mock data
- [x] Each overlay reads distinctly from the other two by form, not only by colour
- [x] Reduced motion: steady brackets, a static ring, a steady halo
- [x] Each draws in one instanced call; all are "in review" in the registry

## Comments

**2026-12-04, orchestrator (merged into `jarvis-panel-11-20` at `28a6d5a`, worktree commits `8bce8c7` and `20f8e4f`).**

### What was built

Each overlay is its own InstancedMesh, so one draw call each. They are not part of the star's shader, so L5.1's `carries` is unchanged. One factory, `src/assets/l6-liveness/factory.ts`, draws all three, and they differ by form:

- **L6.6 in attention:** four magenta-red L-brackets facing the camera. They spring out and brighten every 1.2 s.
- **L6.7 active:** a thin cyan ring tilted about 60°. It orbits the star's vertical axis every 2 s, with a bright head.
- **L6.8 idle:** a soft teal halo behind the star. It swells every 6 s.

Under reduced motion all three hold still.

**The gate** is `liveKindOf(node, standing)`. A tool gets an overlay only if it is implemented, standing (not triggered), not hidden, and has a liveness.

In the mock data, 39 tools carry a liveness. Overlays go on exactly 1 in attention, 5 active and 1 idle. The other 32 are triggered tools and get none.

### Commands

Run from the prototype folder:
- Build and check an asset: `npm run build:asset l6-in-attention|l6-active|l6-idle`, then `npm run check <id>`.
- Meta check: `node scripts/check-meta-11.mjs`, 16 checks:
  - the gate across the whole mock dataset;
  - one mesh per overlay;
  - distinct forms;
  - the periods;
  - reduced motion;
  - day 1;
  - the stand-ins follow the same rule.
- Node tests: `src/assets/l6-liveness/factory.test.ts`.

### Shared-file edits

- `src/registry.ts`: the L6 lines.
- `src/meta/compose.ts`: `props: livenessProps(...)` on the L6.6 to L6.8 lines. The merge conflicted with ticket 14 on the import line; both imports were kept.
- `src/meta/compose.test.ts`: the unbuilt-asset example is now a made-up record (`factory: null, version: null`), so it stays true whatever gets built later.
- `src/meta/standins.ts`: about 5 lines. A `standing: true` option on the L6.6 to L6.8 stand-ins stops them from marking triggered tools.

### Waiting on the owner

L6.6, L6.7 and L6.8 are `in review` at v1. Captures are in `captures/l6-in-attention/`, `captures/l6-active/` and `captures/l6-idle/`.

### For the owner to rule on

- **Attention on triggered tools:** the original's hover card shows "in attention" on any implemented tool. Following the glossary, the scene shows it only on standing tools, so the 2 triggered tools in attention get no brackets. To change this, edit only `liveKindOf` and its tests.
- **Unrequested extras:**
  - the `withStars` prop, which draws the star under the overlay on asset pages only;
  - the asset page states `line-up`, `gate` and `mock`;
  - the bright head on the active ring.
