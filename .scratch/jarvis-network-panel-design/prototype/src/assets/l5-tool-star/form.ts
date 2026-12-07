/**
 * The tool voxel's form per standing status (L6.1 to L6.5; spec revision 3, D10; ticket 36): pure
 * numbers, no three.js, so Node tests them and the factory reads one rule. Each status differs from
 * every other by form, not only by colour: its size, its fill (lit, catalogued or none), its outline
 * and its stem.
 *
 *   implemented (L6.1)  the frame's lit cube, 0.075, opaque, voxel.edge outline [S0]
 *   raised (L6.2)       the same cube lifted to LIFT on a 1 px voxel.lit stem [designed: 36]
 *   catalogued (L6.3)   the bare status: a solid voxel.catalogued cube, 0.046 [designed: 36]
 *   faint (L6.4)        catalogued under Dim, the panel at rest: the S0 cube at alpha 0.85 [S0], 0.036 for the 2 px floor (AC-7), 0.037 and brighter since v5 (owner 2026-12-07)
 *   retired (L6.5)      a grey hollow cube outline, no fill, 0.056 [designed: 36]
 *
 * The sizes, alphas and outline weights are read from each status's look file
 * (src/look/assets/l6-<status>.ts); the lift is the layout's.
 */
import { LIFT, STAR_Y } from '../../layout/index.ts';
import { valueOf } from '../../look/param.ts';
import implementedLook from '../../look/assets/l6-implemented.ts';
import cataloguedLook from '../../look/assets/l6-catalogued.ts';
import faintLook from '../../look/assets/l6-faint.ts';
import retiredLook from '../../look/assets/l6-retired.ts';

/** 0 catalogued, 1 implemented, 2 retired (the scene state's encoding). */
export type StarStatus = 0 | 1 | 2;

/** The edge of an implemented tool's cube, world units: the unit every other size is read against. */
export const STAR_RADIUS = valueOf(implementedLook.params.size) / 2;

export interface StarForm {
  status: StarStatus;
  /** The cube's edge, world units (0 when hidden). */
  size: number;
  /** What fills the cube: voxel.lit, voxel.catalogued, or nothing (a hollow outline). */
  fill: 'lit' | 'catalogued' | 'none';
  fillAlpha: number;
  /** The cube outline drawn round it: the implemented voxel.edge, the retired grey, or none. */
  outline: 'edge' | 'retired' | null;
  /** A raised tool stands on a stem down to the disc (L6.2). */
  stem: boolean;
  /** Whether the voxel and its outline feed the bloom (D5: implemented only). */
  bloom: boolean;
}

export interface FormOptions {
  /** How catalogued tools are drawn: 'dim' is the panel's Dim (faint, L6.4), 'plain' the bare L6.3 form. */
  catalogued?: 'dim' | 'plain';
  /** Under Hide (the scene state's hidden flag): removed. */
  hidden?: boolean;
  /** Whether an implemented tool is lifted onto its stem (L6.2). Off only to show L6.1 alone. */
  raise?: boolean;
}

export function starForm(status: StarStatus, options: FormOptions = {}): StarForm {
  const { catalogued = 'dim', hidden = false, raise = true } = options;
  const base: StarForm =
    status === 1 ? { status, size: valueOf(implementedLook.params.size), fill: 'lit', fillAlpha: valueOf(implementedLook.params.fillAlpha), outline: 'edge', stem: raise, bloom: true }
    : status === 2 ? { status, size: valueOf(retiredLook.params.size), fill: 'none', fillAlpha: 0, outline: 'retired', stem: false, bloom: false }
    : catalogued === 'dim' ? { status, size: valueOf(faintLook.params.size), fill: 'catalogued', fillAlpha: valueOf(faintLook.params.fillAlpha), outline: null, stem: false, bloom: false }
    : { status, size: valueOf(cataloguedLook.params.size), fill: 'catalogued', fillAlpha: valueOf(cataloguedLook.params.fillAlpha), outline: null, stem: false, bloom: false };
  return hidden ? { ...base, size: 0, fillAlpha: 0, outline: null, stem: false } : base;
}

/** A tool's world height: its resting height (LIFT when raised, else STAR_Y) plus its y-spread. */
export function starHeight(status: StarStatus, spread: number, options: { raise?: boolean } = {}): number {
  return (status === 1 && options.raise !== false ? LIFT : STAR_Y) + spread;
}
