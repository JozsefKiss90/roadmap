/**
 * L8.5 controls: the keys' numbers (spec revision 3 D12, D6 hud.* roles), as data, written to CSS by
 * src/meta/theme.ts. The direction frame's ice-glass keys: a clipped corner per group, no bracket; a
 * pressed key reads by its fill and an ice underline, as the frame's DIM.
 */
import { defineAssetLook } from '../materials.ts';
import { g, p, tuned } from '../param.ts';

export default defineAssetLook({
  id: 'l8-controls',
  code: 'L8.5',
  family: 'M07',
  colours: { glass: 'hudIceGlass', rim: 'hudIceEdge', hot: 'hudIceNeon', text: 'hudIceText', textMute: 'hudIceMute' },
  params: {
    /** D12 [S0]: glass at 88 %. */
    glassAlpha: tuned(0.84, 0.88, 0.78, 0.92),
    /** D12 [S0]: the rim, hud.edge at 45 %. */
    rimAlpha: tuned(0.42, 0.45, 0.4, 0.5),
    rimPx: g(1),
    hotRimAlpha: g(0.85),
    /** D12 [S0]: the 45 degree clipped corner (bottom right of each group), in px. */
    cornerClipPx: p(6, 0, 8),
    /** D12 [S0]: no corner bracket (arm 0). */
    bracketPx: g(2),
    bracketArmPx: p(0, 0, 6),
    textPx: g(11),
    keyHeightPx: g(26),
    /** The hovered key's tint and the pressed key's, the ice neon in the glass; the pressed key's underline. Kept in size. */
    hoverTint: g(0.08),
    pressedTint: g(0.18),
    underlinePx: g(2),
    hoverMs: g(180),
  },
  fixed: { face: 'JetBrains Mono', radius: 'none' },
});
