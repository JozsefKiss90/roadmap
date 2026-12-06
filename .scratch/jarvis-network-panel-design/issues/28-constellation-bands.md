# 28: Constellation bands

**What to build:** The constellation band (L4.2) changes from a tinted violet sector to a thin violet outline of the same band with a near-invisible fill (spec D14 row L4.2, D6 row M03; D17 step 6). It is balanced against the finished rings and substrate: at rest a band is the quietest member of the line family, the rim does not become dense where bands, meander and bezel meet, and the eye can still group a cluster's stars. The focused band is the brightest band without becoming a colour surface.

**Blocked by:** 22, 23

**Status:** wontfix (superseded by spec revision 3 and tickets 32 to 40, 2026-12-06)

- [ ] The outline comes from the band's existing geometry in its shader: no new object, geometry or texture, one draw call as before, nothing on the bloom layer
- [ ] Fill alpha at rest is at most 0.05; rest and focused values are inside the D14 ranges
- [ ] The rest outline's index is below the r 160 ring's and the focused band's is the highest of all bands
- [ ] The band geometry module's exports and numbers are unchanged
- [ ] Outline density at the rim and cluster grouping without the fill were both checked by eye and reported
- [ ] Geometry fingerprints at rest equal the baseline for every asset of this ticket (spec AC-G2); no period, phase, duration, rate, trigger, state rule or interaction changed (spec D1, D2)
- [ ] Every changed registry entry is one version up and in review, with its approved version unchanged; nothing is marked approved
- [ ] Each asset's tunable numbers are look parameters inside the spec's ranges, colours are palette keys only, and each asset gives a look report that matches its real materials
- [ ] The ticket's own section of the redesign check passes, with the sections for inventory, geometry and budget; typecheck, the Node tests, each asset's page check, the numbered checks that cover these assets and the meta check pass
- [ ] Only look expectations the spec changes were edited in existing checks and tests; the tests AC-G3 names are untouched
- [ ] A visual critique of fresh captures beside the v1 captures, and a technical audit, each end with no finding above minor
- [ ] Each D12 luminance index is inside its range, or the gap is reported with numbers while the parameters stay inside their permitted ranges
