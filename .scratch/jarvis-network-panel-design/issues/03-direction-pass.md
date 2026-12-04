# 03: Direction pass: fill the shared look and its direction sheet

**What to build:** Fill the shared look with the real direction:

- the palette for the synthwave-arcade network elements, the antique structure and the galaxy atmosphere;
- emissive levels;
- bloom layer ids and thresholds;
- the reduced-motion flag and the effects tier;
- the generated textures: a glyph atlas with the 12 zodiac signs and the numerals N to VII, the Greek-key meander strip, and the starfield sprite.

Also add a direction sheet page where the owner can judge all of these together. Per the design loop, Hallmark owns the calls on this new page. Colours follow the ADR 0005 rule: node kinds do not reuse the four decision-class colours, and each kind also differs by shape. Read the design-loop doc before starting.

**Blocked by:** 01

**Status:** ready-for-agent

- [ ] The shared look is the only module that names colours, and covers both the light and dark themes
- [ ] No node-kind colour reuses one of the four decision-class colours
- [ ] The glyph atlas holds all 12 zodiac signs and the numerals N, I to VII
- [ ] The meander strip and the starfield sprite are generated in code, with no network fetch
- [ ] The direction sheet shows the palette, emissive levels, bloom on a sample, the glyph atlas and the meander, in both themes
- [ ] The direction sheet is captured by Playwright and opens offline with no console errors
- [ ] The void backdrop from 01 takes its final colours from the filled shared look
