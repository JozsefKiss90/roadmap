/**
 * L8.7 hint: the hint line's numbers (spec revision 3 D12, D6 hud.* roles), as data, written to CSS by
 * src/meta/theme.ts: hud.mute mono, uppercase, in both page themes; gone after the first interaction,
 * as before.
 */
import { defineAssetLook } from '../materials.ts';
import { g, p } from '../param.ts';

export default defineAssetLook({
  id: 'l8-hint',
  code: 'L8.7',
  family: 'M07',
  colours: { text: 'hudIceMute', knockout: 'hudIceGlass' },
  params: {
    textPx: g(11),
    /** Letter spacing in em, kept (the frame's). */
    tracking: g(0.12),
    /** The fade after the first interaction, in ms, kept. */
    fadeMs: g(600),
    /**
     * The hint has no glass of its own and lies over the disc's rim at 1440 px (and over the T3 chip, an open item):
     * a tight knock-out of the glass colour behind the letters keeps them readable there. Not a glow: it is the
     * darkest role, 3 px wide (design loop pass 1, finding F3).
     */
    knockoutPx: p(3, 0, 4),
  },
  fixed: { face: 'JetBrains Mono', case: 'uppercase' },
});
