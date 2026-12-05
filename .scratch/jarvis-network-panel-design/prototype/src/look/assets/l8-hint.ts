/**
 * L8.7 hint: the hint line's numbers (spec D14 row L8.7), as data, written to CSS by src/meta/theme.ts:
 * cyberTextMute mono, uppercase, in both page themes; gone after the first interaction, as before.
 */
import { defineAssetLook } from '../materials.ts';
import { g } from '../param.ts';

export default defineAssetLook({
  id: 'l8-hint',
  code: 'L8.7',
  family: 'M07',
  colours: { text: 'cyberTextMute' },
  params: {
    textPx: g(11),
    /** Letter spacing in em, kept. */
    tracking: g(0.12),
    /** The fade after the first interaction, in ms, kept. */
    fadeMs: g(600),
  },
  fixed: { face: 'JetBrains Mono', case: 'uppercase' },
});
