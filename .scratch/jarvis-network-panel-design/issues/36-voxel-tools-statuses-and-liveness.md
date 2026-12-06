# 36: Voxel tools, statuses and liveness (S3)

**What to build:** Every tool becomes a shaded voxel at its star position, as in the direction frame (spec revision 3, D10):
- L5.1, carrying L6.1, L6.3, L6.4 and L6.5: implemented tools are lime cubes with a cyan outline, catalogued tools small dark green cubes.

The statuses and liveness marks the frame does not show are designed in the same voxel language:
- faint and retired tools;
- L6.2, the raised stem;
- L6.6 attention: four corner voxels;
- L6.7 active: an orbiting tile ring;
- L6.8 idle: one dim tile.

Every one stays distinct by form without colour.

**Blocked by:** 32

**Status:** resolved

**Read first:** spec D0, D10, D5, D17 (R6). The S0 drawing `toolVoxels`. Then the direction frame images and references 01 and 02.

- [ ] At the rest camera, dark, high tier, the composed real panel matches the frame for implemented and catalogued tools (AC-9)
- [ ] Implemented voxels are the brightest marks on the panel in rendered luminance (AC-8). Catalogued voxels rank under the halo and spoke tiles and over the ground grid
- [ ] Faint, retired, raised, attention, active and idle are each distinct from the others, and from implemented and catalogued, in a greyscale capture (AC-3). Their designs are recorded `[designed: 36]` and shown on the capture for the owner
- [ ] Picking hits each tool by instance id. Hover, focus, Dim and Hide, and isolate behave as today. The legend-match and liveness-gate tests pass
- [ ] Liveness periods and reduced-motion behaviour are unchanged (attention 1.2 s; static when reduced)
- [ ] No voxel is smaller than 2 device px at the rest camera on either viewport (AC-7). Catalogued voxels never vanish on the low tier
- [ ] Draw calls: each voxel set and each outline colour group is one instanced call or one line object
- [ ] Light theme, low tier and both viewports: the same language
- [ ] Anchors equal the baseline. Every touched entry is one version up and `in review`. Nothing is approved. Values are look parameters with ranges and the colours are D6 roles
- [ ] This ticket's `check-21` section, coherence, typecheck, `npm test`, the asset page checks and `check:meta` pass. The composed capture set is attached

## Comments

**2026-12-07, owner:** approved as it stands, with every deviation and open question in `issues/40-report.md` accepted unchanged; promoted to layout v2 (`prototype/layout/versions/jarvis-layout.v2.html`). Closed.
