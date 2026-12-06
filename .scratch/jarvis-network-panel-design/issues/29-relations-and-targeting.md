# 29: Relations and targeting: arcs, beams, ribbons, reticle, halo

**What to build:** Serve arcs (L7.1), focus beams (L7.2), constellation ribbons (L7.3), the hover reticle (L8.1) and the focus halo (L8.2) are restyled as fine signal paths and crisp targeting marks (spec D14 "L7 Cross-references" and rows L8.1, L8.2, D6 rows M06 and M08; D17 step 8), balanced against the finished stars, marks and rings. Under a focus the eye goes: focused mark, its halo, one-hop neighbours, two-hop neighbours, everything else. Owner decision O2 (the halo ring leaves ivory) is taken provisionally and recorded.

**Blocked by:** 22, 25, 26

**Status:** wontfix (superseded by spec revision 3 and tickets 32 to 40, 2026-12-06)

- [ ] Every width parameter is inside its D14 range and none is wider than v1; the serve arc's mesh keeps its width and the drawn ribbon is narrowed in its shader, so its fingerprint holds
- [ ] Paths, rises, counts, the neighbourhood rule, the grow rate, pulse and flow periods, the reticle's 120 ms snap and the halo's turn rate are unchanged; no pulse or flow under reduced motion
- [ ] Relations stay additive and on the bloom layer; the reticle and halo stay off it and keep their render orders
- [ ] One-hop index is above two-hop; the serve arc is above the r 360 ring; the indices of each relation at rest and lit, the reticle and the halo are reported
- [ ] The halo ring reads the near-white lavender text role with its cyan key ticks; no emission was added to chase rank 1
- [ ] Ribbons at rest are calm under a tier focus and a focused node's ribbons stand out; nothing blows out to white where beams meet
- [ ] Geometry fingerprints at rest equal the baseline for every asset of this ticket (spec AC-G2); no period, phase, duration, rate, trigger, state rule or interaction changed (spec D1, D2)
- [ ] Every changed registry entry is one version up and in review, with its approved version unchanged; nothing is marked approved
- [ ] Each asset's tunable numbers are look parameters inside the spec's ranges, colours are palette keys only, and each asset gives a look report that matches its real materials
- [ ] The ticket's own section of the redesign check passes, with the sections for inventory, geometry and budget; typecheck, the Node tests, each asset's page check, the numbered checks that cover these assets and the meta check pass
- [ ] Only look expectations the spec changes were edited in existing checks and tests; the tests AC-G3 names are untouched
- [ ] A visual critique of fresh captures beside the v1 captures, and a technical audit, each end with no finding above minor
- [ ] Each D12 luminance index is inside its range, or the gap is reported with numbers while the parameters stay inside their permitted ranges
