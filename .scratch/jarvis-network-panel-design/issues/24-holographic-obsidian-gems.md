# 24: Holographic obsidian cluster gems

**What to build:** The cluster gem (L4.1) and the cluster icon that inherits it (L5.3) become cut gems of dark glass with volume (spec D7, D6 row M04, D14 rows L4.1 and L5.3; D17 step 5): far facets visible and darker, fine facet edges in the gem's own hue at a constant screen-space width, a Fresnel rim, a restrained inner fire. Lit gems read as alive and unlit ones as dormant at a glance from the rest camera, in the panel and in the legend. Owner decision O1 is taken provisionally and recorded.

**Blocked by:** None (can start immediately)

**Status:** wontfix (superseded by spec revision 3 and tickets 32 to 40, 2026-12-06)

- [ ] Two passes of the same instanced geometry: a back pass (back faces, no depth write, never on the bloom layer, not a pick target) and a front pass; the look report and the measured materials agree
- [ ] Bloom takes edges only: the front pass is a partial bloom member, and faces and unlit gems output nothing in the bloom source
- [ ] No gem colour role has OKLCH chroma below 0.04; the edge hue is within 6 degrees of the face hue with at least 0.8 of its chroma; nothing on a gem is white
- [ ] The lit edge's index is reported against D12's 0.55 to 0.85, and the lit to unlit edge ratio is at least 2.5
- [ ] Gem screen boxes do not overlap at both polar limits, and no sorting artefact shows there
- [ ] The legend draws both passes in its one shared renderer; on the low tier and in the legend the gem still reads as a gem
- [ ] 57 clusters, their placement, the lit rule, the 9 s glint and the 0.9 s focus sweep are unchanged
- [ ] Geometry fingerprints at rest equal the baseline for every asset of this ticket (spec AC-G2); no period, phase, duration, rate, trigger, state rule or interaction changed (spec D1, D2)
- [ ] Every changed registry entry is one version up and in review, with its approved version unchanged; nothing is marked approved
- [ ] Each asset's tunable numbers are look parameters inside the spec's ranges, colours are palette keys only, and each asset gives a look report that matches its real materials
- [ ] The ticket's own section of the redesign check passes, with the sections for inventory, geometry and budget; typecheck, the Node tests, each asset's page check, the numbered checks that cover these assets and the meta check pass
- [ ] Only look expectations the spec changes were edited in existing checks and tests; the tests AC-G3 names are untouched
- [ ] A visual critique of fresh captures beside the v1 captures, and a technical audit, each end with no finding above minor
- [ ] Each D12 luminance index is inside its range, or the gap is reported with numbers while the parameters stay inside their permitted ranges
