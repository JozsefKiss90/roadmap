/**
 * L8.3 hover-card: the card's numbers (spec revision 3 D12, D6 hud.* roles), as data, written to CSS by
 * src/meta/theme.ts. [designed: 39] The frame does not show the card: it takes the chips' ice glass,
 * a 1 px hud.edge rim and the same 6 px clipped corner (no brackets), keeps the one backdrop blur of
 * the HUD, and its swatches are the new scene's colours.
 */
import { defineAssetLook } from '../materials.ts';
import { g, p, tuned } from '../param.ts';

export default defineAssetLook({
  id: 'l8-hover-card',
  code: 'L8.3',
  family: 'M07',
  colours: {
    glass: 'hudIceGlass', rim: 'hudIceEdge', bracket: 'hudIceEdge', text: 'hudIceText', textMute: 'hudIceMute',
    /** D6 swatches: the colours the new scene draws each mark in (tickets 34 to 37), in the scene theme. The need swatch is need.vivid since the owner's recolour (2026-12-07), as L5.2 v4 draws. */
    tool: 'voxelLit', tier: 'tierGoldEdge', cluster: 'crystalEdge', need: 'needVivid', note: 'hudIceText',
    attention: 'tierGoldEdge', active: 'tileHot', idle: 'tileBase', retired: 'structureDim',
  },
  params: {
    /** D12: glass at 88 %, as the chips. Blurred behind: the card only. */
    glassAlpha: tuned(0.9, 0.88, 0.78, 0.92),
    blurPx: g(6),
    /** D12: the 1 px rim, hud.edge at 45 %. */
    rimAlpha: tuned(0.42, 0.45, 0.4, 0.5),
    rimPx: g(1),
    /** [designed: 39] the chips' clipped corner, bottom right. */
    cornerClipPx: p(6, 0, 8),
    /** [designed: 39] no brackets (arm 0), as the frame's chips and keys; the width stays for the frame rule. */
    bracketPx: g(2),
    bracketArmPx: p(0, 0, 10),
    /** The card's width limit, kept. */
    maxWidthPx: g(280),
    titlePx: g(13),
    textPx: g(11),
    /** The rule under the title: hud.edge at 22 %, kept. */
    ruleAlpha: g(0.22),
  },
  fixed: { face: 'JetBrains Mono', radius: 'none', role: 'tooltip' },
});
