# 23: Substrate and rim: floor, rim arch, tier plates, meander, sigil ring, tier icon

**What to build:** The ground becomes dark, quiet instrument substrate with thin violet and lavender contours (spec D10, D5, D14 rows L1.3, L1.4, L2.1, L2.2, L2.3, L5.4; D17 step 4, the surface half). The floor (L1.3) shows faint contours at the guide radii and wedge boundaries; the rim arch (L1.4) keeps its carved body with one violet line; the tier plate (L2.1) loses its lit wash and keeps its gold outline; the meander (L2.2) becomes a contour of its key; the sigil ring's bezel (L2.3) goes cool while its glyphs stay tier identity (ivory numerals, gold signs) and bloom only when ignited; the tier icon (L5.4) follows. Owner decisions O2, O3, O4 and O7 are taken provisionally and recorded.

**Blocked by:** None (can start immediately)

**Status:** wontfix (superseded by spec revision 3 and tickets 32 to 40, 2026-12-06)

- [ ] No colour surface: a tinted face or wash has alpha at most 0.06; no gold or ivory is left on the meander, the bezel's ticks and rims or the rim line
- [ ] The floor's contours come only from the existing guide radii and wedge angles and read as a faint shadow of the rings; its 12 s breath is kept and still shows in full motion
- [ ] The glyph meshes of L2.3 and L5.4 carry a working partial-bloom hook, so only an ignited glyph reaches the bloom source; the ignite time 0.25 s is unchanged
- [ ] The rim line keeps its 60 s glint clock; the tier plate draws nothing at rest and is still a pick target; idle, hover, focus and dim of a tier stay distinct
- [ ] The only fingerprint that differs from the baseline is L5.4's on its asset page, by the O7 glyph size change (0.5 to 0.6) alone
- [ ] No texture was added; the meander contour is even and free of sparkle at the rest camera, DPR 1
- [ ] Geometry fingerprints at rest equal the baseline for every asset of this ticket (spec AC-G2); no period, phase, duration, rate, trigger, state rule or interaction changed (spec D1, D2)
- [ ] Every changed registry entry is one version up and in review, with its approved version unchanged; nothing is marked approved
- [ ] Each asset's tunable numbers are look parameters inside the spec's ranges, colours are palette keys only, and each asset gives a look report that matches its real materials
- [ ] The ticket's own section of the redesign check passes, with the sections for inventory, geometry and budget; typecheck, the Node tests, each asset's page check, the numbered checks that cover these assets and the meta check pass
- [ ] Only look expectations the spec changes were edited in existing checks and tests; the tests AC-G3 names are untouched
- [ ] A visual critique of fresh captures beside the v1 captures, and a technical audit, each end with no finding above minor
- [ ] Each D12 luminance index is inside its range, or the gap is reported with numbers while the parameters stay inside their permitted ranges
