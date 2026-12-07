// L4.1 v4 (ticket 35, spec revision 3 D7): the crystal's pure parts: its hull, seeded by the cluster
// id, its two sizes, its hull edges and the edge the glint travels. No WebGL.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import mock from '../../data/mock.json' with { type: 'json' };
import { clusterCartouches, galaxyLayout, type MockData } from '../../layout/index.ts';
import { CRYSTAL_POINT_COUNT, crystalPointList } from '../kit/crystal.ts';
import own from '../../look/assets/l4-cluster-cartouche.ts';
import { GEM_TOP, crystalShape, crystalSize, glintEdge } from './crystal.ts';

const data = mock as unknown as MockData;
const tiles = clusterCartouches(data, galaxyLayout(data));

test('every one of the 57 crystals is the kit\'s 13-point hull, seeded by its cluster id', () => {
  assert.equal(tiles.length, 57);
  for (const t of tiles) {
    const a = crystalShape(t.id, true);
    assert.equal(a.points.length, 13, t.id);
    assert.equal(CRYSTAL_POINT_COUNT, 13);
    assert.deepEqual(crystalShape(t.id, true).points, a.points, `${t.id}: the same id gives the same crystal`);
    const { h, w } = crystalSize(true);
    assert.deepEqual(a.points, crystalPointList(t.id, h, w), `${t.id}: the kit's points for its id`);
  }
  assert.notDeepEqual(crystalShape('7C', true).points, crystalShape('0A', true).points, 'another id, another crystal');
});

test('a lit crystal is taller and wider than an unlit one: D7\'s 0.52 x 0.095 against 0.34 x 0.065 world units', () => {
  const lit = crystalSize(true), unlit = crystalSize(false);
  assert.deepEqual([lit.h, lit.w, unlit.h, unlit.w], [0.52, 0.095, 0.34, 0.065]);
  assert.ok(lit.h > unlit.h && lit.w > unlit.w);
  // the same seed at either size is the same shape, scaled
  const a = crystalShape('2E', true).points, b = crystalShape('2E', false).points;
  a.forEach((p, i) => {
    assert.ok(Math.abs(p[1] * unlit.h - b[i]![1] * lit.h) < 1e-12);
    assert.ok(Math.abs(p[0] * unlit.w - b[i]![0] * lit.w) < 1e-12);
  });
  assert.ok(Math.abs(GEM_TOP - (own.params.size.base.value + lit.h)) < 1e-12, 'the tallest a crystal stands: its base plus the lit height');
});

test('the hull edges join the crystal\'s own points, and the glint travels up one of them', () => {
  for (const t of tiles) {
    const { points, edges } = crystalShape(t.id, t.id.endsWith('C'));
    assert.ok(edges.length >= 18 && edges.length <= 33, `${t.id}: ${edges.length} edges`);
    const near = (q: readonly number[]) => points.some((p) => Math.hypot(p[0]! - q[0]!, p[1]! - q[1]!, p[2]! - q[2]!) < 1e-6);
    assert.ok(edges.every(([a, b]) => near(a) && near(b)), `${t.id}: every edge ends on a point of the crystal`);
    const [from, to] = glintEdge(edges);
    assert.ok(to[1] > from[1], `${t.id}: the glint's edge rises`);
    const rise = (e: readonly (readonly number[])[]) => Math.abs(e[1]![1]! - e[0]![1]!);
    assert.ok(edges.every((e) => rise(e) <= rise([from, to]) + 1e-12), `${t.id}: it is the edge that rises most`);
  }
});

test('the look keeps D7\'s passes: neither writes depth (by the factory), front alpha below 1, render orders 5 and 6', () => {
  const P = own.params;
  assert.ok(P.front.alpha.value + P.front.fresnelAlpha.value < 1, 'front alpha < 1 at the rim too');
  assert.ok(P.back.alpha.value + P.back.fresnelAlpha.value < 1);
  assert.deepEqual(P.renderOrder, { back: P.renderOrder.back, front: P.renderOrder.front }, 'no points render order: recolour 3 removed the points');
  assert.deepEqual([P.renderOrder.back.value, P.renderOrder.front.value], [5, 6]);
  // recolour 3: no speck role and no node or speck numbers; crystal.node stays as the glint's colour
  assert.deepEqual(Object.values(own.colours).sort(), ['crystalEdge', 'crystalEdgeUnlitVivid', 'crystalInterior', 'crystalInteriorUnlit', 'crystalNode', 'crystalTint', 'crystalTintUnlit']);
  assert.ok(!('node' in P) && !('speck' in P), 'no vertex-node or speck params');
  // the kept periods, re-expressed: the glint (one travelling bright edge) and the focus sweep (a pad-ring pulse)
  assert.deepEqual([P.glint.period.value, P.glint.period.grounded, P.pulse.trace.value, P.pulse.trace.grounded], [9, true, 0.9, true]);
  assert.equal(P.states.dim.value, 0.3);
});
