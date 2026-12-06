/**
 * L8.4 legend: the legend's DOM numbers (spec D11, D14 row L8.4), as data, written to CSS by
 * src/meta/theme.ts. The 3D icons are src/meta/legend-icons.ts and are not described here; the 2D
 * swatches (shown where there is no WebGL) take the scene's colours.
 */
import { defineAssetLook } from '../materials.ts';
import { g, tuned } from '../param.ts';

export default defineAssetLook({
  id: 'l8-legend',
  code: 'L8.4',
  family: 'M07',
  colours: {
    glass: 'cyberGlass', rim: 'hudEdge', hot: 'hudNeon', bracket: 'hudEdge', text: 'cyberText', textMute: 'cyberTextMute',
    /** D11 swatches: the scene's colours. */
    tool: 'toolGreenEdge', tier: 'tierGoldEdge', cluster: 'gemRose', need: 'kindNeedEdge', note: 'kindNoteEdge',
    attention: 'statusAttention', active: 'statusActive', idle: 'statusIdle', retired: 'statusRetired', strike: 'statusRetiredStrike',
  },
  params: {
    /** D11 gives 86 %; the legend has no blur behind it and holds two columns of text over the scene, so it sits at the top of the range. */
    glassAlpha: tuned(0.9, 0.92, 0.78, 0.92),
    rimAlpha: tuned(0.42, 0.5),
    rimPx: g(1),
    /** The two corner brackets, kept in size. At rest they take the rim's lavender (hudEdge), as a chip's and a key's bracket does: cyan is the hot state's. */
    bracketPx: g(2),
    bracketArmPx: g(10),
    headPx: g(11),
    textPx: g(12),
    iconPx: g(18),
    /** The hovered entry's tint and the isolated entry's, neon in the glass; the underline of the isolated one. Kept. */
    hotTint: g(0.08),
    pressedTint: g(0.18),
    underlinePx: g(2),
    /** The other entries while one is isolated, kept. */
    isolateOpacity: g(0.6),
  },
  fixed: { face: 'JetBrains Mono', radius: 'none' },
});
