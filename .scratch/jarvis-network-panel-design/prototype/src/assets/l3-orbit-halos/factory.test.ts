/**
 * L3.2 orbit-halos v3 (spec revision 3, D8; ticket 33) through its handle: the particle halo of the
 * direction frame. Expected values come from D8 and the owner ruling, not from the factory.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { look } from '../../look/index.ts';
import { PALETTE } from '../../look/palette.ts';
import { createOrbitHalos } from './factory.ts';

const build = (theme: 'dark' | 'light' = 'dark') => createOrbitHalos({ theme }, look);
const pointsOf = (group: THREE.Object3D) => {
  const out: THREE.Points[] = [];
  group.traverse((o) => { if ((o as THREE.Points).isPoints) out.push(o as THREE.Points); });
  return out;
};
/** Every point, world units, with its drawn size (CSS px) and alpha. */
const particles = (group: THREE.Object3D) => pointsOf(group).flatMap((points) => {
  const pos = points.geometry.getAttribute('position'), size = points.geometry.getAttribute('aSize'), alpha = points.geometry.getAttribute('aAlpha');
  return Array.from({ length: pos.count }, (_, i) => ({ x: pos.getX(i), y: pos.getY(i), z: pos.getZ(i), size: size.getX(i), alpha: alpha.getX(i) }));
});
const near = (a: number, b: number, tol = 1e-4) => Math.abs(a - b) < tol;
const colourOf = (group: THREE.Object3D) => `#${((pointsOf(group)[0]!.material as THREE.ShaderMaterial).uniforms.uColor!.value as THREE.Color).getHexString().toUpperCase()}`;

test('L3.2: about 1,400 points, all between halos[0] + 4 and halos[1] + 6 (496 to 546 layout units), at y 0.03 ± 0.01', () => {
  const handle = build();
  const all = particles(handle.group);
  assert.ok(all.length >= 1300 && all.length <= 1500, `${all.length} points`);
  for (const p of all) {
    const r = Math.hypot(p.x, p.z) * 100;
    assert.ok(r >= 496 - 1e-6 && r <= 546 + 1e-6, `a point at r ${r}`);
    assert.ok(p.y >= 0.02 - 1e-9 && p.y <= 0.04 + 1e-9, `a point at y ${p.y}`);
  }
  handle.dispose();
});

test('L3.2: spread across the band, densest at its middle: no line, no dashed ring (no whole radius holds 10 % of the points)', () => {
  const handle = build();
  const all = particles(handle.group);
  const byRadius = new Map<number, number>();
  for (const p of all) { const r = Math.round(Math.hypot(p.x, p.z) * 100); byRadius.set(r, (byRadius.get(r) ?? 0) + 1); }
  const most = Math.max(...byRadius.values());
  assert.ok(most < all.length * 0.1, `${most} of ${all.length} points at one radius`);
  const middle = all.filter((p) => Math.abs(Math.hypot(p.x, p.z) * 100 - 521) < 12.5).length;
  assert.ok(middle > all.length * 0.6, `the middle half of the band holds ${middle} of ${all.length}`);
  let lines = 0;
  handle.group.traverse((o) => { if ((o as THREE.Line).isLine || (o as THREE.Mesh).isMesh) lines += 1; });
  assert.equal(lines, 0, 'nothing but points: no line or mesh (no satellite)');
  handle.dispose();
});

test('L3.2: one draw of three size classes, 1.5 px α 0.45 (80 %), 2.5 px α 0.7 (17 %), 4 px α 0.95 (3 %), fixed on screen, in orbit.speck', () => {
  const handle = build();
  assert.equal(pointsOf(handle.group).length, 1, 'one points object: one draw');
  const all = particles(handle.group);
  const classes = [[1.5, 0.45, 0.8], [2.5, 0.7, 0.17], [4, 0.95, 0.03]] as const;
  for (const [size, alpha, share] of classes) {
    const members = all.filter((p) => near(p.size, size));
    assert.ok(members.length > 0, `a ${size} px class`);
    assert.ok(members.every((p) => near(p.alpha, alpha)), `${size} px at α ${alpha}`);
    assert.ok(Math.abs(members.length / all.length - share) < 0.03, `${size} px: ${(members.length / all.length).toFixed(3)} of the points`);
  }
  assert.equal(all.filter((p) => !classes.some(([size]) => near(p.size, size))).length, 0, 'no other size');
  const points = pointsOf(handle.group)[0]!;
  const m = points.material as THREE.ShaderMaterial;
  assert.equal(colourOf(handle.group), PALETTE.dark.orbitSpeck);
  assert.ok(m.transparent && m.depthWrite === false);
  assert.equal(points.layers.isEnabled(look.layers.bloom), false, 'never on the bloom layer');
  handle.dispose();
});

test('L3.2: seeded, the same halo every time; the light scene theme (L9.7) paints the same halo in orbit.speck\'s light value', () => {
  const dark = build(), light = build('light');
  assert.deepEqual(particles(dark.group), particles(light.group));
  assert.equal(colourOf(light.group), PALETTE.light.orbitSpeck);
});

test('L3.2: the halo turns slowly about the centre, and holds still under reduced motion and on both tiers alike', () => {
  const handle = build();
  handle.update(1, { reduced: true, tier: 'high' });
  assert.equal(handle.group.rotation.y, 0);
  handle.update(60, { reduced: false, tier: 'high' });
  const turned = handle.group.rotation.y;
  assert.ok(Math.abs(turned) > 0.5 && Math.abs(turned) < 0.75, `60 s turn ${turned} rad (one turn in 600 s)`);
  handle.update(5, { reduced: true, tier: 'low' });
  assert.equal(handle.group.rotation.y, turned);
  handle.dispose();
});
