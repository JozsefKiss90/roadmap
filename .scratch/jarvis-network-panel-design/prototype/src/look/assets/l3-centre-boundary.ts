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
     * D9: 1.0 px, alpha 0.5 in 0.35 to 0.65, halo alpha 0.06 in 0.06 to 0.2; D9 gives the width no
     * range. The alpha is tuned to the bottom of its range, 0.35: the line lies over the dark centre,
     * where contrast is highest, and at 0.5 (and still at 0.4) it read as strongly as the rings.
     */
    widthPx: p(1.0),
    alpha: p(0.35, 0.35, 0.65),
    haloAlpha: p(0.06, 0.06, 0.2),
    /** D9: the halo is drawn this many times the core's width. */
    haloScale: p(3, 2, 4),
    /**
     * M03's edge emission (D6), scaled in 0.4 to 1.0: half the authority rings'. The same hue (emission
     * only multiplies the colour), so the two read as one family, but the boundary stays under the
     * r 160 ring at rest and also under the ring faded to 0.3 by a focus, which the boundary does not
     * follow (it has no states): 0.35 x 0.625 = 0.22 against the faded ring's 0.255 x 1.25 = 0.32.
     */
    emission: emit('glow', p(0.5, 0.4, 1.0)),
    /** The coverage filter's width in device pixels (see l3-authority-rings.ts): not a spec number. */
    filterPx: p(1),
    /** The alpha lift on an sRGB-encoded target (see l3-authority-rings.ts): the same, so both lines move together. */
    encodedAlphaPower: p(0.7),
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
    'It must stay below the r 160 ring in luminance (D9, D14): the same colour at half the emission, alpha 0.35 against 0.85, and 1.0 px against 1.25; below the ring under a focus as well, without a state of its own.',
    'The index is computed at the linear-light alpha; on an sRGB-encoded target (the low tier) the shader writes alpha^encodedAlphaPower as a blend-space compensation, which the index does not take. facts.alphaPowerActive states the power of the last render.',
  ],
});
