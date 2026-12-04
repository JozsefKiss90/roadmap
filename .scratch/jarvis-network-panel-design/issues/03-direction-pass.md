# 03: Direction pass: fill the shared look and its direction sheet

**What to build:** Fill the shared look with the real direction:

- the palette for the synthwave-arcade network elements, the antique structure and the galaxy atmosphere;
- emissive levels;
- bloom layer ids and thresholds;
- the reduced-motion flag and the effects tier;
- the generated textures: a glyph atlas with the 12 zodiac signs and the numerals N to VII, the Greek-key meander strip, and the starfield sprite.

Also add a direction sheet page where the owner can judge all of these together. Per the design loop, Hallmark owns the calls on this new page. Colours follow the ADR 0005 rule: node kinds do not reuse the four decision-class colours, and each kind also differs by shape. Read the design-loop doc before starting.

**Blocked by:** 01

**Status:** resolved

- [x] The shared look is the only module that names colours, and covers both the light and dark themes
- [x] No node-kind colour reuses one of the four decision-class colours
- [x] The glyph atlas holds all 12 zodiac signs and the numerals N, I to VII
- [x] The meander strip and the starfield sprite are generated in code, with no network fetch
- [x] The direction sheet shows the palette, emissive levels, bloom on a sample, the glyph atlas and the meander, in both themes
- [x] The direction sheet is captured by Playwright and opens offline with no console errors
- [x] The void backdrop from 01 takes its final colours from the filled shared look

## Comments

**2026-12-04, orchestrator (merged into `jarvis-panel-01-10` at `f0b9a23`).** What changed in the shared look (`.scratch/jarvis-network-panel-design/prototype/src/look/`):

- **Palette:** named entries for both themes covering every layer, kind, status, cross-reference, overlay and grade. `PALETTE_GROUPS` groups them by register.
- **Emissive levels:** faint 0.35, glow 1.25, neon 3.0.
- **Bloom:** layer 11, threshold 0.5, smoothing 0.15, intensity 1.6.
- **Effects:** a high and a low effects budget.
- **Generated textures:** a glyph atlas with the 12 zodiac signs as vector paths and the numerals N and I to VII, the meander strip, and the star sprite.
  - All are rasterised in plain TypeScript into `DataTexture`s, so no font, emoji or network fetch is involved.
  - Each is created lazily and shared.
  - Lookup is `look.glyph(name)`.
- **ADR 0005 test:** every kind colour sits at least ΔE 20 from each of the four decision classes. The closest is 21.3.
- **Bloom threshold:** it reads luminance. Saturated violets and blues bloom only at neon, so the threshold was lowered to 0.5.
- **Contract:** `SharedLook` gains `effects` and `glyph` (additive).

The **direction sheet** is `pages/direction-sheet.html`. It is vanilla three.js with selective bloom and covers both themes. Hallmark made the design calls; its render pass could not run (puppeteer-core missing), so its static lint and the Playwright captures stood in.

- **Open it:** `npm run direction-sheet -- build`, then open `dist/direction-sheet.html`.
- **Check it:** `npm run direction-sheet` builds, checks and captures. The check runs offline, with no console errors and measured counts.
- **Captures:** `captures/direction-sheet/`.

The void backdrop now reads its final colours. Its check passes and it was recaptured. It is still waiting on the owner (`in review`).
