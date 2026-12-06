# 33: Environment, platform and centre (S2)

**What to build:** The black space and the ground of the panel, ported from the direction frame into the real factories (spec revision 3, D8, D5, D16):
- L0.1, the void and the far ground grid;
- L1.3, the dark translucent platform with its three faint guide rings;
- L3.2, the particle halo, particles only;
- L3.3, the centre boundary ring with its four ticks and the stepped pixel circle;
- L3.4, the translucent voxel step pyramid.

L0.4, the signal packet, is designed in the same language (a lime voxel gliding along a grid line).

**Blocked by:** 32

**Status:** resolved

**Read first:** spec D0, D8, D13. The S0 drawings `voidGround`, `platform`, `orbitHalo`, `centre`, `pixelOutlines` and `centreCore` in `src/direction-s0/drawings.ts`. Then the direction frame images and references 01 to 04.

- [ ] At the rest camera, dark, high tier, the composed real panel matches the frame for these entries: forms, colours, proportions and weight (AC-9). The coherence reviewer says "matches" or lists each difference
- [ ] The L3.2 halo has no continuous line, no dashes and no satellites. Its particle count, band, size classes and seed follow D8
- [ ] L0.1 adds no draw call beyond its own and is never on the bloom layer. The ground grid shows below the horizon, fades with distance, has no moiré at either viewport, and is ≤ 0.5 × the catalogued voxels in rendered luminance
- [ ] L1.3 carries no radial lines. The platform is the only full-view transparent layer
- [ ] L0.4 is high tier only and absent under reduced motion. Its period is 20 to 40 s. Its design is recorded `[designed: 33]` in its look file
- [ ] Light theme, low tier, DPR 1, and the 1024 × 768 and 720 × 720 views read as the same language. Any state the frame does not show is designed and recorded `[designed: 33]`
- [ ] Anchors equal the baseline (AC-1); motion signatures for surviving motions are unchanged (AC-5)
- [ ] Every touched entry is one version up and `in review`. Nothing is approved. The tunable numbers are look parameters with ranges, and the colours are D6 roles
- [ ] This ticket's `check-21` section, the coherence check for these entries, typecheck, `npm test`, each asset's page check and `check:meta` pass
- [ ] The composed capture set (ticket 32's script) is attached beside the frame for the owner

## Comments

**2026-12-07, owner:** approved as it stands, with every deviation and open question in `issues/40-report.md` accepted unchanged; promoted to layout v2 (`prototype/layout/versions/jarvis-layout.v2.html`). Closed.
