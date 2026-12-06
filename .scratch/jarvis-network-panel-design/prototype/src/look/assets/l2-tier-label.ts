/**
 * L2.4 tier-label: the tier chip's numbers (spec revision 3 D12, D6 hud.* roles), as data. The chip is
 * DOM: src/meta/theme.ts writes these as CSS custom properties and src/meta/meta.css draws with them.
 *
 * The direction frame's ice-glass chip (ticket 39): a clipped corner, no bracket, a 2 px inset left
 * edge, the tier's digit in tier.amber mono bold, then the code-free short name.
 */
import { defineAssetLook } from '../materials.ts';
import { g, p, tuned } from '../param.ts';

export default defineAssetLook({
  id: 'l2-tier-label',
  code: 'L2.4',
  family: 'M07',
  /** D6 [S0]: hud.glass, hud.edge, hud.neon, hud.text, hud.mute; the digit tier.amber. The code (read only by assistive tech) is hud.mute. */
  colours: { glass: 'hudIceGlass', rim: 'hudIceEdge', hot: 'hudIceNeon', text: 'hudIceText', textMute: 'hudIceMute', code: 'hudIceMute', numeral: 'tierGoldEdge' },
  params: {
    /** D12 [S0]: glass at 88 %. */
    glassAlpha: tuned(0.84, 0.88, 0.78, 0.92),
    /** D12 [S0]: the 1 px rim, hud.edge at 45 %. */
    rimAlpha: tuned(0.42, 0.45, 0.4, 0.5),
    rimPx: g(1),
    /** The hot rim, hud.neon at 85 %, kept. */
    hotRimAlpha: g(0.85),
    /** The rim of the chips that fade back while another is hot, kept. */
    recedeRimAlpha: g(0.22),
    /** How much of the muted text a faded-back chip keeps (92 % keeps the faded text above 4.5:1 on the glass). */
    recedeText: tuned(0.8, 0.92),
    /** D12 [S0]: the 45 degree clipped corner (bottom right), in px. */
    cornerClipPx: p(6, 0, 8),
    /** D12 [S0]: no corner bracket (arm 0); its width stays for the hot frame. */
    bracketPx: g(2),
    bracketArmPx: p(0, 0, 6),
    /** D12 [S0]: the 2 px inset left edge, in hud.edge. */
    edgeInsetPx: p(2, 0, 3),
    /** The text floor: 11 px mono, the digit included. */
    textPx: g(11),
    numeralPx: tuned(12, 11),
    /** The digit's weight: bold, today's. */
    numeralWeight: g(700),
    /** Hover timing and the chip's lift, kept. */
    hoverMs: g(180),
    liftPx: g(3),
    /** [designed: 39] The focused chip: hud.neon (ice) tinted into the glass and an ice underline, as the frame's pressed DIM key. */
    focusTint: g(0.16),
    focusUnderlinePx: g(2),
    /** D1: the anchor radius in layout units, kept (src/layout RADII.tierLabel). */
    anchorRadius: g(482),
  },
  fixed: { face: 'JetBrains Mono', radius: 'none', transform: 'translate only' },
  notes: [
    'Ticket 39: the Roman numeral gives way to the dial\'s digit (D12); the code (T0 to T7) is kept as visually hidden text so the accessible name is unchanged.',
    '[designed: 39] hover, focus and the faded-back state keep ticket 15\'s behaviour in the ice roles: the hot rim and the focus ring are hud.neon, the pale ice, not cyan.',
    'The frame is drawn by the chip\'s ::before (glass, rim, clipped corner, inset edge) and ::after (the hot rim, cross-faded), so the focus ring on the button itself is not clipped.',
  ],
});
