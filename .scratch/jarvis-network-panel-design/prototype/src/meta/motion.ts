/**
 * The meta prototype's camera and disc motion (ticket 18), as pure numbers: no three.js, no DOM,
 * Node-tested (motion.test.ts). panel.ts wires them to the camera, the world group and the input.
 *
 * - L9.4 camera-flight: a flight tweens the camera's orbit about its target (radius, polar angle,
 *   azimuth the short way round) with galaxy.js's ease-out, over 700 ms. Reduced motion: a jump cut.
 * - L9.5 idle-drift: after 20 s without input the disc turns about its axis at 0.5 degrees a second;
 *   any pointer, wheel or key input stops it where it is, and the 20 s start again. Reduced: off.
 * - L9.6 legend-float (the owner's request of 2026-12-07): every kind the legend selects floats up and
 *   down a little, each kind's symbols together, each kind on its own period and phase; the rings,
 *   spokes, plates and the centre hold still. Reduced: off.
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

/**
 * L9.6 legend-float: the legend's kinds and the assets that draw each kind's symbols in the scene. A
 * tool's status and liveness marks (L6.1 to L6.8) ride with the tool; a cluster's brackets (L4.2) with
 * its crystals. The tier kind is the plates themselves (L5.4 is drawn by L2.1), so it holds still, as
 * the structure does.
 */
export const FLOAT_GROUPS = {
  tool: ['L5.1', 'L6.1', 'L6.2', 'L6.3', 'L6.4', 'L6.5', 'L6.6', 'L6.7', 'L6.8'],
  need: ['L5.2'],
  cluster: ['L4.1', 'L4.2'],
  note: ['L5.5'],
} as const;
export type FloatGroup = keyof typeof FLOAT_GROUPS;

/** Each kind's float: height in world units (about 3 px at the rest camera), period in seconds, phase in radians. */
export const FLOAT: Readonly<Record<FloatGroup, { amplitude: number; period: number; phase: number }>> = {
  tool: { amplitude: 0.035, period: 4.2, phase: 0 },
  need: { amplitude: 0.03, period: 5.3, phase: 1.9 },
  cluster: { amplitude: 0.04, period: 6.4, phase: 3.6 },
  note: { amplitude: 0.03, period: 4.8, phase: 5.0 },
};

/** The float group an asset's code belongs to, or null (it holds still). */
export function floatGroupOf(code: string): FloatGroup | null {
  for (const [group, codes] of Object.entries(FLOAT_GROUPS) as [FloatGroup, readonly string[]][]) if (codes.includes(code)) return group;
  return null;
}

/** A group's lift at `seconds`: a sine about rest, within ±amplitude. */
export function floatLift(group: FloatGroup, seconds: number): number {
  const f = FLOAT[group];
  return f.amplitude * Math.sin((2 * Math.PI * seconds) / f.period + f.phase);
}
