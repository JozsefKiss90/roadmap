/**
 * The kit's pure parts (spec revision 3, D3 and Testing): the crystal hull's points, the pixel
 * circle's outline, the particle size classes, and the voxel face shades. No WebGL.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { CRYSTAL_POINT_COUNT, crystalHull, crystalPointList, crystalPoints, crystalSpecks } from './crystal.ts';
import { pixelCircleEdges } from './pixel.ts';
import { ringParticles, SIZE_CLASS_THRESHOLDS, sizeClassOf } from './particles.ts';
import { cubeEdgePoints, FACE_SHADES, faceShades, shadedCube, voxelMatrix, voxels } from './voxel.ts';
import { Ink } from './ink.ts';
import { settleWatch } from './settle.ts';

// ---------- crystal ----------
test('the crystal hull has 13 points (a foot, six lower, five upper, a tip) and is seeded-deterministic', () => {
  assert.equal(CRYSTAL_POINT_COUNT, 13);
  const a = crystalPointList('cluster:2E', 0.52, 0.095);
  assert.equal(a.length, 13);
  assert.deepEqual(crystalPointList('cluster:2E', 0.52, 0.095), a, 'the same seed, the same crystal');
  assert.notDeepEqual(crystalPointList('cluster:3A', 0.52, 0.095), a, 'another seed, another crystal');
  assert.deepEqual(crystalPoints('cluster:2E', 0.52, 0.095).map((v) => [v.x, v.y, v.z]), a);
  assert.equal(a[0]![1], 0, 'the foot is on the floor');
  assert.equal(a[12]![1], 0.52, 'the tip is at the height');
  assert.ok(a.every(([, y]) => y >= 0 && y <= 0.52));
});

test('the hull of the 13 points is a closed convex solid', () => {
  const g = crystalHull(crystalPoints('cluster:2E', 0.52, 0.095));
  const p = g.getAttribute('position');
  assert.ok(p.count >= 3 * 12 && p.count % 3 === 0, `${p.count} vertices`);
  g.dispose();
});

test('a lit crystal\'s specks are seeded and lie inside its height', () => {
  const s = crystalSpecks('cluster:2E', 0.52, 0.095);
  assert.equal(s.length, 9);
  assert.deepEqual(crystalSpecks('cluster:2E', 0.52, 0.095), s);
  assert.ok(s.every(([x, y, z]) => y > 0 && y < 0.52 && Math.hypot(x, z) <= 0.095 * 0.55));
});

// ---------- pixel circle ----------
const key = (p: readonly number[]) => p.map((v) => v.toFixed(9)).join(',');

test('the pixel circle\'s outline is closed: every corner joins exactly two edges', () => {
  for (const [radius, cell] of [[0.66, 0.06], [1, 0.1], [0.3, 0.07]] as const) {
    const edges = pixelCircleEdges(radius, cell, 0.003);
    assert.ok(edges.length > 8, `${edges.length} edges`);
    const degree = new Map<string, number>();
    for (const [a, b] of edges) for (const p of [a, b]) degree.set(key(p), (degree.get(key(p)) ?? 0) + 1);
    const odd = [...degree.entries()].filter(([, n]) => n % 2 !== 0);
    assert.deepEqual(odd, [], `radius ${radius}, cell ${cell}`);
    assert.ok(edges.every(([a, b]) => Math.abs(Math.hypot(a[0] - b[0], a[2] - b[2]) - cell) < 1e-12 && a[1] === 0.003 && b[1] === 0.003), 'unit grid edges at the height');
  }
});

test('the pixel circle is symmetric about both axes and under a quarter turn', () => {
  const edges = pixelCircleEdges(0.66, 0.06);
  const set = new Set(edges.map(([a, b]) => [key(a), key(b)].sort().join('|')));
  const mapped = (f: (p: readonly number[]) => number[]) => edges.every(([a, b]) => set.has([key(f(a)), key(f(b))].sort().join('|')));
  const clean = (v: number) => (Object.is(v, -0) ? 0 : v);
  assert.ok(mapped(([x, y, z]) => [clean(-x!), y!, z!]), 'mirror in x');
  assert.ok(mapped(([x, y, z]) => [x!, y!, clean(-z!)]), 'mirror in z');
  assert.ok(mapped(([x, y, z]) => [clean(-z!), y!, x!]), 'quarter turn');
});

// ---------- particles ----------
test('the particle size classes keep their proportions: about 80 % small, 17 % mid, 3 % big', () => {
  assert.equal(sizeClassOf(0.99), 'big');
  assert.equal(sizeClassOf(SIZE_CLASS_THRESHOLDS.big), 'mid');
  assert.equal(sizeClassOf(0.85), 'mid');
  assert.equal(sizeClassOf(SIZE_CLASS_THRESHOLDS.mid), 'small');
  const count = 20000;
  const sets = ringParticles({ seed: 'orbit-halo', count, inner: 496, outer: 546, y: 0.03, jitterY: 0.02 });
  const share = (n: number[]) => n.length / 3 / count;
  assert.equal(sets.small.length / 3 + sets.mid.length / 3 + sets.big.length / 3, count);
  assert.ok(Math.abs(share(sets.small) - 0.8) < 0.015, `small ${share(sets.small)}`);
  assert.ok(Math.abs(share(sets.mid) - 0.17) < 0.012, `mid ${share(sets.mid)}`);
  assert.ok(Math.abs(share(sets.big) - 0.03) < 0.006, `big ${share(sets.big)}`);
  assert.ok(sets.small.length > sets.mid.length && sets.mid.length > sets.big.length);
});

test('particles are seeded and stay inside their ring and height', () => {
  const options = { seed: 'orbit-halo', count: 1400, inner: 496, outer: 546, y: 0.03, jitterY: 0.02 };
  const a = ringParticles(options);
  assert.deepEqual(ringParticles(options), a);
  for (const set of [a.small, a.mid, a.big]) for (let i = 0; i < set.length; i += 3) {
    const r = Math.hypot(set[i]!, set[i + 2]!) * 100;
    assert.ok(r >= 496 - 1e-9 && r <= 546 + 1e-9, `radius ${r}`);
    assert.ok(Math.abs(set[i + 1]! - 0.03) <= 0.01 + 1e-12);
  }
});

// ---------- voxels ----------
test('voxel face shades are the S0 light: top 1, ±x 0.72, ±z 0.5, bottom 0.3', () => {
  assert.deepEqual({ ...FACE_SHADES }, { top: 1, x: 0.72, z: 0.5, bottom: 0.3 });
  assert.deepEqual([...faceShades()], [0.72, 0.72, 1, 0.3, 0.5, 0.5]);
  const g = shadedCube();
  const c = g.getAttribute('color');
  assert.equal(c.count, 24);
  for (let face = 0; face < 6; face += 1) for (let v = 0; v < 4; v += 1) assert.equal(Number(c.getX(face * 4 + v).toFixed(6)), faceShades()[face]);
  g.dispose();
});

test('a voxel instance carries yaw, a y-scale for flat tiles, a colour and an id to pick it by', () => {
  const m = voxelMatrix({ at: [1, 2, 3], size: 0.1, colour: 'red', yaw: Math.PI / 2, yScale: 0.3 });
  const e = m.elements;
  assert.ok(Math.abs(Math.hypot(e[4]!, e[5]!, e[6]!) - 0.03) < 1e-12, 'height 0.3 of the edge');
  assert.ok(Math.abs(Math.hypot(e[0]!, e[1]!, e[2]!) - 0.1) < 1e-12);
  assert.ok(Math.abs(e[0]!) < 1e-12 && Math.abs(e[2]! + 0.1) < 1e-12, 'turned a quarter about y');
  assert.deepEqual([e[12], e[13], e[14]], [1, 2, 3]);
  const set = voxels('t', [{ at: [0, 0, 0], size: 1, colour: 'white', id: 'tool:a' }, { at: [1, 0, 0], size: 1, colour: 'black' }, { at: [2, 0, 0], size: 1, colour: 'white', id: 'tool:b' }]);
  assert.equal(set.mesh.count, 3);
  assert.equal(set.idAt(0), 'tool:a');
  assert.equal(set.idAt(1), undefined);
  assert.equal(set.instanceOf('tool:b'), 2);
  assert.deepEqual(set.mesh.userData.ids, ['tool:a', '', 'tool:b']);
  assert.ok(set.mesh.instanceColor, 'per-instance colour');
  set.dispose();
});

test('a voxel outline is its 12 edges, at the flat tile\'s height', () => {
  const v = { at: [0, 0, 0], size: 0.2, colour: 'white', yScale: 0.5 };
  const edges = cubeEdgePoints(v);
  assert.equal(edges.length, 12);
  assert.ok(edges.flat().every((p) => Math.abs(Math.abs(p[1]!) - 0.05) < 1e-12));
  const ink = new Ink('white');
  for (const [a, b] of edges) ink.seg(a, b, 1, 1);
  assert.equal(ink.count, 12);
});

// ---------- plumbing ----------
test('the kit names no colour: every colour is passed in', () => {
  const dir = new URL('./', import.meta.url);
  const literal = /#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b(?![\w-])|\b0x[0-9a-fA-F]{6}\b|PALETTE|look\.colour/;
  for (const name of readdirSync(dir).filter((n) => n.endsWith('.ts') && !n.endsWith('.test.ts'))) {
    const offenders = readFileSync(new URL(name, dir), 'utf8').split('\n').filter((line) => literal.test(line.replace(/\/\/.*$/, '')));
    assert.deepEqual(offenders, [], name);
  }
});

// ---------- settle watch ----------
test('the settle watch is busy exactly while a light tracked this frame is short of its target', () => {
  const w = settleWatch();
  assert.equal(w.busy(), false, 'idle before any frame');
  w.begin();
  assert.equal(w.track(0.4, 1), 0.4, 'track returns the value it is given');
  assert.equal(w.track(0, 0), 0);
  assert.equal(w.busy(), true, 'one light still easing');
  w.begin();
  w.track(1, 1);
  w.track(0, 0);
  assert.equal(w.busy(), false, 'every light at its target');
});
