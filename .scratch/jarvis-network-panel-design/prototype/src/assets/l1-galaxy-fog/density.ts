/**
 * L1.2 galaxy-fog, the pure half: the fog's radial density profile and its breath. No three.js, so
 * Node tests it. The fog's shader reads the same four radii (FOG_PROFILE) as uniforms and draws the
 * same smoothstep product, times the breath and a noise between 0 and 1, so where this profile is
 * zero (inside the reserved centre and beyond the disc) the fog's alpha is zero too.
 */
import { CENTRE_RADIUS } from '../../layout/index.ts';

/** Radii of the profile, in layout units: zero up to `inner`, full from `full` to `fade`, zero from `outer`. */
export const FOG_PROFILE = { inner: CENTRE_RADIUS, full: CENTRE_RADIUS + 110, fade: 300, outer: 480 } as const;
/** The breathing period in seconds (spec, L1.2). */
export const FOG_BREATH_PERIOD_S = 12;
/** How far the breath swings the density, either way. */
export const FOG_BREATH_DEPTH = 0.18;

/** GLSL's smoothstep. */
export function smoothstep(e0: number, e1: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
}

/** Fog density at layout radius r, times the breath; exactly zero inside the reserved centre. */
export function fogDensity(r: number, breath = 1): number {
  if (r <= FOG_PROFILE.inner) return 0;
  return smoothstep(FOG_PROFILE.inner, FOG_PROFILE.full, r) * (1 - smoothstep(FOG_PROFILE.fade, FOG_PROFILE.outer, r)) * breath;
}

/** The breath at clock t seconds: 1 ± FOG_BREATH_DEPTH over FOG_BREATH_PERIOD_S; held at 1 under reduced motion. */
export function breathOf(t: number, reduced: boolean): number {
  if (reduced) return 1;
  return 1 + FOG_BREATH_DEPTH * Math.sin((t / FOG_BREATH_PERIOD_S) * Math.PI * 2);
}
