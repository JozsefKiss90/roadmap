/**
 * L8.4 legend: the legend's DOM numbers (spec revision 3 D12, D6 hud.* roles), as data, written to CSS
 * by src/meta/theme.ts. The 3D icons are src/meta/legend-icons.ts, drawn by the new factories
 * (tickets 34 to 37); the 2D swatches (shown where there is no WebGL) take the new scene's colours.
 * [designed: 39] The frame does not show the legend open: it takes the chips' ice glass and clipped
 * corner, no brackets.
 */
import { defineAssetLook } from '../materials.ts';
import { g, p, tuned } from '../param.ts';

export default defineAssetLook({
  id: 'l8-legend',
  code: 'L8.4',
  family: 'M07',
  colours: {
    glass: 'hudIceGlass', rim: 'hudIceEdge', hot: 'hudIceNeon', bracket: 'hudIceEdge', text: 'hudIceText', textMute: 'hudIceMute',
    /** D6 swatches: the colours the new scene draws each mark in (tickets 34 to 37). The need swatch is need.vivid since the owner's recolour (2026-12-07), as L5.2 v4 draws. */
    tool: 'voxelLit', tier: 'tierGoldEdge', cluster: 'crystalEdge', need: 'needVivid', note: 'hudIceText',
    attention: 'tierGoldEdge', active: 'tileHot', idle: 'tileBase', retired: 'structureDim',
  },
  params: {
    /** The legend has no blur behind it and holds two columns of text over the scene, so it sits at the top of the range. */
    glassAlpha: tuned(0.9, 0.92, 0.78, 0.92),
    /** D12: the 1 px rim, hud.edge at 45 %. */
    rimAlpha: tuned(0.42, 0.45, 0.4, 0.5),
    rimPx: g(1),
    /** [designed: 39] the chips' clipped corner, bottom right. */
    cornerClipPx: p(6, 0, 8),
    /** [designed: 39] no brackets (arm 0), as the frame's chips and keys. */
    bracketPx: g(2),
    bracketArmPx: p(0, 0, 10),
    headPx: g(11),
    textPx: g(12),
    iconPx: g(18),
    /** [designed: 39] the hovered entry's tint and the isolated entry's, the ice neon in the glass; the underline of the isolated one. */
    hotTint: g(0.08),
    pressedTint: g(0.18),
    underlinePx: g(2),
    /** The other entries while one is isolated, kept. */
    isolateOpacity: g(0.6),
  },
  fixed: { face: 'JetBrains Mono', radius: 'none' },
});
