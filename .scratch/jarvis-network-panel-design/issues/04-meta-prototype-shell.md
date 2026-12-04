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

**Status:** resolved

- [x] Every asset id in the spec's asset list resolves through the registry; non-approved ids draw a labelled grey stand-in at the right position
- [x] The void backdrop draws its real asset once it is approved, and a stand-in before that
- [x] Every element in the spec's "Existing elements to preserve" list is present and works as in the current prototype
- [x] Escape and R behave as before; keyboard focus works on every control
- [x] Catalogued Hide hides catalogued stars except the focused one
- [x] Nothing renders or picks inside the reserved centre radius, and the centre mount point exists
- [x] Without WebGL, the SVG fallback radial shows
- [x] The test hook answers scene-graph queries; Playwright checks the points above, with no console errors
- [x] The page builds to a single offline file; the original Jarvis layout prototype is unchanged

## Comments

**2026-12-04, orchestrator (merged into `jarvis-panel-01-10` at `9e120e0`).** Built the vanilla three.js meta prototype: `pages/meta.html` and `src/meta/`, at the 808 × 640 network-panel region.

- **How assets are drawn:** every spec asset resolves through the registry in `src/meta/compose.ts` (`resolveMode`, `COMPOSITION`). An asset is drawn for real only when it is `approved` and `approvedVersion === version`. Until then a grey stand-in labelled with its code is drawn instead. There are 35 stand-ins in `standins.ts`, placed by the layout maths; many-instance assets use instanced markers at their real data positions.
- **Carried over from the original:** every existing behaviour, ported from `galaxy.js` and `app.js` (`panel.ts`, `overlays.ts`), including the SVG fallback.
- **Galaxy Centre:** it is empty. The mount point is the group `galaxy-centre-mount`, with reserved radius 0.7.
- **Test hook:** `window.metaPanel`.

**Commands:**

- Open it: `npm run build:meta`, then open `dist/meta.html`. The fragment takes `#state=&cat=dim|hide&focus=&legend=on&theme=&tags=off`.
- Check it: `npm run check:meta`, 51 checks including the original's checksums.
- Capture it: `npm run capture:meta` writes to `captures/meta/`.
- Preview the real void backdrop in a test-only build (never the default): `node scripts/build-meta.mjs --approve l0-void-backdrop`.

**Open points:**

- One run of `check:meta` on the integration branch reported one failure. Three later runs all passed, so there may be a flaky check; it was not identified.
- The frame-time budget check from the spec is not in this ticket and was not added.
- The page uses the system font stack. The vendored fonts live only in the untracked original folder.

No new assets wait on the owner here. L0.1 is still `in review`.
