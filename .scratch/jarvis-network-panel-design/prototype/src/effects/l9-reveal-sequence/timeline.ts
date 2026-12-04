/**
 * L9.3 reveal-sequence: the timeline every asset reads off the one reveal progress (MetaState.reveal,
 * 0 at load, 1 at rest, linear in time). Pure numbers: no three.js, no DOM, Node-tested.
 *
 * Two reveals share the same progress value:
 *
 * - the carried-over reveal (the Jarvis prototype's galaxy.js, while L9.3 is not approved): 1.5 s,
 *   the plates rise in turn and the stars light round the disc from angle 0;
 * - the extended reveal (L9.3 approved, MetaState.revealSequence true): 2 s, in order, the void
 *   fades in, the plates settle in turn, then the stars ignite from the centre outward.
 *
 * Under reduced motion the meta prototype passes reveal 1 at once, so every function here answers
 * "at rest".
 */
import { RADII } from '../../layout/index.ts';

/** How long each reveal plays (ms). */
export const REVEAL_MS = { carried: 1500, sequence: 2000 } as const;

/**
 * The extended reveal's phases, as fractions of the reveal progress: the void's fade window, the
 * plates' settle (first plate's start, the stagger between plates, one plate's settle), and the
 * stars' ignition (the innermost star's start, how much later the outermost starts, one star's
 * ignition).
 */
export const PHASES = {
  void: { start: 0, end: 0.3 },
  plates: { start: 0.12, stagger: 0.03, span: 0.35 },
  stars: { start: 0.42, spread: 0.46, span: 0.12 },
} as const;

/** What the reveal functions read from a frame's state (the meta prototype's MetaState). */
export interface RevealState {
  reduced: boolean;
  /** 0 at load, 1 at rest; absent means at rest. */
  reveal?: number;
  /** True while the extended L9.3 reveal drives `reveal`; absent or false: the carried-over reveal. */
  revealSequence?: boolean;
}

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
/** The flights' and the original reveal's ease-out (galaxy.js easeOut). */
export const easeOutExpo = (t: number) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t));
const easeOutCubic = (t: number) => 1 - Math.pow(1 - clamp01(t), 3);

/** A frame's reveal progress, or 1 when it is at rest (no reveal, or reduced motion). */
export function progressOf(state: RevealState): number {
  return state.reveal === undefined || state.reduced ? 1 : clamp01(state.reveal);
}

/** The void's opacity: 1 at rest; under the extended reveal it fades in first. */
export function voidFade(state: RevealState): number {
  if (!state.revealSequence) return 1;
  const t = progressOf(state);
  return t >= 1 ? 1 : easeOutCubic((t - PHASES.void.start) / (PHASES.void.end - PHASES.void.start));
}

/** How far plate `i` has settled into place (0 below the plane, 1 in place), eased. */
export function plateSettle(state: RevealState, i: number): number {
  const t = progressOf(state);
  if (t >= 1) return 1;
  const k = state.revealSequence
    ? clamp01((t - PHASES.plates.start - i * PHASES.plates.stagger) / PHASES.plates.span)
    : clamp01((t * 1.5 - i * 0.06) / 0.7); // galaxy.js
  return easeOutExpo(k);
}

/** A star's (need's, note's) planar layout radius as a share of the plates' span: 0 innermost, 1 at the rim. */
export const radialShare = (r: number) => clamp01((r - RADII.plateInner) / (RADII.plateOuter - RADII.plateInner));

/** The reveal progress at which an element at layout radius `r` starts to ignite (extended reveal). */
export const igniteStart = (r: number) => PHASES.stars.start + PHASES.stars.spread * radialShare(r);

/** The carried-over reveal's sweep: elements light round the disc from angle 0 (galaxy.js aSweep). */
export const sweepOf = (a: number, offset = 0.1) => ((((a % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)) / (2 * Math.PI)) * 0.9 + offset;

/**
 * How far an element at layout angle `a` and radius `r` has ignited (0 dark, 1 lit). The extended
 * reveal ignites from the centre outward; the carried-over one sweeps round from angle 0 (`offset`
 * is galaxy.js's per-kind start: 0.1 for tools, 0.16 for needs).
 */
export function ignition(state: RevealState, a: number, r: number, offset = 0.1): number {
  const t = progressOf(state);
  if (t >= 1) return 1;
  if (state.revealSequence) return clamp01((t - igniteStart(r)) / PHASES.stars.span);
  return clamp01((t * 1.35 - sweepOf(a, offset)) / 0.18);
}
