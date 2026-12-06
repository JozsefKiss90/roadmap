# 39: HUD (S4)

**What to build:** The HTML overlays move to the direction frame's HUD (spec revision 3, D12):
- **Tier and notes chips (L2.4, L2.5):** the tier chip leads with an amber digit instead of a Roman numeral.
- **Hover card, legend, controls, galaxy word, hint (L8.3 to L8.7):** restyled with chamfered glass, cool grey-blue text and edges, and mono type.
- **Legend:** its icons come from the new drawings.
- **Header (L8.8):** recoloured from purple to the HUD glass and edge (ruling R4, colours only).

**Blocked by:** 32 (the legend icons also need 34 to 37; until they land, the legend shows whatever the scene draws)

**Status:** resolved

**Read first:** spec D0, D12, D17 (R4). `S0_HUD_CSS` in `src/look/direction-s0.ts` and the `s0Label` chip in `src/meta/main.ts`. Then the direction frame images and `docs/agents/design-loop.md`.

- [ ] The frame's HUD values move into the real CSS through the `hud.*` roles. At the rest camera, dark, the HUD matches the frame (AC-9)
- [ ] Tier chips show the digit in `tier.amber` mono bold, then the code-free short name, as in the frame. No Roman numeral remains anywhere
- [ ] The header bar uses `hud.glass` and `hud.edge`, and its structure and counts are unchanged
- [ ] Every text is ≥ 11 px, with contrast ≥ 4.5:1 against its actual backdrop. check-meta-15 and 16 and `check-meta-21`'s HUD checks pass
- [ ] Tab order, focus rings, aria states, key handling, URL state, Dim/Hide, Legend, Reset, Escape and R are unchanged (check-meta 04 to 18)
- [ ] The HUD goes through the design loop with a pass record, and the Impeccable critique and audit end with no finding above minor
- [ ] Light page theme: the panel HUD is identical; the rest of the page is unchanged
- [ ] Every touched entry is one version up and `in review`. Nothing is approved. No colour literal outside `src/look/`
- [ ] The composed capture set is attached beside the frame

## Comments

**2026-12-07, owner:** approved as it stands, with every deviation and open question in `issues/40-report.md` accepted unchanged; promoted to layout v2 (`prototype/layout/versions/jarvis-layout.v2.html`). Closed.
