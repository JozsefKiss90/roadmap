// L4.2 constellation-arc: one band per cluster behind its stars, outside the reserved centre, drawn
// since v2 (ticket 35, spec revision 3) as the direction frame's bracket arcs in tile.hot.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import mock from '../../data/mock.json' with { type: 'json' };
import { CENTRE_RADIUS, CENTRE_RADIUS_WORLD, constellations, galaxyLayout, RADII, type MockData } from '../../layout/index.ts';
import { look } from '../../look/index.ts';
import { bandSectors } from './bands.ts';
import { createConstellationArc } from './factory.ts';

const data = mock as unknown as MockData;
const layout = galaxyLayout(data);
const bands = bandSectors(layout.arcs, constellations(data, layout));

test('a band per cluster, inside its arc, covering its stars, clear of the centre and the cartouches', () => {
  assert.equal(bands.length, 57);
  const cons = constellations(data, layout);
  for (const b of bands) {
    const arc = layout.arcs.find((a) => a.id === b.id)!;
    assert.ok(b.a0 > arc.a0 && b.a1 < arc.a1, b.id);
    assert.ok(b.r0 > CENTRE_RADIUS && b.r1 < RADII.cellInner, b.id);
    assert.ok(b.r0 <= Math.max(cons[b.id]!.r0, CENTRE_RADIUS) && b.r1 >= Math.min(cons[b.id]!.r1, RADII.cellInner - 6), b.id);
  }
});

test('a band reaches no further in than its cluster needs, and a worked case stays out of the centre', () => {
  const [band] = bandSectors([{ id: 'X', a0: 0, a1: 0.2 }], { X: { id: 'X', a0: 0, a1: 0.2, r0: 72, r1: 300 } });
  assert.ok(band!.r0 >= 76);
  assert.ok(band!.r1 >= 300 && band!.r1 <= 310);
});

const rest ={ reduced: true, tier: 'high' as const };
/** Every segment of the brackets' line: its ends (world), and its alpha as the shader draws it. */
function segments(handle: ReturnType<typeof createConstellationArc>) {
  const core = handle.group.getObjectByName('constellation-arcs:core') as THREE.Mesh;
  const g = core.geometry, start = g.getAttribute('instanceStart'), end = g.getAttribute('instanceEnd'), style = g.getAttribute('instanceStyle');
  return Array.from({ length: style.count }, (_, i) => ({
    a: [start.getX(i), start.getY(i), start.getZ(i)], b: [end.getX(i), end.getY(i), end.getZ(i)], alpha: style.getY(i), capped: style.getW(i) === 1,
  }));
}
/** The band a segment belongs to: the one whose angles hold its midpoint. */
const bandAt = (s: { a: number[]; b: number[] }) => {
  const x = (s.a[0]! + s.b[0]!) / 2, z = (s.a[2]! + s.b[2]!) / 2;
  const a = Math.atan2(x, -z), signed = (v: number) => Math.atan2(Math.sin(v), Math.cos(v));
  return bands.findIndex((b) => { const t = signed(a - b.a0); return t >= -1e-6 && t <= b.a1 - b.a0 + 1e-6; });
};

test('v2 draws each band as the frame\'s brackets: two arcs and four end ticks, one line object in bracket.amber (the owner\'s recolour, 2026-12-07), on the plane, clear of the centre', () => {
  const handle = createConstellationArc({ theme: 'dark', bands }, look);
  const core = handle.group.getObjectByName('constellation-arcs:core') as THREE.Mesh;
  const halo = handle.group.getObjectByName('constellation-arcs:halo') as THREE.Mesh;
  assert.ok(core && halo, 'one vector line: its cores and its halo');
  const colour = (core.material as THREE.ShaderMaterial).uniforms.uColor!.value as THREE.Color;
  assert.equal(colour.getHexString(), look.colour('dark', 'bracketAmber').getHexString());
  const all = segments(handle);
  const ticks = all.filter((s) => s.capped), arcs = all.filter((s) => !s.capped);
  assert.equal(ticks.length, 4 * bands.length, 'four end ticks a band');
  assert.ok(arcs.length > 2 * bands.length);
  for (const s of all) for (const p of [s.a, s.b]) {
    assert.ok(Math.abs(p[1]! - 0.003) < 1e-9, 'just above the plane');
    assert.ok(Math.hypot(p[0]!, p[2]!) > CENTRE_RADIUS_WORLD);
  }
  assert.ok(arcs.every((s) => Math.abs(s.alpha - 0.26) < 1e-6) && ticks.every((s) => Math.abs(s.alpha - 0.42) < 1e-6), 'D4: arcs 0.26, ticks 0.42');
  assert.equal(core.layers.isEnabled(look.layers.bloom), false, 'structure never blooms');
  handle.dispose();
});

test('focus brightens the focused cluster\'s brackets, whether the cluster or one of its stars is focused', () => {
  const handle = createConstellationArc({ theme: 'dark', bands, clusterOf: { 'tool:x': bands[3]!.id } }, look);
  const brightened = () => [...new Set(segments(handle).filter((s) => s.alpha > 0.5).map(bandAt))];
  handle.update(0, rest);
  assert.deepEqual(brightened(), []);
  handle.update(0, { ...rest, focus: bands[5]!.id });
  assert.deepEqual(brightened(), [5]);
  handle.update(0, { ...rest, focus: 'tool:x' });
  assert.deepEqual(brightened(), [3]);
  handle.update(0, { ...rest, focus: 'T2' });
  assert.deepEqual(brightened(), []);
  handle.dispose();
});
