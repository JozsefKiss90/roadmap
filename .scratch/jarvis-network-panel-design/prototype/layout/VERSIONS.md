# Jarvis layout versions

New versions of the Jarvis layout prototype, each with the meta prototype's network panel in the centre region (ticket 20). The original, `.scratch/agentic-os-observability/prototype/jarvis-layout.prototype.html`, is never changed. Its checksums are in `../../original-prototype.sha256`.

Every version is one offline HTML file in `versions/`. A version is never overwritten: each later pass is the next number.

## The versions

| Version | File | What it holds |
|---|---|---|
| v1 | `versions/jarvis-layout.v1.html` | The original layout with the meta prototype in the centre region. The meta prototype is as ticket 19 closed it (commit `c795b26` on `jarvis-panel-11-20`): every registry entry is approved at its version, which is 34 3D assets, 5 effects and 8 DOM overlays, and nothing is drawn by a stand-in. The only change to the built sources since then is ticket 20's scoping of the test hook's DOM queries to the centre region (`src/meta/hook.ts`); ticket 20 also changed check and build scripts (`scripts/page.mjs`, `build-meta.mjs`, `check-meta.mjs`, `-14`, `-15`, `-17`), `tsconfig.json` and `look.test.ts`, which are not in the file. At 1024 to 1279 px the panel's controls wrap to two rows. Every other region is the original's. |

Open v1 by double-click. The state is in the fragment, for example `#theme=dark`, `#focus=T2`, `#state=day1&cat=hide`, `#legend=on` or `#tier=low`. The original's query string (`?focus=T2`) is read too.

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

## How to produce v2

1. Make the pass in the sources: the meta prototype (`src/`), `layout/centre.ts` or `layout/build.mjs`. Approvals still go through the registry. Never edit a file in `versions/`.
2. Run `node layout/build.mjs`, then `META_LAYOUT_FILE=dist/jarvis-layout.next.html node layout/check-layout.mjs --meta`, until it passes.
3. Run `node layout/build.mjs --release`. It writes `versions/jarvis-layout.v2.html`, one past the newest version, and refuses to overwrite an existing file.
4. Run `node layout/check-layout.mjs --meta`, which checks the newest version, and `node layout/capture-layout.mjs`.
5. Add a v2 row to the table above, saying what changed since v1. Commit the version, its captures and this note together.

Once the sources move on, `--verify v1` rebuilds v1 from its release commit instead of from the sources: v1 stays as it was built and stays reproducible.
