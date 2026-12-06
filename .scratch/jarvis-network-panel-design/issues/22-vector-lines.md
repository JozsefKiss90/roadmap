# 22: Vector lines: authority rings, centre boundary, orbit halos

**What to build:** The authority rings (L3.1), centre boundary (L3.3) and orbit halos (L3.2) become one lavender vector family (spec D9, D5, D14 "L3 Rings"; D17 step 4, the line half). Rings have crisp cores with weights ordered inner to outer and a soft halo; ticks and grooves are finer than their ring; the orbit dots are calm instrument dots. The galaxy centre (L3.4) is kept as it is. Owner decision O2 (rings and boundary leave ivory) is taken provisionally and recorded.

**Blocked by:** None (can start immediately)

**Status:** wontfix (superseded by spec revision 3 and tickets 32 to 40, 2026-12-06)

- [ ] L3.1 draws in exactly two calls (core and halo) and L3.3 in two; each halo is a second draw of the host's own geometry, marked as a halo pass, and never on the bloom layer
- [ ] Per-segment core widths and alphas are the D9 table's; the three ring core widths decrease outward and are in the look report with the line path
- [ ] The line resolution follows the canvas and DPR with no DOM access in the factory, and the lines render in the layout build as well as the Vite builds (or D9's fallback is taken and reported)
- [ ] The focus share 0.3 and its fade rate, the orbit dot counts, radii and creep rates are unchanged
- [ ] The indices of the three rings and the centre boundary are reported; the boundary stays below the r 160 ring
- [ ] No shimmer on the rings while orbiting; no gap, notch or bright dot at a circle's closing point; nothing reads gold or ivory
- [ ] Geometry fingerprints at rest equal the baseline for every asset of this ticket (spec AC-G2); no period, phase, duration, rate, trigger, state rule or interaction changed (spec D1, D2)
- [ ] Every changed registry entry is one version up and in review, with its approved version unchanged; nothing is marked approved
- [ ] Each asset's tunable numbers are look parameters inside the spec's ranges, colours are palette keys only, and each asset gives a look report that matches its real materials
- [ ] The ticket's own section of the redesign check passes, with the sections for inventory, geometry and budget; typecheck, the Node tests, each asset's page check, the numbered checks that cover these assets and the meta check pass
- [ ] Only look expectations the spec changes were edited in existing checks and tests; the tests AC-G3 names are untouched
- [ ] A visual critique of fresh captures beside the v1 captures, and a technical audit, each end with no finding above minor
- [ ] Each D12 luminance index is inside its range, or the gap is reported with numbers while the parameters stay inside their permitted ranges
