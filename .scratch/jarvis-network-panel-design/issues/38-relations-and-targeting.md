# 38: Relations and targeting (S4)

**What to build:** Relations disappear at rest, as the owner asked (spec revision 3, D11):
- L7.1, the serve arcs, draw only for the hovered or focused element;
- L7.2, the focus beams, keep today's neighbourhood rules, redrawn in `tile.hot` and `crystal.edge` with no purple.

The reticle (L8.1) and the focus halo (L8.2) become voxel-corner brackets and a pixel-stepped ring, with today's timing.

**Blocked by:** 36, 37

**Status:** resolved

**Read first:** spec D0, D11, D13. `direction-s0/focus-tool--panel@2x.png`. Its purple beams are the old look and not the authority (D11). Then references 01 and 02.

- [ ] At rest no relation line is drawn (coherence: "any relation line at rest" is absent)
- [ ] Hovering or focusing a tool, need or cluster draws its serve arcs and beams. The neighbourhood test passes, and the one-hop and two-hop lines are distinguishable without colour
- [ ] No line in these entries uses a purple or violet relation colour from v1; the colours are D6 roles
- [ ] The reticle and halo keep today's timings, triggers and reduced-motion behaviour. Their new forms are recorded `[designed: 38]`
- [ ] check-meta 04 to 18 (focus, hover, Escape, R, URL state) pass on the meta page
- [ ] Light theme, low tier and both viewports: the same language. Lines hold the 1 device px floor
- [ ] Anchors equal the baseline. Every touched entry is one version up and `in review`. Nothing is approved. Values are look parameters with ranges
- [ ] This ticket's `check-21` section, coherence, typecheck, `npm test`, the asset page checks and `check:meta` pass. The composed capture set (focus and hover states especially) is attached

## Comments

**2026-12-07, owner:** approved as it stands, with every deviation and open question in `issues/40-report.md` accepted unchanged; promoted to layout v2 (`prototype/layout/versions/jarvis-layout.v2.html`). Closed.
