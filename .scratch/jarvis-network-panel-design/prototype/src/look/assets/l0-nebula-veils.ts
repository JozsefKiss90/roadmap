/**
 * L0.3 nebula-veils: its numbers from the redesign (spec D13 "Transparency stacking", D14 "L0
 * Environment", D12 rank 7), as data. The factory (src/assets/l0-nebula-veils/factory.ts) draws
 * with these.
 *
 * The magenta and teal clouds become near-invisible violet depth veils: the same three billboards
 * in the same places, re-tinted to the void's violet and the wireframe's violet, at a third of v1's
 * alpha. No teal: the environment keeps clear of the idle status colour (D3).
 */
import { defineAssetLook } from '../materials.ts';
import { g, p, tuned } from '../param.ts';
import type { Param } from '../param.ts';

/** A value the builder chose where the spec names no number: no range, flagged `chosen: true` (a local marker until the look core has one). */
const chosen = (value: number): Param & { readonly chosen: true } => Object.freeze({ ...p(value), chosen: true as const });

export default defineAssetLook({
  id: 'l0-nebula-veils',
  code: 'L0.3',
  family: 'M01',
  colours: {
    /** The two veils that were magenta (the near one and the far-side one). */
    veil: 'cyberWire',
    /** The veil that was teal: cyberVoidViolet, mixed toward `toward` by `deepMix` (cyberVoidViolet whole drew nothing visible). */
    deep: 'cyberVoidViolet',
    toward: 'cyberWire',
  },
  params: {
    /**
     * How far the deep veil's colour goes from cyberVoidViolet toward cyberWire, in linear light:
     * whole cyberVoidViolet changed the page by at most one 8-bit step, where the cyberWire veils
     * give two or three. The builder's choice (D14 names the two colours, not a mix): chosen(), no range.
     */
    deepMix: chosen(0.7),
    /** D13 and D14: peak alpha 0.12 -> 0.035, in 0.02 to 0.05. */
    alpha: tuned(0.12, 0.05, 0.02, 0.05),
    /** The colour is drawn at 0.8 to 1.4 times its own strength, by the noise: today's. */
    strengthFloor: g(0.8),
    strengthSwing: g(0.6),
    /** How many veils: today's three. */
    veils: g(3),
  },
  fixed: {
    /** Off on the low tier (look.effects.low.nebula), as today. */
    offOnLowTier: true,
  },
  notes: [
    'Additive, never on the bloom layer, as today. The three veils are the full-view transparent layers D13 counts; none is added.',
    'The light theme draws the same alpha as the dark one: the scene is painted in one theme (D11).',
  ],
});
