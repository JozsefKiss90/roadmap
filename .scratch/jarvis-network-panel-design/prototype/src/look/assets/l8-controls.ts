/**
 * L8.5 controls: the keys' numbers (spec D11, D14 row L8.5), as data, written to CSS by
 * src/meta/theme.ts. Glass keys with a clipped corner and one corner bracket per group; a pressed key
 * reads by its fill and a neon underline, as before.
 */
import { defineAssetLook } from '../materials.ts';
import { g, p, tuned } from '../param.ts';

export default defineAssetLook({
  id: 'l8-controls',
  code: 'L8.5',
  family: 'M07',
  colours: { glass: 'cyberGlass', rim: 'hudEdge', hot: 'hudNeon', text: 'cyberText', textMute: 'cyberTextMute' },
  params: {
    glassAlpha: tuned(0.84, 0.88, 0.78, 0.92),
    rimAlpha: tuned(0.42, 0.5),
    rimPx: g(1),
    hotRimAlpha: g(0.85),
    /** D11: the 45 degree clipped corner (bottom right of each group), in px. */
    cornerClipPx: p(6, 0, 8),
    /** D11: the corner bracket (top left of each group). */
    bracketPx: g(2),
    bracketArmPx: p(6),
    textPx: g(11),
    keyHeightPx: g(26),
    /** The hovered key's tint and the pressed key's, neon in the glass; the pressed key's underline. Kept. */
    hoverTint: g(0.08),
    pressedTint: g(0.18),
    underlinePx: g(2),
    hoverMs: g(180),
  },
  fixed: { face: 'JetBrains Mono', radius: 'none' },
});
