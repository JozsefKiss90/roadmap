// L4.1 (ticket 35, spec revision 3 D7): the crystal's pure parts: its hull (since v6, the owner's
// request of 2026-12-07, the kit's master crystal for every cluster), its two sizes, its hull edges
// and the edge the glint travels. No WebGL.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import mock from '../../data/mock.json' with { type: 'json' };
import { clusterCartouches, galaxyLayout, type MockData } from '../../layout/index.ts';
import { MASTER_CRYSTAL_POINT_COUNT, crystalHull, masterCrystalPointList } from '../kit/crystal.ts';
import own from '../../look/assets/l4-cluster-cartouche.ts';
import { GEM_TOP, crystalShape, crystalSize, glintEdge } from './crystal.ts';

const data = mock as unknown as MockData;
const tiles = clusterCartouches(data, galaxyLayout(data));

test('every one of the 57 crystals is the kit\'s master crystal: one shape, the same edges, whatever the cluster', () => {
  assert.equal(tiles.length, 57);
  const { h, w } = crystalSize(true);
  const master = crystalShape(tiles[0]!.id, true);
  assert.deepEqual(master.points, masterCrystalPointList(h, w), 'the master\'s points at the lit size');
  assert.equal(master.points.length, MASTER_CRYSTAL_POINT_COUNT);
  for (const t of tiles) {
    for (const lit of [true, false]) {
      const a = crystalShape(t.id, lit), b = crystalShape(tiles[0]!.id, lit);
      assert.deepEqual(a.points, b.points, `${t.id}: the master's points`);
      assert.deepEqual(a.edges, b.edges, `${t.id}: the master's edges`);
    }
  }
});

test('every point of the master is a vertex of its hull: no point is lost inside the solid', () => {
  const pts = masterCrystalPointList(1, 1);
  const hull = crystalHull(pts.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
  const at = hull.getAttribute('position');
  const used = new Set<number>();
  for (let k = 0; k < at.count; k += 1) {
    const i = pts.findIndex((p) => Math.hypot(p[0] - at.getX(k), p[1] - at.getY(k), p[2] - at.getZ(k)) < 1e-6);
    assert.ok(i >= 0, 'every hull vertex is a master point');
    used.add(i);
  }
  assert.equal(used.size, pts.length, `${used.size} of ${pts.length} points on the hull`);
  hull.dispose();
});

test('a lit crystal is taller and wider than an unlit one: D7\'s 0.52 x 0.095 against 0.34 x 0.065 world units', () => {
  const lit = crystalSize(true), unlit = crystalSize(false);
  assert.deepEqual([lit.h, lit.w, unlit.h, unlit.w], [0.52, 0.095, 0.34, 0.065]);
  assert.ok(lit.h > unlit.h && lit.w > unlit.w);
  // the master at either size is the same shape, scaled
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
    // a convex solid of n corners has at most 3n - 6 edges (all facets triangles) and at least 3n / 2
    // (every corner meets three or more): the master's facets are mostly triangles of uneven sizes
    const n = MASTER_CRYSTAL_POINT_COUNT;
    assert.ok(edges.length <= 3 * n - 6 && edges.length >= (3 * n) / 2, `${t.id}: ${edges.length} edges for ${n} corners`);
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
  // recolour 3: no speck role and no node or speck numbers; crystal.node stays as the glint's colour (and v6's highlight)
  assert.deepEqual(Object.values(own.colours).sort(), ['crystalEdge', 'crystalEdgeUnlitVivid', 'crystalInterior', 'crystalInteriorUnlit', 'crystalNode', 'crystalTint', 'crystalTintUnlit']);
  assert.ok(!('node' in P) && !('speck' in P), 'no vertex-node or speck params');
  // the kept periods, re-expressed: the glint (one travelling bright edge) and the focus sweep (a pad-ring pulse)
  assert.deepEqual([P.glint.period.value, P.glint.period.grounded, P.pulse.trace.value, P.pulse.trace.grounded], [9, true, 0.9, true]);
  assert.equal(P.states.dim.value, 0.3);
});

test('v6 polishes the glass: an unlit crystal shines less than a lit one, and the lit edges glow a little more than v5\'s', () => {
  const P = own.params;
  assert.ok(P.shine.unlit.value < 1, 'the unlit shine is a share of the lit');
  assert.ok(P.shine.strength.value > 0 && P.shine.facetContrast.value > 0, 'a highlight and a hard step between facets');
  assert.ok(P.bloomShare.value > 0.35 && P.bloomShare.value < 1, 'a slight glow: more of the edges\' light in the bloom than v5\'s 0.35, never all of it');
  assert.ok(P.edge.lit.haloAlpha.value > 0.06, 'the lit edges\' halo raised from v5\'s 0.06');
});

test('v6 knows each edge\'s two facets: their normals point out of the crystal, so a view splits the edges into near and far', () => {
  for (const lit of [true, false]) {
    const { points, edges, normals } = crystalShape('7C', lit);
    assert.equal(normals.length, edges.length);
    const centre = [0, 1, 2].map((k) => points.reduce((sum, p) => sum + p[k]!, 0) / points.length);
    edges.forEach(([a, b], j) => {
      const mid = [0, 1, 2].map((k) => (a[k]! + b[k]!) / 2 - centre[k]!);
      for (const n of normals[j]!) {
        assert.ok(Math.abs(Math.hypot(...n) - 1) < 1e-6, `edge ${j}: a unit normal`);
        assert.ok(n[0] * mid[0]! + n[1] * mid[1]! + n[2] * mid[2]! > 0, `edge ${j}: the normal points outward`);
      }
      assert.ok(normals[j]![0].some((v, k) => Math.abs(v - normals[j]![1][k]!) > 1e-6), `edge ${j}: two different facets meet at it`);
    });
    // seen from the side, some edges are on the far side (both facets turned away), some near
    const eye = [10, 0.2, 0];
    const facing = (n: readonly number[]) => n[0]! * eye[0]! + n[1]! * eye[1]! + n[2]! * eye[2]! > 0;
    const far = normals.filter(([m, n]) => !facing(m) && !facing(n)).length;
    assert.ok(far > 0 && far < edges.length, `${far} of ${edges.length} edges on the far side`);
  }
});
