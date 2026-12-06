# 34: Structure and tier identity (S2)

**What to build:** The panel's voxel structure, ported from the direction frame (spec revision 3, D9):
- L2.2, the wedge spokes as runs of flat cyan tiles;
- L3.1, the authority rings as bands of flat violet tiles, three, two and one rows from the centre outward, with no markers, lines or glow;
- L2.3, the block dial: one lit-share block bar per tier;
- L1.4, the rim tier stacks: one lime cube per implemented tool;
- L2.1, re-roled as the per-wedge pick and hover surface that lights its tier's stack and bar;
- L5.4, the legend's tier icon.

Ruling R1 (accepted): the dial uses the log lit-share scale.

**Blocked by:** 32

**Status:** resolved

**Read first:** spec D0, D9, D17 (R1, R2). The S0 drawings `tileSpokes`, `rings`, `blockDial` and `tierStacks`. Then the direction frame images and references 01 to 04.

- [ ] At the rest camera, dark, high tier, the composed real panel matches the frame for these entries (AC-9)
- [ ] The authority bands keep the row counts 3, 2 and 1 and the strength order, and skip tiles where spokes pass. Their rendered luminance ranks under the lit dial blocks and stacks and over the spoke tiles (AC-8)
- [ ] The dial's lit count follows ruling R1 (log scale), and a tier with any implemented tool shows at least one lit block. The notes wedge has no bar
- [ ] The stack count equals each tier's implemented tools in the mock data and in `#state=day1`
- [ ] Hovering or focusing a tier lights its stack and bar (`[designed: 34]`). Tier hover, focus, picking and the tier label behaviour are unchanged otherwise
- [ ] L5.4 in the legend shows a lit dial block beside a stack cube, legible at DPR 1 and 2
- [ ] Every tile set and block set is one instanced draw call
- [ ] Light theme, low tier, both viewports: the same language. Undrawn states are designed and recorded
- [ ] Anchors equal the baseline. Every touched entry is one version up and `in review`. Nothing is approved. Values are look parameters with ranges and the colours are D6 roles
- [ ] This ticket's `check-21` section, coherence, typecheck, `npm test`, the asset page checks and `check:meta` pass. The composed capture set is attached beside the frame

## Comments

**2026-12-07, owner:** approved as it stands, with every deviation and open question in `issues/40-report.md` accepted unchanged; promoted to layout v2 (`prototype/layout/versions/jarvis-layout.v2.html`). Closed.
