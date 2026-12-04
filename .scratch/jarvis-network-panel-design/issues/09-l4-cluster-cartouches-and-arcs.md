# 09: L4 constellations at the rim: cluster cartouches and constellation arcs

**What to build:** The constellations at the rim:

- **L4.1 cluster-cartouche:** one instanced cartouche tile per cluster, replacing the recessed cluster cells. Tiles sit strictly on the plane, evenly spaced inside their wedge, and their neon outline lights when any tool in the cluster is implemented. Hover shows the hover card, click focuses the cluster, and focus traces the outline.
- **L4.2 constellation-arc:** a faint band behind each cluster's stars, brightened when that cluster is focused.

**Blocked by:** 02, 03, 04

**Status:** ready-for-agent

- [ ] L4.1 and L4.2 each have a factory, an asset prototype stepping through unlit, lit, hover, focused and dimmed, captures and passing contract checks
- [ ] Every cartouche sits at y = 0 and is evenly spaced inside its wedge, checked through the test hook
- [ ] A cartouche is lit exactly when its cluster has an implemented tool in the mock data
- [ ] Hovering a cartouche shows the hover card, and clicking it focuses the cluster
- [ ] L4.1 draws all clusters in one instanced call
- [ ] Both are "in review" in the registry
