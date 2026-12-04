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

**Status:** resolved

- [x] Every listed overlay is present and keeps its current behaviour
- [x] The hover card, labels and controls stay inside the panel bounds, as measured boxes in Playwright
- [x] Tier labels carry the numeral and fade and lift with tier hover
- [x] All buttons keep their labels and keyboard focus; text stays at or above the prototype's minimum size
- [x] Light and dark themes both work
- [x] Reduced motion: crossfade and fade are instant

## Comments

**2026-12-04, orchestrator (merged into `jarvis-panel-11-20`, worktree commits `8868411` and `50e1f7c`).**

### What was built

The meta prototype's DOM overlays are restyled to the HUD look. Every overlay is still there and behaves as before.

- **Tier labels (L2.4):** dark glass chips with a violet neon edge.
  - Each chip shows a gold Roman numeral (T0 is N), then the code and the short name.
  - On tier hover (label, plate or keyboard), the chip brightens to a cyan edge and lifts 3 px, and the others dim.
  - A focused chip gets a tinted fill and a neon underline.
- **Notes label (L2.5):** a papyrus-tinted chip.
- **Hover card (L8.3):** a neon-edged glass card with corner brackets.
- **Controls (L8.5):** glass keys, with a fill and underline when pressed and a cyan focus ring.
- **Galaxy word (L8.6):** crossfades when the focus changes.
- **Hint (L8.7):** fades after the first interaction.
- **Header and counts (L8.8):** a glowing dot and fixed-width numerals.
- **Reduced motion:** the crossfade and the fades are instant.
- **Text size:** all text is at least 11 px. The prototype's smallest was 10 px.

### Commands

Run from the prototype folder:
- Open it: `npm run build:meta`, then open `dist/meta.html`.
- Check it: `node scripts/check-meta-15.mjs`. It measures:
  - the boxes stay inside the panel;
  - labels, keyboard focus and text size;
  - both themes;
  - reduced motion.
- Capture it: `node scripts/capture-hud-15.mjs` writes to `captures/hud/`.

### Shared-file edits

- `src/look/palette.ts`: 7 `hud*` keys under "HUD (ticket 15)".
- `src/meta/theme.ts`: 7 `--hud-*` CSS variables.
- `src/meta/overlays.ts` and `meta.css`: rewritten. `.g-late` now uses `backwards` fill, so the hint's fade animates instead of jumping.
- `src/meta/main.ts`: 2 lines, for `paintChrome`.
- `src/meta/panel.ts`: 1 line in `setTierHover`, which sets the `hot` class.
- `scripts/check-meta.mjs`: the tier-label lookup now leaves out the numeral.

### For the owner to rule on

- **Dark chips in both themes:** the chips, card, controls and legend use dark glass even in the light theme, because the light theme's backdrop is still dark. The galaxy word, hint and header keep the page theme. Ticket 19 should judge this once the real backdrop is approved.
- **Hint overlapping the T3 label:** at the default view the hint overlaps the T3 label. The original prototype already did this.
- **Fonts:** the numeral asks for Marcellus, but no font is bundled, so it falls back to a system serif.
- **Unrequested extras:** corner brackets on the legend, and a glass backing behind "Catalogued".
- **Design-loop record:** Impeccable made the calls from the brief alone, and no design-loop pass record was written.
