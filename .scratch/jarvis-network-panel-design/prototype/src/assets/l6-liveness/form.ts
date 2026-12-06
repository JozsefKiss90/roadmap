/**
 * The liveness marks as voxels (spec revision 3, D10; ticket 36): pure numbers, no three.js. For one
 * tool's cube (its half edge) at a moment, where each piece of a mark sits, relative to the cube's
 * centre and in the cube's own frame (x outward from the centre of the disc, before the cube's yaw),
 * how big it is, how flat, and how bright. Every piece is a kit voxel; the factory places them.
 *
 *   attention (L6.6)  four small cubes beyond the top corners, pulsing out and brighter, 1.2 s
 *   active (L6.7)     a flat ring of small tiles round the cube's middle, one turn per 2 s
 *   idle (L6.8)       one dim flat tile beside the cube at its foot, breathing in brightness, 6 s
 *
 * `motion` is 1 in motion and 0 under reduced motion, which holds every mark at its rest. `seed`
 * offsets a tool's phase, so marks do not beat in step. The numbers are the look files'
 * (src/look/assets/l6-in-attention.ts, l6-active.ts, l6-idle.ts), all [designed: 36].
 */
import { valueOf } from '../../look/param.ts';
import attentionLook from '../../look/assets/l6-in-attention.ts';
import activeLook from '../../look/assets/l6-active.ts';
import idleLook from '../../look/assets/l6-idle.ts';

export type LiveKind = 'attention' | 'active' | 'idle';

/** Each liveness's period, seconds (v1's). */
export const LIVE_PERIOD: Readonly<Record<LiveKind, number>> = {
  attention: attentionLook.params.period.value, active: activeLook.params.period.value, idle: idleLook.params.period.value,
};

/** How many voxels each mark draws per tool. */
export const LIVE_PIECES: Readonly<Record<LiveKind, number>> = { attention: 4, active: Math.round(valueOf(activeLook.params.tiles)), idle: 1 };

export interface LivePiece {
  /** The piece's centre relative to the cube's centre, world units, in the cube's frame. */
  at: [number, number, number];
  /** Its edge, world units. */
  size: number;
  /** Its height over its edge: 1 a cube, below 1 a flat tile. */
  yScale: number;
  /** Its turn about y in the cube's frame, radians. */
  yaw: number;
  /** Its emission over its palette colour. */
  emission: number;
}

const A = attentionLook.params, R = activeLook.params, I = idleLook.params;
const TAU = Math.PI * 2;

/** The pieces of one mark round a cube of half edge `half`, at time `t` seconds. */
export function liveVoxels(kind: LiveKind, half: number, t: number, motion: number, seed = 0): LivePiece[] {
  const phase = motion ? t / LIVE_PERIOD[kind] + seed : 0;
  if (kind === 'attention') {
    // the beat: 0.5 at rest; in motion 0 to 1, crest a quarter period in
    const beat = motion ? 0.5 + 0.5 * Math.sin(TAU * phase) : 0.5;
    const reach = half * valueOf(A.reach) * (1 + valueOf(A.grow) * (beat - 0.5) * motion);
    const size = valueOf(A.size);
    const emission = motion ? valueOf(A.rest) * (valueOf(A.pulseLow) + valueOf(A.pulseGain) * beat) : valueOf(A.rest);
    const y = half + size / 2 + (reach - half * valueOf(A.reach)) * 0.5;
    return [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([sx, sz]) => ({ at: [sx! * reach, y, sz! * reach], size, yScale: 1, yaw: 0, emission }));
  }
  if (kind === 'active') {
    const n = LIVE_PIECES.active, r = half * valueOf(R.radius), turn = TAU * phase;
    return Array.from({ length: n }, (_, k) => {
      const a = turn + (TAU * k) / n;
      return { at: [Math.cos(a) * r, 0, Math.sin(a) * r], size: valueOf(R.size), yScale: R.yScale.value, yaw: -a, emission: valueOf(R.rest) };
    });
  }
  const beat = motion ? 0.5 + 0.5 * Math.sin(TAU * phase) : 1;
  const emission = valueOf(I.rest) * (motion ? valueOf(I.breathLow) + valueOf(I.breathGain) * beat : 1);
  const size = valueOf(I.size);
  return [{ at: [half * valueOf(I.offset), -half + (size * I.yScale.value) / 2, 0], size, yScale: I.yScale.value, yaw: 0, emission }];
}
