# Jarvis layout versions

New versions of the Jarvis layout prototype, each with the meta prototype's network panel in the centre region (ticket 20). Since v3 the newest version is the authoritative Jarvis page: `.scratch/agentic-os-observability/prototype/build.mjs` copies it there as `jarvis-layout.prototype.html` (the owner, 2026-12-07). The page before the panel is kept there as `jarvis-layout.pre-panel.html`; it and the sources this build reads (`src/`, `vendor/`) are never changed, and their checksums are in `../../original-prototype.sha256`.

Every version is one offline HTML file in `versions/`. A version is never overwritten: each later pass is the next number.

## The versions

| Version | File | What it holds |
|---|---|---|
| v1 | `versions/jarvis-layout.v1.html` | The original layout with the meta prototype in the centre region. The meta prototype is as ticket 19 closed it (commit `c795b26` on `jarvis-panel-11-20`): every registry entry is approved at its version, which is 34 3D assets, 5 effects and 8 DOM overlays, and nothing is drawn by a stand-in. The only change to the built sources since then is ticket 20's scoping of the test hook's DOM queries to the centre region (`src/meta/hook.ts`); ticket 20 also changed check and build scripts (`scripts/page.mjs`, `build-meta.mjs`, `check-meta.mjs`, `-14`, `-15`, `-17`), `tsconfig.json` and `look.test.ts`, which are not in the file. At 1024 to 1279 px the panel's controls wrap to two rows. Every other region is the original's. |
| v2 | `versions/jarvis-layout.v2.html` | The retro-futuristic cyberspace redesign (spec revision 3, tickets 32 to 40), approved by the owner as it stands (2026-12-07). |
| v3 | `versions/jarvis-layout.v3.html` | The Galaxy Network panel as the owner approved it on 2026-12-07 ("I approve of the Galaxy Network panel that we have worked on so far"), and the first version the Jarvis prototype ships as its own page. Since v2: the recolours, the master crystal and the brighter rest (approved earlier the same day); L3.4 v3, the luminous particle sphere, with the L3.3 pixel circle gone; L3.1 v4 and L2.2 v5, glass authority-ring blocks and spokes with a slight glow, the spokes running in to the sphere with glowing tiles on the band crossings; L9.6 v1, the legend's floating symbols; L9.7 v1, the light scene in the light page theme (paper, grid and HUD inverted, the galaxy in deeper hues); L8.5 v4, Dim and Hide as one toggle, the Catalogued label gone, and a Titles toggle, off by default (`#titles=on` shows the tier titles); L8.6 v4, the caption "N / M tools implemented". The layout adapter (`layout/centre.ts`) handles the Titles key itself, since app.js keeps only its own state keys, and sets `data-scene` on the stage body so the HUD follows the light scene. D11's light-theme rows in check-meta-21 give way to check-meta-22. Check rows that still fail, for the owner to rule on: check-meta-21's seven (D5 bloom membership, AC-7 voxel size and AC-8 brightness of the sphere, the low tier's 34 draw calls against 32); check-meta-07 and -08's centre rows (the sphere and the spokes' ends inside the reserved centre; -08 keeps them unnarrowed as an owner question), -07's spoke-tile and reveal heights, -13's two retired stars (no fill, so they dim by edge only), -15's hint-fade timing, -14, -17 and -18, which fail at the release's base commit too. |
| v4 | `versions/jarvis-layout.v4.html` | Approved by the owner on 2026-12-07. Dark by default (`#theme=light` for light). Under 1024 px, two arrow keys at the lower right scroll the page while held, since the galaxy takes the touch drag and the wheel (`SCROLL_KEYS_JS` and `SCROLL_KEYS_CSS` in `build.mjs`). L8.5 v5: the HUD keys styled as on the Jarvis page before the panel, square with a 1 px line and the panel's fill, a pressed key filled with the mark. The layout checks name the theme in every state they compare. The same check rows fail as in v3. |
| v5 | `versions/jarvis-layout.v5.html` | Data only, no change to the look: the mock dataset (`src/data/mock.json`, byte-identical to the original's `src/mock.json`) takes the 14 tools added to the tool matrix on 2026-12-08, so the page counts 864 tools. Its tools, edges, metrics and bridges are regenerated from `tool-discovery/tool-framework.graph.json`; the mock state (status, liveness, moves) and every existing tool entry are kept. The golden layout (`src/layout/golden/golden.json`), the original's pre-panel page and `original-prototype.sha256` move with the data, and the pinned counts in `dial.test.ts`, `spread.test.ts` and `check-meta.mjs` go from 850 to 864. The same check rows fail as in v4, plus check-meta-21's AC-1 row: the anchors moved with the data (wedge angles follow the tool counts), and `anchors-baseline.mjs` will not rewrite a baseline tied to v1 once the map sources have changed, so `captures/redesign-21/anchors.json` still describes the 850-tool map. |

Open a version by double-click. The state is in the fragment, for example `#theme=dark`, `#focus=T2`, `#state=day1&cat=hide`, `#legend=on` or `#tier=low`. The original's query string (`?focus=T2`) is read too.

## How a version is built

`node layout/build.mjs` follows the original's `build.mjs`:
- Rolldown bundles one IIFE galaxy module, `JarvisGalaxyModule`, with `three` aliased.
- The fonts and the mock dataset are inlined.
- The output is one HTML file.

It reads the original's `src/template.html`, `src/app.js`, `src/mock.json` and `vendor/` by path, and writes nothing there.

- **The galaxy module.** It is `layout/centre.ts`, the meta prototype (`src/meta/`), in place of the original's `src/galaxy.js`. It keeps `galaxy.js`'s contract with `app.js`: `window.JarvisGalaxy.create(host, data, cb)`, which returns `update`, `setTheme`, `reset` and `attach`.
- **The seams in `app.js`.** There are four, each of which must match exactly once or the build stops (`SEAMS` in `build.mjs`):
  1. The state is read from the fragment as well as the query string.
  2. `setS` writes the state to the fragment, and keeps the panel's own keys `tier`, `notes` and `tags`.
  3. The network panel's chrome is the meta prototype's: its controls, live legend, galaxy word and hint.
  4. A fragment change sets the state.
- **The template.** The original's galaxy CSS is replaced by the meta prototype's `src/meta/meta.css` and its palette (`src/meta/theme.ts`). Both are scoped to `[data-region=centre]`, so no other region changes. There is one rule of layout glue, which names no colour. From 1024 to 1279 px the panel is 730 px wide, and the open legend would overlap the one-row controls, so the controls wrap to two right-aligned rows there.

## Commands

Run these from the prototype folder (`..`), after `npm install`.

- `node layout/build.mjs` builds `dist/jarvis-layout.next.html`, which is what the next version would be.
- `node layout/build.mjs --verify v1` checks that the sources still build `versions/jarvis-layout.v1.html` byte for byte. Once the sources have moved on, it rebuilds v1 from the commit that released it, in a temporary git worktree, and compares with that.
- `node layout/check-layout.mjs --meta` runs the version's checks. Measured facts only:
  - the version opens clean at 1440 and 1024 px, light and dark;
  - every other region and the prototype bar match the original's boxes, text and markup at both widths and in six states;
  - the original's checksums are unchanged;
  - the sources still build the version;
  - with `--meta`, `check-meta.mjs` and every `check-meta-*.mjs` pass inside the layout at both widths, one script at a time.
- `META_LAYOUT=1440 node scripts/check-meta-15.mjs` runs one meta check inside the newest version (or `META_LAYOUT=1024`). See `scripts/page.mjs`. `META_LAYOUT_FILE=<file>` points the checks at another build, such as `dist/jarvis-layout.next.html`.
- `node layout/capture-layout.mjs` captures the newest version into `captures/layout-v<N>/`: the page and the centre region, at 1440 and 1024 px, dark and light.

## How to produce the next version

1. Make the pass in the sources: the meta prototype (`src/`), `layout/centre.ts` or `layout/build.mjs`. Approvals still go through the registry. Never edit a file in `versions/`.
2. Run `node layout/build.mjs`, then `META_LAYOUT_FILE=dist/jarvis-layout.next.html node layout/check-layout.mjs --meta`, until it passes.
3. Run `node layout/build.mjs --release`. It writes `versions/jarvis-layout.v<N>.html`, one past the newest version, and refuses to overwrite an existing file.
4. Run `node layout/check-layout.mjs --meta`, which checks the newest version, and `node layout/capture-layout.mjs`.
5. Add a row to the table above, saying what changed since the version before. Then run `node .scratch/agentic-os-observability/prototype/build.mjs` (from the repo root), which copies the new version into the Jarvis prototype. Commit the version, its captures, the Jarvis page and this note together.

Once the sources move on, `--verify v1` rebuilds v1 from its release commit instead of from the sources: v1 stays as it was built and stays reproducible.
