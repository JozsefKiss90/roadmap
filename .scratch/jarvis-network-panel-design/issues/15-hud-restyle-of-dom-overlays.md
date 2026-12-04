# 15: HUD restyle of the DOM overlays

**What to build:** Restyle the existing DOM overlays of the meta prototype to the HUD look, keeping every one:

- the tier labels (L2.4), as neon-edged chips with numeral, code and short name;
- the notes wedge label (L2.5), as a papyrus-tinted chip;
- the hover card (L8.3), as a neon-edged HUD card;
- the controls (L8.5);
- the galaxy word (L8.6), which crossfades on focus change;
- the hint (L8.7), which fades after the first interaction;
- the header and meta counts (L8.8).

Per the design loop, Impeccable owns the calls on these existing elements. Colours come only from the shared look.

**Blocked by:** 03, 04

**Status:** ready-for-agent

- [ ] Every listed overlay is present and keeps its current behaviour
- [ ] The hover card, labels and controls stay inside the panel bounds, as measured boxes in Playwright
- [ ] Tier labels carry the numeral and fade and lift with tier hover
- [ ] All buttons keep their labels and keyboard focus; text stays at or above the prototype's minimum size
- [ ] Light and dark themes both work
- [ ] Reduced motion: crossfade and fade are instant
