# 21: Environment and curved background wireframe

**What to build:** The space behind the disc becomes the redesign's environment (spec D8, D14 "L0 Environment", the L1.2 row; D17 step 3). The void backdrop (L0.1) reads near-black violet and carries the curved background wireframe: a few long, unevenly spaced arcs, computed in its own shader, that read as vast curved space far behind the disc and never as a floor grid, tunnel, checkerboard or graticule. The far starfield (L0.2), nebula veils (L0.3), shooting star (L0.4) and galaxy fog (L1.2) are restyled to stay quieter than every data mark.

**Blocked by:** None (can start immediately)

**Status:** wontfix (superseded by spec revision 3 and tickets 32 to 40, 2026-12-06)

- [ ] The wireframe adds no draw call, object or texture, evaluates at most 10 curves per fragment, fades with the void's reveal, below the horizon, behind the disc and at the zenith, and holds still under reduced motion
- [ ] The wireframe's index, crossings included, is at most 0.4 times the faint star's target (D12 rank 6), and a measured display-luminance cap is asserted and documented
- [ ] Fog, starfield and void glow are each at most 0.04 in index and the nebula at most 0.03, or the gap is reported
- [ ] No cyan or teal in the environment; star, veil and fog counts, positions, timings and the seeded star placement are unchanged
- [ ] The wireframe still reads as far curved space at 808 × 640, 730 × 668 and 720 × 720 and after orbiting to both polar limits; lines are steady at DPR 1 and 2
- [ ] Geometry fingerprints at rest equal the baseline for every asset of this ticket (spec AC-G2); no period, phase, duration, rate, trigger, state rule or interaction changed (spec D1, D2)
- [ ] Every changed registry entry is one version up and in review, with its approved version unchanged; nothing is marked approved
- [ ] Each asset's tunable numbers are look parameters inside the spec's ranges, colours are palette keys only, and each asset gives a look report that matches its real materials
- [ ] The ticket's own section of the redesign check passes, with the sections for inventory, geometry and budget; typecheck, the Node tests, each asset's page check, the numbered checks that cover these assets and the meta check pass
- [ ] Only look expectations the spec changes were edited in existing checks and tests; the tests AC-G3 names are untouched
- [ ] A visual critique of fresh captures beside the v1 captures, and a technical audit, each end with no finding above minor
- [ ] Each D12 luminance index is inside its range, or the gap is reported with numbers while the parameters stay inside their permitted ranges
