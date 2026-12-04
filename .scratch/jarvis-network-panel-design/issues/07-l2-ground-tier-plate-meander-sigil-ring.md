# 07: L2 ground: tier plates, meander borders, sigil ring

**What to build:** The tier galaxies on the fixed plane:

- **L2.1 tier-plate:** bevelled obsidian-glass sectors for the tiers and the notes wedge, with a hover light sweep and the reveal settle.
- **L2.2 meander-border:** Greek-key wedge edges that brighten for the focused wedge.
- **L2.3 sigil-ring:** an engraved bezel carrying each tier's Roman numeral (T0 is N) and zodiac glyph. The glyph lights neon when its tier is hovered or focused.

Clicking a plate or a sigil focuses the tier, as the plate does today.

**Blocked by:** 02, 03, 04

**Status:** resolved

- [x] Each of L2.1 to L2.3 has a factory, an asset prototype stepping through idle, hover, focused and dimmed, captures and passing contract checks
- [x] Every plate, border and sigil sits at y = 0, checked through the test hook
- [x] Each tier wedge shows its numeral and its zodiac sign; T0 reads "N"
- [x] Hovering a tier sweeps light across its wedge and brightens its sigil; clicking the plate or the sigil focuses the tier
- [x] The notes wedge is drawn by L2.1
- [x] Each stays within its budget; all are "in review" in the registry

## Comments

**2026-12-04, orchestrator (merged into `jarvis-panel-01-10` at `195b9f7`).**

### What was built

- **L2.1 `l2-tier-plate`:** nine bevelled obsidian-glass sectors, T0 to T7 plus notes, with the top face at y = 0. It costs 9 draw calls.
  - States: hover lifts the plate and repeats a light sweep across it; focused lifts it further and glows the edges; dimmed recedes it.
  - The plates rise into place in turn during the reveal.
  - The eight tier meshes are the pick targets.
- **L2.2 `l2-meander-border`:** 18 Greek-key strips in one call. The focused wedge's edges brighten.
- **L2.3 `l2-sigil-ring`:** an engraved bezel at r 462, plus 16 instanced glyph quads in two calls.
  - The glyphs are the numerals in ivory and the zodiac signs in gold. T0 reads "N" with Aries.
  - When a tier is hovered or focused, its glyphs turn `sigilNeon` at the neon emissive level.
  - The glyph mesh is a pick target, so clicking a sigil focuses its tier.

### How to open and check it

From the prototype folder:

- Open: `npm run build:asset <id>`, then open `dist/<id>.html`.
- Check: `npm run check <id>`.
- Capture: `npm run capture <id>`. Panel shots of the real L2 assets in the test build are in `captures/l2-ground-meta/`.
- Meta check: `node scripts/check-meta-07.mjs` (23 checks). It covers:
  - y = 0 for every plate, border and sigil;
  - each tier's numeral and sign, with T0 reading N;
  - hovering a plate sweeps it and lights its sigil;
  - clicking a plate or a sigil focuses the tier;
  - the reveal settles the plates.

### Shared-file edits

- Registry lines.
- The L2 lines in `COMPOSITION`.
- One hook member, `assetState(code)`. It merged alongside ticket 05's `drawables`.

### Notes

- **Shared textures:** the meander and sigils sample clones of the shared look textures, so dispose returns to baseline.
- **Animation outside the full panel:** the meander and sigils are not animated on their own. Their short ease-ins advance only while frames are drawn, which the plate keeps happening in the panel.

### Waiting on the owner

L2.1, L2.2 and L2.3 are `in review` at v1. Captures are in `captures/l2-*/`.
