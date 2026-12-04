# 16: Live legend: 3D icon renders, highlight and isolate

**What to build:** The existing two-column legend (Kinds; Status) keeps every entry, but each 2D glyph is replaced by a small live render of its own 3D asset. All icons come from one shared offscreen render and turn slowly. This adds:

- **L5.3 cluster-icon** and **L5.4 tier-icon**, as standalone icons shared with the cartouche and the tier plate;
- hovering an entry highlights every matching element in the scene;
- clicking an entry isolates that kind or status until it is clicked again or Escape is pressed.

"Implemented, raised" and "Catalogued, faint" stay one entry each and show both renders.

**Blocked by:** 07, 09, 10, 11, 12

**Status:** ready-for-agent

- [ ] Every legend entry, the 5 kinds and the 8 statuses, maps to a registered 3D asset present in the scene, checked through the test hook
- [ ] The legend uses one shared offscreen render, not one renderer per icon
- [ ] Hovering an entry highlights exactly the matching elements
- [ ] Clicking an entry isolates it; clicking again or Escape clears it
- [ ] The Legend toggle still opens and closes the legend, which stays inside the panel bounds
- [ ] Reduced motion: icons stand still
