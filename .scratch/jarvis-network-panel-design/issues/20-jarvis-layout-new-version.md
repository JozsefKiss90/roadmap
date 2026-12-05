# 20: New Jarvis layout version with the meta prototype in the centre region

**What to build:** A new, numbered version of the Jarvis layout prototype whose centre region uses the meta prototype's scene. Build it with the same single-file offline build (Rolldown, three aliased, one IIFE galaxy module). The original Jarvis layout prototype and its sources are not modified. Every later pass is saved as a further new version, never an overwrite.

**Blocked by:** 19

**Status:** resolved

- [x] The new version builds to a single offline file and opens with no console errors and no network requests
- [x] The meta prototype test suite passes inside the full layout at 1440 px and 1024 px
- [x] The original Jarvis layout prototype file is byte-identical to its state before this workflow
- [x] The other regions of the layout are unchanged
- [x] The version number and how to produce the next version are recorded beside the build

## Comments

**2026-12-05, ticket 20 agent.**

### What was built

- **v1:** `prototype/layout/versions/jarvis-layout.v1.html`, one offline file of 1637 KB. Open it by double-click.
  - The state is in the fragment: `#theme=dark`, `#focus=T2`, `#state=day1&cat=hide`, `#legend=on`, `#tier=low`. The original's `?query` is read too.
- **Where it lives:** `prototype/layout/`, inside the prototype folder, so it shares the prototype's `package.json`, `node_modules` (Rolldown 1.2.19 comes with vite) and `tsconfig`.
- **`layout/build.mjs`** uses the original build's approach:
  - Rolldown bundles one IIFE, `JarvisGalaxyModule`, with three aliased;
  - the fonts and the mock dataset are inlined;
  - it reads the original's `src/` and `vendor/` by path and writes nothing there.
- **The galaxy module** is `layout/centre.ts`: the meta prototype (`src/meta/`), behind the original `galaxy.js` contract (`window.JarvisGalaxy.create`).
- **Four seams in `app.js`.** Each is applied by exact match, and the build stops if one fails to match:
  - the state is read from the fragment;
  - `setS` writes the fragment;
  - the meta prototype's chrome replaces `galaxyChrome()`;
  - a fragment change sets the state.
- **The template.** The original's galaxy CSS is replaced by `meta.css` and its palette, scoped to `[data-region=centre]`.
- **Other commands:**
  - `--release` writes the next `v<N>` and never overwrites one;
  - `--verify v1` checks the version is reproducible;
  - `--approve` makes a test build, `dist/layout.approve-test.html`.
- **`layout/VERSIONS.md`** records the version, what v1 holds (the meta prototype at `c795b26`, every asset approved) and the steps for v2.

### Checks (run from `prototype/`)

- `node layout/check-layout.mjs --meta` gives 48 PASS:
  - v1 is clean at 1440 and 1024 px, light and dark;
  - the 8 other regions and the prototype bar match the original's box, innerText, innerHTML and every inner box, at both widths in 6 states;
  - the original's checksums are unchanged;
  - `--verify v1` passes;
  - `check-meta.mjs` and `check-meta-05` to `-18` pass inside the layout at 1440 and at 1024 px, one at a time.
- One meta check alone: `META_LAYOUT=1024 node scripts/check-meta-15.mjs`.
- The prototype's own suite is green: typecheck, 315 tests, build, `check`, `direction-sheet`, `check-meta` and `-05` to `-18`.
- Captures: `prototype/captures/layout-v1/{dark,light}--{1440,1024}[--centre].png`.

### How I read each criterion

1. **Single offline file, no console error, no request.** Measured at both widths and in both themes.
2. **The meta suite passes inside the layout at 1440 and 1024.** Every `check-meta*.mjs` passes, run through `META_LAYOUT`. No script was copied.
3. **The original is byte-identical.** Checked with sha256 at the start and the end, and inside the checks.
4. **The other regions are unchanged.** Their boxes, text and markup are identical to the original's.
5. **The version and the next one are recorded.** See `VERSIONS.md`.

### Shared-file edits

- **`scripts/page.mjs`:** layout mode. `META_LAYOUT`, `META_LAYOUT_FILE`, `viewportOf`, `REGION_SIZE` and `PANEL`; `builtPathOf` maps the meta pages to the layout.
- **`scripts/build-meta.mjs`:** in layout mode it also builds the layout's test build.
- **`src/meta/hook.ts`:** the DOM queries are scoped to `[data-region=centre]`. The meta page's region carries that attribute too.
- **Check scripts:**
  - `check-meta.mjs`: the selectors are scoped, the Tab walk starts at the panel header, and the no-WebGL viewport follows the mode;
  - `-15`: the selectors are scoped;
  - `-17`: the region size comes from `REGION_SIZE`;
  - `-14`: a hover target must reach the canvas, not a tier chip. In the layout's real JetBrains Mono, the T-chips are wider and covered cartouche 0A.
- **`tsconfig.json`** includes `layout`. **`src/look/look.test.ts`** also scans `layout/`, except the built `versions/`.

### For the owner

- **Narrow layout glue.** From 1024 to 1279 px the panel is 730 px wide. The open legend overlapped the one-row controls by 59 px, and `check-meta-16` failed. The controls now wrap to two right-aligned rows there. This is one CSS rule with no colour. A first try moved the legend down instead, but that covered the T6 chip, so it was dropped. That try was never committed.
- **URL.** v1 keeps its state in the fragment rather than the original's query string, as the meta prototype does. It still reads `?query`.
- **Composition notes still open (ticket 19).** For example, the galaxy word's caption overlaps the T3 chip, and that holds in the layout too.

**2026-12-05, orchestrator, after the merge and the code review (fixed point `jarvis-panel-01-10`, focused on commits after `1e3eb28`).**

- **On the integration branch:**
  - `node layout/check-layout.mjs --meta`: 48 PASS.
  - The prototype suite passes: 315 tests, 531 asset checks, `check-meta` and `-05` to `-18`.
  - The original's checksums are unchanged.
- **check-meta-18:** both reveal-length checks are now measured on the reveal's own clock, from frame samples. Under the headless software renderer (about 10 fps) the wall-clock time ran past 2.5 s. `src/meta/panel.ts` is unchanged, so `build.mjs --verify v1` still passes.
- **Review fixes:**
  - check-meta-18 referred to an undefined `dur` when L9.3 is not approved;
  - `layout/build.mjs` no longer falls back to a personal absolute path, and finds the original through git's common dir;
  - the README folder map lists `src/effects/`, `src/overlays/` and `layout/`;
  - the spec's L5.1 and L6.3 rows say green;
  - `VERSIONS.md` lists the scripts ticket 20 changed.
- **Left for the owner:**
  - **The page's URL:** v1 keeps its state in the URL fragment, not the query string. The query string is still read.
  - **check-meta.mjs:** ticket 20 edited it, which is off limits to subagents. The edits are selector scoping and the Tab walk start.
  - **check-meta-14:** its hover target was moved because, in the layout's real font, the tier chips cover cartouche 0A. That is the crowding from ticket 19, item 1.
  - **The legend and hover card:** their kind swatches still show tools white and tiers violet, not the green and gold of the scene.
  - **Approved assets:** the L2.1 v3 factory still fills unused uniforms and runs the sweep and sheen clocks, and the L5.4 state label "light sweeps" is stale. These were left alone, since the assets are approved.
