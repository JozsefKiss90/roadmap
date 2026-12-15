/**
 * The shared pulse clock: one beat every 1 / PULSE_HZ seconds, a sharp attack and an exponential
 * decay, shifted to a mean of zero, so a mark that multiplies its brightness by (1 + depth × beat)
 * keeps its mean brightness. Under prefers-reduced-motion the beat is 0: every edge holds at its mean.
 *
 * The rate is L3.5's own shimmer rate (look/assets/l3-rez-bipyramid.ts, face.rate, 1.2 Hz) doubled,
 * so every vibrating edge beats with the reference asset.
 */
import rez from '@proto/look/assets/l3-rez-bipyramid.ts';

export const PULSE_HZ = 2 * rez.params.face.rate.value;
const DECAY = 5;
const MEAN = (1 - Math.exp(-DECAY)) / DECAY;

/** The beat at time t (seconds): from -MEAN to 1 - MEAN, mean 0 over a beat. */
export function beatAt(t: number): number {
  const phase = t * PULSE_HZ - Math.floor(t * PULSE_HZ);
  return Math.exp(-DECAY * phase) - MEAN;
}

const media = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;

/** Uniforms every pulsed material shares by reference: the beat now, seconds since load, and 0 under reduced motion. */
export const PULSE = { uBeat: { value: 0 }, uTime: { value: 0 }, uMotion: { value: 1 } };

export function reducedMotion(): boolean {
  return media?.matches ?? false;
}

export function tickPulse(nowMs: number): void {
  const t = nowMs / 1000;
  const still = reducedMotion();
  PULSE.uBeat.value = still ? 0 : beatAt(t);
  PULSE.uMotion.value = still ? 0 : 1;
  // under reduced motion the clock stops, so nothing drifts either
  if (!still) PULSE.uTime.value = t;
}
