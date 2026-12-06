/**
 * L3.3 centre-boundary: its numbers from the redesign's vector-line section (spec D9), as data: a
 * 1 px lavender line with a faint halo at the reserved radius, kept below the r 160 authority ring
 * so the centre is marked without becoming a focal point.
 */
import { defineAssetLook } from '../materials.ts';
import { emit, p } from '../param.ts';

export default defineAssetLook({
  id: 'l3-centre-boundary',
  code: 'L3.3',
  family: 'M03',
  colours: {
    /** D5 (owner decision O2, taken provisionally): centreBoundary goes to the cool family. */
    core: 'cyberLavender',
    halo: 'cyberLavender',
  },
  params: {
    /**
     * D9: 1.0 px, alpha 0.5 in 0.35 to 0.65, halo alpha 0.06; D9 gives the width no range. The alpha is
     * tuned down to 0.4: the line lies over the dark centre, where at 0.5 it read as strongly as the
     * r 160 ring beside it.
     */
    widthPx: p(1.0),
    alpha: p(0.4, 0.35, 0.65),
    haloAlpha: p(0.06),
    /** D9: the halo is drawn this many times the core's width. */
    haloScale: p(3, 2, 4),
    /** M03's edge emission (D6), the same as the authority rings', so the two read as one family of lines. */
    emission: emit('glow', p(1.0, 0.4, 1.0)),
    /** The coverage filter's width in device pixels (see l3-authority-rings.ts): not a spec number. */
    filterPx: p(1),
  },
  fixed: {
    depthTest: true,
    depthWrite: false,
    bloom: false,
    worldUnits: false,
    antialias: 'analytic coverage',
  },
  notes: [
    'Drawn by the authority rings\' own line material (src/assets/l3-authority-rings/vector-line.ts): one draw for the core and one for the halo.',
    'It must stay below the r 160 ring in luminance (D9, D14): the same colour and emission at alpha 0.4 against 0.85, and 1.0 px against 1.5.',
  ],
});
