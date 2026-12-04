/**
 * Ticket 18's motion, in plain Node: the reveal's timeline (L9.3), the flights' orbit tween (L9.4)
 * and the idle drift's clock (L9.5).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { RADII } from '../layout/index.ts';
import { ignition, PHASES, plateSettle, REVEAL_MS, voidFade } from '../effects/l9-reveal-sequence/timeline.ts';
import { createDrift, DRIFT_DEG_PER_S, FLIGHT_MS, flightProgress, IDLE_MS, orbitAt } from './motion.ts';

const seq = (reveal: number) => ({ reduced: false, reveal, revealSequence: true });
/** The first progress (in steps of 0.001) at which f reaches `level`. */
const firstAt = (f: (t: number) => number, level: number) => {
  for (let i = 0; i <= 1000; i++) if (f(i / 1000) >= level) return i / 1000;
  return Infinity;
};

test('the extended reveal lasts 1.5 to 2.5 s and ends at rest', () => {
  assert.ok(REVEAL_MS.sequence >= 1500 && REVEAL_MS.sequence <= 2500);
  assert.equal(voidFade(seq(1)), 1);
  for (let i = 0; i < 9; i++) assert.equal(plateSettle(seq(1), i), 1);
  for (const r of [RADII.plateInner, 250, RADII.plateOuter]) assert.equal(ignition(seq(1), 0, r), 1);
});

test('the void fades in, then the plates settle, then the stars ignite', () => {
  const voidStart = firstAt((t) => voidFade(seq(t)), 0.01), voidEnd = firstAt((t) => voidFade(seq(t)), 1);
  const plateStart = firstAt((t) => plateSettle(seq(t), 0), 0.01);
  const plateEnd = firstAt((t) => Math.min(...Array.from({ length: 9 }, (_, i) => plateSettle(seq(t), i))), 0.999);
  const starStart = firstAt((t) => ignition(seq(t), 0, RADII.plateInner), 0.01), starEnd = firstAt((t) => ignition(seq(t), 0, RADII.plateOuter), 1);
  assert.ok(voidStart < plateStart && plateStart < starStart, `starts ${voidStart} ${plateStart} ${starStart}`);
  assert.ok(voidEnd < plateEnd && plateEnd < starEnd, `ends ${voidEnd} ${plateEnd} ${starEnd}`);
  assert.equal(PHASES.void.start, 0);
});

test('stars ignite from the centre outward, whatever their angle', () => {
  let last = -1;
  const angles = [0, 1, 2, 3, 4, 5, 6];
  for (let r = RADII.plateInner; r <= RADII.plateOuter; r += 10) {
    const starts = angles.map((a) => firstAt((t) => ignition(seq(t), a, r), 0.01));
    assert.equal(Math.min(...starts), Math.max(...starts), 'the angle does not matter');
    assert.ok(starts[0]! >= last, `radius ${r} ignites at ${starts[0]}, before ${last}`);
    last = starts[0]!;
  }
});

test('the carried-over reveal still sweeps round from angle 0, and reduced motion is at rest', () => {
  const carried = (reveal: number) => ({ reduced: false, reveal });
  assert.ok(firstAt((t) => ignition(carried(t), 0.2, 300), 0.01) < firstAt((t) => ignition(carried(t), 5, 300), 0.01));
  assert.equal(voidFade(carried(0)), 1, 'no void fade without the extended reveal');
  assert.equal(ignition({ reduced: true, reveal: 0, revealSequence: true }, 0, 300), 1);
  assert.equal(plateSettle({ reduced: true, reveal: 0, revealSequence: true }, 3), 1);
  assert.equal(voidFade({ reduced: true, reveal: 0, revealSequence: true }), 1);
});

test('a flight eases out along the orbit, the short way round', () => {
  let last = 0;
  for (let ms = 0; ms <= FLIGHT_MS; ms += 10) {
    const k = flightProgress(ms);
    assert.ok(k >= last);
    last = k;
  }
  assert.equal(flightProgress(FLIGHT_MS), 1);
  assert.ok(flightProgress(FLIGHT_MS / 2) > 0.9, 'ease-out: most of the way in the first half');
  const from = { radius: 16.6, phi: 0.9, theta: 3 }, to = { radius: 16.6, phi: 0.9, theta: -3 };
  const mid = orbitAt(from, to, 0.5);
  assert.equal(mid.radius, 16.6);
  assert.ok(Math.abs(Math.atan2(Math.sin(mid.theta - Math.PI), Math.cos(mid.theta - Math.PI))) < 1e-9, 'crosses π, not 0');
});

test('the idle drift starts after 20 s, turns 0.5°/s and stops on input', () => {
  assert.equal(IDLE_MS, 20_000);
  assert.equal(DRIFT_DEG_PER_S, 0.5);
  const d = createDrift();
  d.touch(1000);
  assert.equal(d.yaw(1000 + 19_999), 0);
  assert.equal(d.drifting(1000 + 19_999), false);
  assert.ok(d.drifting(21_000));
  const deg = (r: number) => (r * 180) / Math.PI;
  assert.ok(Math.abs(deg(d.yaw(31_000)) - 5) < 1e-9, '10 s of drift is 5°');
  d.touch(31_000);
  assert.ok(Math.abs(deg(d.yaw(40_000)) - 5) < 1e-9, 'held where it stopped');
  assert.ok(Math.abs(deg(d.yaw(53_000)) - 6) < 1e-9, 'and resumes 20 s later');
});
