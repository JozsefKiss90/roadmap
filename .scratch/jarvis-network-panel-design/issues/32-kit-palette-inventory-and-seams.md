# 32: Kit, palette, inventory and seams (S1)

**What to build:** The shared base every port stands on (spec revision 3, D2, D3, D6, D15, Testing):
- the S0 kit promoted out of `src/direction-s0/` into `src/assets/kit/`, with `look.lines`;
- the direction frame's colours as palette roles;
- the four removals in the inventory;
- the new hook seams: anchors, rendered luminance, feature size;
- the rewritten coherence check;
- a capture script that renders the composed set beside the direction frame.

No asset is redrawn by this ticket.

**Blocked by:** None (can start immediately)

**Status:** resolved

**Read first:** the spec's D0 to D3, D6 and Testing. Look at `direction-s0/rest--panel@2x.png` and `direction-s0/focus-tool--panel@2x.png`, `src/direction-s0/drawings.ts`, and references 01 to 04.

- [ ] `src/assets/kit/` holds `voxel.ts`, `pixel.ts`, `crystal.ts` and `particles.ts`, ported from the S0 helpers with no colour literals (role names in). The shared GLSL for the crystal lives in `src/look/glsl.ts`; `rng` is in `src/look/rng.ts`
- [ ] The fat-line renderer is reachable as `look.lines` and the L3.1 factory uses it from there; the line floor is 1 device px
- [ ] Voxel instances support picking by instance id, a y-scale for flat tiles, yaw, per-instance colour and the S0 face shades
- [ ] Node tests cover the kit's pure parts:
  - the hull has 13 points and is seeded-deterministic;
  - the pixel circle's outline is closed and symmetric;
  - the particle size classes keep their proportions;
  - `rng` is deterministic
- [ ] Every D6 role exists in `palette.ts` in both themes with the frame's values. `src/direction-s0/` reads them from there, so the frame still renders identically (compare with `direction-s0/rest--panel@2x.png`)
- [ ] L0.2, L0.3, L1.2 and L7.3 are marked removed in the parent spec's rows and the registry. The registry test sees 43 entries; nothing else is removed
- [ ] `metaPanel.anchors()` exists, and its baseline is written from layout v1 and committed. `metaPanel.luminance(code)` and `metaPanel.features(code)` exist and are documented in the hook
- [ ] `check-21/00-coherence` asserts the spec's "Absent" list and AC-6 (no retired structure key read by any factory). It is expected to fail on entries not yet ported, and it reports them per entry, not as one failure
- [ ] `scripts/capture-direction.mjs` captures the composed set from the approve-all build, with and without `#direction=s0`, side by side:
  - dark and light, high and low tier;
  - rest, tool focus, gem hover;
  - 1440 × 900 at DPR 2
- [ ] Typecheck, `npm test`, `check:meta` and `check-meta-21` (minus the expected per-entry coherence failures) pass; layout v1 verifies byte-identical
- [ ] No registry entry is approved; no version is bumped by this ticket except where a removal requires it

## Comments

**2026-12-06, lead:** implemented in the working tree, uncommitted.
- **Lead's own reruns:** tsc clean, `npm test` 528/528, `check:meta` and `check-meta-21` pass (20 coherence failures expected, in entries not yet ported), v1 verifies byte-identical. The `#direction=s0` rest and focus frames are pixel-identical to `direction-s0/`.
- **Captures:** `prototype/captures/direction-32/`.
- **Open:**
  - The folders of the four removed assets are still on disk; deleting them was refused by permissions.
  - `check-meta-05`, `-06`, `-13` and `-17` still test the removed assets. They are not in `check:meta`.
  - The unused stand-ins are still in `standins.ts`.
  - The coherence halo-line rule did not catch today's L3.2 ring and needs widening.

**2026-12-07, owner:** approved as it stands, with every deviation and open question in `issues/40-report.md` accepted unchanged; promoted to layout v2 (`prototype/layout/versions/jarvis-layout.v2.html`). Closed.
