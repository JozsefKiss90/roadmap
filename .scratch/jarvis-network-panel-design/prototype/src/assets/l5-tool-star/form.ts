/**
 * The tool star's form per standing status (L6.1 to L6.5): pure numbers, no three.js, so Node tests
 * them and the factory, the pillars and the strikes all read one rule. Each status differs by form,
 * not only by colour: size, lift, edge strength, opacity, split facets, pillar and strike.
 *
 * Size rule (faithful to the original): galaxy.js sizes a star by its status only, as radii of
 * 3.2 px (implemented), 2.4 px (retired) and 1.8 px (catalogued); a tool's authority sets its radius
 * on the disc (layout/existing.ts), not its size. The spec's "size by authority, as now" therefore
 * keeps these status ratios. A factory prop, `authorityGain`, can add an authority term for the
 * owner to judge; it is 0 by default, which is the original.
 *
 * Redesign (ticket 21, spec D12): the look numbers of each row (edge strength, opacity) are read from
 * the status's own look file, src/look/assets/l6-<status>.ts; the sizes, the split and the lift are
 * geometry and stay here, unchanged.
 */
import { LIFT, STAR_Y } from '../../layout/index.ts';
import { valueOf } from '../../look/param.ts';
import implementedLook from '../../look/assets/l6-implemented.ts';
import cataloguedLook from '../../look/assets/l6-catalogued.ts';
import faintLook from '../../look/assets/l6-faint.ts';
import retiredLook from '../../look/assets/l6-retired.ts';

/** 0 catalogued, 1 implemented, 2 retired (the scene state's encoding). */
export type StarStatus = 0 | 1 | 2;

/** World radius of an implemented star's crystal (its tip to its centre). */
export const STAR_RADIUS = 0.05;

/** The original's radii, over the implemented one. */
export const SIZE: Readonly<Record<StarStatus, number>> = { 1: 1, 2: 2.4 / 3.2, 0: 1.8 / 3.2 };

/** Faint (L6.4): catalogued under Dim. Opacity is the original's faint 0.4; scale shrinks a fifth. */
export const FAINT = { opacity: valueOf(faintLook.params.opacity), scale: 0.8 } as const;

export interface StarForm {
  status: StarStatus;
  /** Size over the implemented star's (0 when hidden). */
  scale: number;
  /** Edge strength over full neon: 1 implemented, 0.25 catalogued, 0.3 faint, 0.7 retired (0.2, 0.2 and 0.35 before the redesign, spec D12). */
  edge: number;
  /** Core emission over glow: 1 lit, 0 unlit. */
  glow: number;
  opacity: number;
  /** How far each facet is pushed out along its normal, over the radius: the crack of a retired star. */
  split: number;
  /** 1 full colour, 0 grey. */
  saturation: number;
  /** A raised star stands on a light pillar (L6.2). */
  pillar: boolean;
  /** A retired star carries the struck diagonal (L6.5). */
  strike: boolean;
}

export interface FormOptions {
  /** How catalogued stars are drawn: 'dim' is the panel's Dim (faint, L6.4), 'plain' the bare L6.3 form. */
  catalogued?: 'dim' | 'plain';
  /** Under Hide (the scene state's hidden flag): removed. */
  hidden?: boolean;
  /** Whether an implemented star is lifted onto its pillar (L6.2). Off only to show L6.1 alone. */
  raise?: boolean;
}

export function starForm(status: StarStatus, options: FormOptions = {}): StarForm {
  const { catalogued = 'dim', hidden = false, raise = true } = options;
  const base: StarForm =
    status === 1 ? { status, scale: SIZE[1], edge: implementedLook.params.edge.scale.value, glow: 1, opacity: valueOf(implementedLook.params.opacity), split: 0, saturation: 1, pillar: raise, strike: false }
    : status === 2 ? { status, scale: SIZE[2], edge: valueOf(retiredLook.params.edge), glow: 0, opacity: valueOf(retiredLook.params.opacity), split: 0.22, saturation: 0.15, pillar: false, strike: true }
    : catalogued === 'dim' ? { status, scale: SIZE[0] * FAINT.scale, edge: valueOf(faintLook.params.edge), glow: 0, opacity: FAINT.opacity, split: 0, saturation: 0.6, pillar: false, strike: false }
    : { status, scale: SIZE[0], edge: valueOf(cataloguedLook.params.edge), glow: 0, opacity: valueOf(cataloguedLook.params.opacity), split: 0, saturation: 0.6, pillar: false, strike: false };
  return hidden ? { ...base, scale: 0, opacity: 0, pillar: false, strike: false } : base;
}

/** A star's world height: its resting height (LIFT when raised, else STAR_Y) plus its y-spread. */
export function starHeight(status: StarStatus, spread: number, options: { raise?: boolean } = {}): number {
  return (status === 1 && options.raise !== false ? LIFT : STAR_Y) + spread;
}
