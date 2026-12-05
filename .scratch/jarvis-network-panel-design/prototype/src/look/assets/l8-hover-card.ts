/**
 * L8.3 hover-card: the card's numbers (spec D11, D14 row L8.3), as data, written to CSS by
 * src/meta/theme.ts. An instrument card: glass with the one backdrop blur of the HUD, a 1 px rim, two
 * corner brackets, and swatches in the scene's own colours.
 */
import { defineAssetLook } from '../materials.ts';
import { g, tuned } from '../param.ts';

export default defineAssetLook({
  id: 'l8-hover-card',
  code: 'L8.3',
  family: 'M07',
  colours: {
    glass: 'cyberGlass', rim: 'hudEdge', bracket: 'hudNeon', text: 'cyberText', textMute: 'cyberTextMute',
    /** D11 swatches: the scene's colours (the scene is drawn in the dark theme, and so is the card). */
    tool: 'toolGreenEdge', tier: 'tierGoldEdge', cluster: 'gemRose', need: 'kindNeedEdge', note: 'kindNoteEdge',
    attention: 'statusAttention', active: 'statusActive', idle: 'statusIdle', retired: 'statusRetired', strike: 'statusRetiredStrike',
  },
  params: {
    /** D11 gives cyberGlass at 86 % (90 % of hudGlass at v1); 88 %, as the chips, for the muted rows. Blurred behind: the card only. */
    glassAlpha: tuned(0.9, 0.88, 0.78, 0.92),
    blurPx: g(6),
    rimAlpha: tuned(0.42, 0.5),
    rimPx: g(1),
    /** D11: the corner brackets, kept. */
    bracketPx: g(2),
    bracketArmPx: g(10),
    /** D14: the card's width limit, kept. */
    maxWidthPx: g(280),
    titlePx: g(13),
    textPx: g(11),
    /** The rule under the title: hudEdge at 22 %, kept. */
    ruleAlpha: g(0.22),
  },
  fixed: { face: 'JetBrains Mono', radius: 'none', role: 'tooltip' },
});
