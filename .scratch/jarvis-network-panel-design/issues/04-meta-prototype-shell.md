# 04: Meta prototype shell: registry-driven panel with stand-ins and every existing behaviour

**What to build:** The vanilla three.js meta prototype, at the size the network panel region has in the Jarvis layout. It resolves every asset only through the registry. An asset that is not approved is drawn by a clearly labelled grey stand-in placed by the layout maths, never by an unapproved look. The shell carries over everything a partner can do today, in the current look:

- mock data;
- the header and meta counts, the Catalogued Dim or Hide control, Legend and Reset;
- the two-column legend, the hover card, the tier and notes labels, the galaxy word and the hint;
- tier hover, focus and camera flights, the reveal;
- orbit drag and zoom limits, the Escape and R keys;
- the light and dark theme, and the SVG fallback when WebGL is missing.

It exposes a small read-only test hook for scene-graph queries. It has no React runtime, and it never edits the original Jarvis layout prototype.

**Blocked by:** 01, 02

**Status:** ready-for-agent

- [ ] Every asset id in the spec's asset list resolves through the registry; non-approved ids draw a labelled grey stand-in at the right position
- [ ] The void backdrop draws its real asset once it is approved, and a stand-in before that
- [ ] Every element in the spec's "Existing elements to preserve" list is present and works as in the current prototype
- [ ] Escape and R behave as before; keyboard focus works on every control
- [ ] Catalogued Hide hides catalogued stars except the focused one
- [ ] Nothing renders or picks inside the reserved centre radius, and the centre mount point exists
- [ ] Without WebGL, the SVG fallback radial shows
- [ ] The test hook answers scene-graph queries; Playwright checks the points above, with no console errors
- [ ] The page builds to a single offline file; the original Jarvis layout prototype is unchanged
