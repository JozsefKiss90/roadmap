# 09: L4 constellations at the rim: cluster cartouches and constellation arcs

**What to build:** The constellations at the rim:

- **L4.1 cluster-cartouche:** one instanced cartouche tile per cluster, replacing the recessed cluster cells. Tiles sit strictly on the plane, evenly spaced inside their wedge, and their neon outline lights when any tool in the cluster is implemented. Hover shows the hover card, click focuses the cluster, and focus traces the outline.
- **L4.2 constellation-arc:** a faint band behind each cluster's stars, brightened when that cluster is focused.

**Blocked by:** 02, 03, 04

**Status:** resolved

- [x] L4.1 and L4.2 each have a factory, an asset prototype stepping through unlit, lit, hover, focused and dimmed, captures and passing contract checks
- [x] Every cartouche sits at y = 0 and is evenly spaced inside its wedge, checked through the test hook
- [x] A cartouche is lit exactly when its cluster has an implemented tool in the mock data
- [x] Hovering a cartouche shows the hover card, and clicking it focuses the cluster
- [x] L4.1 draws all clusters in one instanced call
- [x] Both are "in review" in the registry

## Comments

**2026-12-04, orchestrator (merged into `jarvis-panel-01-10` at `4cf37c5`).**

### What was built

- **L4.1 `l4-cluster-cartouche`:** 57 cartouche tiles drawn as one `InstancedMesh`, so one draw call. They sit on y = 0 and are evenly spaced inside each wedge. The worst spacing error is 3e-8 rad.
  - The neon outline lights exactly for the 19 clusters that have an implemented tool in the mock data.
  - States: hover thickens the outline. Focus traces the outline round in 0.9 s, or instantly under reduced motion. Dimmed applies when something else is focused.
  - Picking goes through `userData.ids`.
- **L4.2 `l4-constellation-arc`:** a faint band behind each cluster's stars, drawn as one merged mesh on y = 0 and kept clear of the centre. It brightens when its cluster, or one of that cluster's stars or needs, is focused.

### Commands

Run these from the prototype folder:

- `npm run build:asset <id>`, then open `dist/<id>.html`.
- `npm run check <id>`.
- `npm run capture <id>`.
- `node scripts/check-meta-09.mjs`, the meta check (12 checks): it confirms hovering a cartouche shows the hover card and clicking it focuses the cluster.

### Shared-file edits

- The registry lines.
- The L4 lines in `COMPOSITION` in `src/meta/compose.ts`.
- One read-only hook member, `lit(code)`.

### For the owner to decide

The agent added a faint glint that travels round lit outlines. The spec doesn't ask for this idle motion. It is off under reduced motion and on the low tier. To remove it, delete it and set `animated: false`.

### Waiting on the owner

L4.1 and L4.2 are both `in review` at v1. Their captures are in `captures/l4-cluster-cartouche/` and `captures/l4-constellation-arc/`.
