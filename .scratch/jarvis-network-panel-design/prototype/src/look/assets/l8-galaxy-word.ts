/**
 * L8.6 galaxy-word: the display word's numbers (spec revision 3 D12, D6 hud.* roles), as data, written
 * to CSS by src/meta/theme.ts. The direction frame's word: pale hud.text in bold mono, tracked
 * 0.12 em, with no glow; the caption beside it is an ice-glass readout.
 */
import { defineAssetLook } from '../materials.ts';
import { g, p, tuned } from '../param.ts';

export default defineAssetLook({
  id: 'l8-galaxy-word',
  code: 'L8.6',
  family: 'M07',
  colours: { word: 'hudIceText', glow: 'hudIceEdge', glass: 'hudIceGlass', rim: 'hudIceEdge', text: 'hudIceText', value: 'hudIceText' },
  params: {
    /** D12 [S0]: letter spacing in em. */
    tracking: p(0.12, 0.08, 0.16),
    /** The word's size: clamp(min, 3.4vw, max), kept. */
    minPx: g(28),
    maxPx: g(46),
    captionPx: g(12),
    /** The caption's readout: the ice glass at 88 % and the rim at 45 %, as the chips. */
    captionGlassAlpha: tuned(1, 0.88, 0.78, 0.92),
    captionRimAlpha: tuned(0.35, 0.45, 0.4, 0.5),
    /** The crossfade, kept. */
    enterMs: g(360),
    leaveMs: g(260),
  },
  fixed: { face: 'JetBrains Mono', weight: '800', radius: 'none', shadow: 'none' },
  notes: ['Ticket 39: Unbounded and its glow give way to the frame\'s bold mono with no text shadow (D12).'],
});
