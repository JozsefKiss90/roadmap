/**
 * L2.4 tier-label: the tier chip's numbers (spec D11, D6 row M07, D14 row L2.4), as data. The chip is
 * DOM: src/meta/theme.ts writes these as CSS custom properties and src/meta/meta.css draws with them.
 *
 * A clipped-corner glass chip with one corner bracket: mono numeral (gold), tier code, short name.
 */
import { defineAssetLook } from '../materials.ts';
import { g, p, tuned } from '../param.ts';

export default defineAssetLook({
  id: 'l2-tier-label',
  code: 'L2.4',
  family: 'M07',
  colours: { glass: 'cyberGlass', rim: 'hudEdge', hot: 'hudNeon', text: 'cyberText', textMute: 'cyberTextMute', code: 'cyberLavender', numeral: 'hudNumeral' },
  params: {
    /** D11 gives cyberGlass at 86 % (84 % of hudGlass at v1); 88 % keeps the muted text at 4.5:1 even with the brightest star core behind the chip. */
    glassAlpha: tuned(0.84, 0.88, 0.78, 0.92),
    /** D11: the 1 px rim, hudEdge at 50 % (42 % at v1). */
    rimAlpha: tuned(0.42, 0.5),
    rimPx: g(1),
    /** D11: the hot rim, hudNeon at 85 %, kept. */
    hotRimAlpha: g(0.85),
    /** The rim of the chips that fade back while another is hot, kept. */
    recedeRimAlpha: g(0.22),
    /** How much of the muted text a faded-back chip keeps (80 % at v1; 92 % keeps the faded text above 4.5:1 on the glass). */
    recedeText: tuned(0.8, 0.92),
    /** D11: the 45 degree clipped corner (bottom right), in px. */
    cornerClipPx: p(6, 0, 8),
    /** D11: the corner bracket (top left): 2 px thick, as the card's; its arms in px. */
    bracketPx: g(2),
    bracketArmPx: p(6),
    /** D11: the text floor. The numeral drops from the 12 px serif to the 11 px mono. */
    textPx: g(11),
    numeralPx: tuned(12, 11),
    /** D11: hover timing and the chip's lift, kept. */
    hoverMs: g(180),
    liftPx: g(3),
    /** The focused chip: neon tint in the glass and a neon underline, kept. */
    focusTint: g(0.16),
    focusUnderlinePx: g(2),
    /** D14: the anchor radius in layout units, kept (src/layout RADII.tierLabel). */
    anchorRadius: g(482),
  },
  fixed: { face: 'JetBrains Mono', radius: 'none', transform: 'translate only' },
  notes: [
    'The numeral drops the unbundled Marcellus serif (O6) and stays gold, hudNumeral.',
    'The frame is drawn by the chip\'s ::before (glass, rim, clipped corner, bracket) and ::after (the hot rim, cross-faded), so the focus ring on the button itself is not clipped.',
  ],
});
