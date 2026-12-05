/**
 * L2.5 notes-wedge-label: the notes chip's numbers (spec D11, D14 row L2.5), as data, written to CSS
 * by src/meta/theme.ts. The papyrus chip keeps its papyrus tokens (D5) and takes the M07 frame.
 */
import { defineAssetLook } from '../materials.ts';
import { g, p } from '../param.ts';

export default defineAssetLook({
  id: 'l2-notes-wedge-label',
  code: 'L2.5',
  family: 'M07',
  colours: { glass: 'hudPapyrusGlass', rim: 'hudPapyrus', text: 'hudPapyrus' },
  params: {
    /** The papyrus glass and rim, kept. */
    glassAlpha: g(0.88),
    rimAlpha: g(0.45),
    /** D11: the M07 frame, as the tier chip's. */
    cornerClipPx: p(6, 0, 8),
    bracketPx: g(2),
    bracketArmPx: p(6),
    textPx: g(11),
    /** D14: the anchor radius in layout units, kept (src/layout RADII.notesLabel). */
    anchorRadius: g(545),
  },
  fixed: { face: 'JetBrains Mono', radius: 'none', disabled: true },
});
