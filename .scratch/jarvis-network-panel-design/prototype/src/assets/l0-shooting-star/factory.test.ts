/** L0.4 shooting-star through its handle: one streak every 20 to 40 s at random, forceable, off under reduced motion. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { look } from '../../look/index.ts';
import { createShootingStar } from './factory.ts';
import type { ShootingStarProps } from './factory.ts';

const STEP = 1 / 30;

/** Runs the handle for `seconds` and gives the times (s) at which a streak appeared. */
function starts(props: Partial<ShootingStarProps>, seconds: number, reduced = false): number[] {
  const handle = createShootingStar({ theme: 'dark', ...props }, look);
  const streak = handle.group.children.find((child) => (child as THREE.Mesh).isMesh)!;
  const seen: number[] = [];
  let was = false;
  for (let t = 0; t < seconds; t += STEP) {
    handle.update(STEP, { reduced, tier: 'high' });
    if (streak.visible && !was) seen.push(t);
    was = streak.visible;
  }
  handle.dispose();
  return seen;
}

test('one mesh draws the streak', () => {
  const handle = createShootingStar({ theme: 'dark' }, look);
  assert.equal(handle.group.children.filter((child) => (child as THREE.Mesh).isMesh).length, 1);
  handle.dispose();
});

test('a streak comes every 20 to 40 seconds, at random', () => {
  for (const seed of [1, 2, 3]) {
    const times = starts({ seed }, 400);
    assert.ok(times.length >= 9, `seed ${seed}: ${times.length} streaks in 400 s`);
    const gaps = [times[0]!, ...times.slice(1).map((t, i) => t - times[i]!)];
    for (const gap of gaps) assert.ok(gap >= 20 - STEP && gap <= 40 + 2, `seed ${seed}: gap ${gap.toFixed(2)} s`);
    assert.ok(new Set(gaps.map((g) => Math.round(g))).size > 2, `seed ${seed}: the gaps vary (${gaps.map((g) => g.toFixed(1))})`);
  }
});

test('forced (the preview), a streak shows at once and at every moment after, one flight after another', () => {
  const handle = createShootingStar({ theme: 'dark', forced: true }, look);
  const streak = handle.group.children.find((child) => (child as THREE.Mesh).isMesh)!;
  const heads = new Set<string>();
  for (let t = 0; t < 6; t += STEP) {
    handle.update(STEP, { reduced: false, tier: 'high' });
    assert.ok(streak.visible, `hidden at ${t.toFixed(2)} s`);
    heads.add(String(handle.group.userData.flight));
  }
  assert.ok(heads.size >= 4, `${heads.size} flights in 6 s`);
  handle.dispose();
});

test('under reduced motion there is no shooting star, even forced', () => {
  assert.deepEqual(starts({ seed: 1 }, 200, true), []);
  assert.deepEqual(starts({ forced: true }, 10, true), []);
});
