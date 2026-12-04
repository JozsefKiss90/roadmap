/**
 * The meta prototype's camera and disc motion (ticket 18), as pure numbers: no three.js, no DOM,
 * Node-tested (motion.test.ts). panel.ts wires them to the camera, the world group and the input.
 *
 * - L9.4 camera-flight: a flight tweens the camera's orbit about its target (radius, polar angle,
 *   azimuth the short way round) with galaxy.js's ease-out, over 700 ms. Reduced motion: a jump cut.
 * - L9.5 idle-drift: after 20 s without input the disc turns about its axis at 0.5 degrees a second;
 *   any pointer, wheel or key input stops it where it is, and the 20 s start again. Reduced: off.
 *
 * The reveal's timeline (L9.3) lives with the assets that read it: src/effects/l9-reveal-sequence/timeline.ts.
 */
import { easeOutExpo } from '../effects/l9-reveal-sequence/timeline.ts';

export const FLIGHT_MS = 700;
export const IDLE_MS = 20_000;
export const DRIFT_DEG_PER_S = 0.5;

/** A camera place on its orbit about the target: distance, polar angle from +y, azimuth about y. */
export interface Orbit { radius: number; phi: number; theta: number }

/** The ease-out a flight follows, from elapsed time: 0 at the start, 1 at the end. */
export const flightProgress = (elapsedMs: number, durationMs = FLIGHT_MS) => easeOutExpo(Math.min(1, Math.max(0, elapsedMs / durationMs)));

/** The shortest signed turn from azimuth `from` to `to`, in (-π, π]. */
export const shortTurn = (from: number, to: number) => {
  const d = to - from;
  return Math.atan2(Math.sin(d), Math.cos(d));
};

/** The orbit a flight from `from` to `to` has reached at eased progress k: each coordinate linearly, the azimuth the short way. */
export function orbitAt(from: Orbit, to: Orbit, k: number): Orbit {
  return { radius: from.radius + (to.radius - from.radius) * k, phi: from.phi + (to.phi - from.phi) * k, theta: from.theta + shortTurn(from.theta, to.theta) * k };
}

/**
 * The idle drift's clock. `touch(now)` marks input (or the end of the reveal or a flight): the drift
 * stops where it is and waits `idleMs` again. `yaw(now)` is the disc's turn about its axis.
 */
export function createDrift(options: { idleMs?: number; degPerS?: number } = {}) {
  const idleMs = options.idleMs ?? IDLE_MS;
  const rate = ((options.degPerS ?? DRIFT_DEG_PER_S) * Math.PI) / 180 / 1000; // radians per ms
  let quietSince = 0, base = 0;
  const turned = (now: number) => Math.max(0, now - quietSince - idleMs) * rate;
  return {
    idleMs,
    /** Radians per second. */
    rate: rate * 1000,
    touch(now: number) { base += turned(now); quietSince = now; },
    /** Whether the disc is turning at `now`. */
    drifting: (now: number) => now - quietSince >= idleMs,
    /** When the drift will start, if nothing touches it first. */
    startsAt: () => quietSince + idleMs,
    yaw: (now: number) => base + turned(now),
  };
}
export type Drift = ReturnType<typeof createDrift>;
