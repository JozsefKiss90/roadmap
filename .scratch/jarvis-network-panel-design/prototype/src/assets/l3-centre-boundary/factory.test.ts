/**
 * L3.3 centre-boundary v3 (spec revision 3, D8 and D4; ticket 33) through its handle: the ring at
 * the reserved radius with four ticks, and the stepped pixel circle inside it. Expected values are
 * D8's and D4's.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { look } from '../../look/index.ts';
import { PALETTE } from '../../look/palette.ts';
import { createCentreBoundary } from './factory.ts';

type Seg = { a: THREE.Vector3; b: THREE.Vector3; width: number; alpha: number; colour: string };
/** Every core segment of every vector line, with its style and its line's colour. */
function segments(group: THREE.Object3D): Seg[] {
  const out: Seg[] = [];
  group.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh || o.userData.pass === 'halo') return;
    const g = mesh.geometry, s = g.getAttribute('instanceStart'), e = g.getAttribute('instanceEnd'), st = g.getAttribute('instanceStyle');
    if (!s || !e || !st) return;
    const colour = `#${((mesh.material as THREE.ShaderMaterial).uniforms.uColor!.value as THREE.Color).getHexString().toUpperCase()}`;
    for (let i = 0; i < s.count; i++) out.push({ a: new THREE.Vector3().fromBufferAttribute(s, i), b: new THREE.Vector3().fromBufferAttribute(e, i), width: st.getX(i), alpha: st.getY(i), colour });
  });
  return out;
}
const r = (v: THREE.Vector3) => Math.hypot(v.x, v.z) * 100;
/** The attributes are float32: equal to about 1e-5. */
const near = (a: number, b: number, tol = 1e-4) => Math.abs(a - b) < tol;

test('L3.3: a 1 px ring at exactly r 70 in structure.dim at α 0.55, closed, on the plane', () => {
  const handle = createCentreBoundary({ theme: 'dark' }, look);
  const ring = segments(handle.group).filter((s) => s.colour === PALETTE.dark.structureDim && near(r(s.a), 70) && near(r(s.b), 70));
  assert.ok(ring.length >= 360, `${ring.length} ring segments`);
  assert.ok(ring.every((s) => near(s.width, 1) && near(s.alpha, 0.55) && near(s.a.y, 0.002, 1e-6)));
  const turn = ring.reduce((sum, s) => sum + Math.abs(Math.atan2(s.a.x * s.b.z - s.a.z * s.b.x, s.a.x * s.b.x + s.a.z * s.b.z)), 0);
  assert.ok(near(turn, Math.PI * 2, 1e-3), `the ring turns ${turn} rad`);
  handle.dispose();
});

test('L3.3: four ticks at 45° + k·90°, from r 62 to 78, α 0.6', () => {
  const handle = createCentreBoundary({ theme: 'dark' }, look);
  const ticks = segments(handle.group).filter((s) => s.colour === PALETTE.dark.structureDim && Math.abs(r(s.a) - r(s.b)) > 1);
  assert.equal(ticks.length, 4);
  const angles = ticks.map((s) => ((THREE.MathUtils.radToDeg(Math.atan2(s.a.x, -s.a.z)) % 360) + 360) % 360).sort((x, y) => x - y);
  angles.forEach((a, k) => assert.ok(near(a, 45 + 90 * k, 1e-3), `tick ${k} at ${a}°`));
  for (const s of ticks) {
    assert.ok(near(Math.min(r(s.a), r(s.b)), 62) && near(Math.max(r(s.a), r(s.b)), 78) && near(s.alpha, 0.6));
  }
  handle.dispose();
});

test('L3.3: a stepped pixel circle of radius 0.66 on a 0.06 grid, in pixel.line at α 0.75: axis-aligned, closed, inside the ring', () => {
  const handle = createCentreBoundary({ theme: 'dark' }, look);
  const pixel = segments(handle.group).filter((s) => s.colour === PALETTE.dark.pixelLine);
  assert.ok(pixel.length > 40, `${pixel.length} pixel segments`);
  const ends = new Map<string, number>();
  const key = (v: THREE.Vector3) => `${v.x.toFixed(5)},${v.z.toFixed(5)}`;
  for (const s of pixel) {
    assert.ok(near(s.a.x, s.b.x, 1e-6) || near(s.a.z, s.b.z, 1e-6), 'each step is along x or z');
    assert.ok(near(s.a.distanceTo(s.b), 0.06, 1e-6), 'each step one cell long');
    assert.ok(near(s.alpha, 0.75) && near(s.width, 1) && near(s.a.y, 0.003, 1e-6));
    assert.ok(r(s.a) < 70 && r(s.b) < 70, 'inside the ring');
    for (const v of [s.a, s.b]) ends.set(key(v), (ends.get(key(v)) ?? 0) + 1);
  }
  assert.ok([...ends.values()].every((n) => n % 2 === 0), 'closed: every corner meets an even number of steps');
  const reach = Math.max(...pixel.map((s) => Math.max(Math.abs(s.a.x), Math.abs(s.a.z))));
  assert.ok(reach > 0.6 && reach <= 0.66 + 0.06, `reaches ${reach}`);
  handle.dispose();
});

test('L3.3: nothing on the bloom layer, no states; the light scene theme (L9.7) changes no alpha, and dark comes back whole', () => {
  const handle = createCentreBoundary({ theme: 'dark' }, look);
  const before = segments(handle.group).map((s) => [s.colour, s.alpha]);
  handle.group.traverse((o) => assert.equal(o.layers.isEnabled(look.layers.bloom), false, o.name));
  handle.update(1, { reduced: false, tier: 'high', focus: 'tool:x', hover: 'tool:y' });
  handle.setTheme!('light');
  assert.deepEqual(segments(handle.group).map((s) => s.alpha), before.map(([, alpha]) => alpha));
  handle.setTheme!('dark');
  assert.deepEqual(segments(handle.group).map((s) => [s.colour, s.alpha]), before);
  handle.dispose();
});
