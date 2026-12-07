// L4.2 constellation-arc: one band per cluster behind its stars, outside the reserved centre, drawn
// since v2 (ticket 35, spec revision 3) as the direction frame's bracket arcs; since recolour 2 (2026-12-07)
// in bracket.violet, a fifth of them dropped.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import mock from '../../data/mock.json' with { type: 'json' };
import { CENTRE_RADIUS, CENTRE_RADIUS_WORLD, constellations, galaxyLayout, RADII, type MockData } from '../../layout/index.ts';
import { look } from '../../look/index.ts';
import own from '../../look/assets/l4-constellation-arc.ts';
import { bandSectors, bracketDrops } from './bands.ts';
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

test('v2 draws each kept band as the frame\'s brackets: two arcs and four end ticks, one line object in bracket.violet (recolour 2, 2026-12-07), on the plane, clear of the centre', () => {
  const handle = createConstellationArc({ theme: 'dark', bands }, look);
  const core = handle.group.getObjectByName('constellation-arcs:core') as THREE.Mesh;
  const halo = handle.group.getObjectByName('constellation-arcs:halo') as THREE.Mesh;
  assert.ok(core && halo, 'one vector line: its cores and its halo');
  const colour = (core.material as THREE.ShaderMaterial).uniforms.uColor!.value as THREE.Color;
  assert.equal(colour.getHexString(), look.colour('dark', 'bracketViolet').getHexString());
  assert.equal(`#${colour.getHexString().toUpperCase()}`, '#C455FF');
  const all = segments(handle).filter((s) => s.alpha > 0);
  const ticks = all.filter((s) => s.capped), arcs = all.filter((s) => !s.capped);
  assert.equal(ticks.length, 4 * 46, 'four end ticks a kept band: 46 of the 57 bands keep their brackets');
  assert.ok(arcs.length > 2 * 46);
  for (const s of all) for (const p of [s.a, s.b]) {
    assert.ok(Math.abs(p[1]! - 0.003) < 1e-9, 'just above the plane');
    assert.ok(Math.hypot(p[0]!, p[2]!) > CENTRE_RADIUS_WORLD);
  }
  assert.ok(arcs.every((s) => Math.abs(s.alpha - 0.34) < 1e-6) && ticks.every((s) => Math.abs(s.alpha - 0.5) < 1e-6), 'D4: arcs 0.34, ticks 0.5 (S0\'s 0.26 and 0.42 until recolour 2, the violet being half the amber\'s luminance)');
  assert.equal(core.layers.isEnabled(look.layers.bloom), false, 'structure never blooms');
  handle.dispose();
});

test('a fifth of the bands draw no brackets at rest, spread round the disc: the dropped ones are the drop rule\'s', () => {
  const handle = createConstellationArc({ theme: 'dark', bands }, look);
  handle.update(0, rest);
  const shown = new Set(segments(handle).filter((s) => s.alpha > 0).map(bandAt));
  const dropped = bands.map((_, k) => k).filter((k) => !shown.has(k));
  assert.deepEqual(dropped, bracketDrops(57, 0.8, own.params.drop.seed.value));
  assert.equal(dropped.length, 11);
  assert.deepEqual(handle.group.userData.droppedBands(), dropped.map((k) => bands[k]!.id));
  handle.dispose();
});

test('[designed] a dropped band\'s brackets appear when its cluster (or one of its stars) is focused, at the focused alphas, and go again after', () => {
  const k = bracketDrops(57, 0.8, own.params.drop.seed.value)[1]!;
  const handle = createConstellationArc({ theme: 'dark', bands, clusterOf: { 'tool:y': bands[k]!.id } }, look);
  const of = (band: number) => segments(handle).filter((s) => bandAt(s) === band);
  handle.update(0, rest);
  assert.ok(of(k).every((s) => s.alpha === 0), 'not drawn at rest');
  handle.update(0, { ...rest, focus: bands[k]!.id });
  assert.ok(of(k).length >= 6 && of(k).every((s) => Math.abs(s.alpha - (s.capped ? 0.85 : 0.6)) < 1e-6), 'drawn at the focused alphas');
  handle.update(0, { ...rest, focus: 'tool:y' });
  assert.ok(of(k).every((s) => s.alpha > 0.55), 'a star of it focused shows it too');
  handle.update(0, rest);
  assert.ok(of(k).every((s) => s.alpha === 0), 'gone again');
  handle.dispose();
});

test('focus brightens the focused cluster\'s brackets, whether the cluster or one of its stars is focused', () => {
  const handle = createConstellationArc({ theme: 'dark', bands, clusterOf: { 'tool:x': bands[3]!.id } }, look);
  const brightened = () => [...new Set(segments(handle).filter((s) => s.alpha > 0.55).map(bandAt))];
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

// ---- the owner's second recolour (2026-12-07): a fifth fewer brackets, the drops spread round the disc ----
test('bracketDrops drops n - round(n × keep) bands, evenly spaced by index, the same for the same seed', () => {
  assert.deepEqual(bracketDrops(0, 0.8, 1), []);
  assert.deepEqual(bracketDrops(10, 1, 1), []);
  assert.equal(bracketDrops(57, 0.8, 35).length, 11, '57 bands keep 46');
  assert.equal(bracketDrops(10, 0.8, 35).length, 2);
  assert.deepEqual(bracketDrops(57, 0.8, 35), bracketDrops(57, 0.8, 35), 'deterministic');
  assert.notDeepEqual(bracketDrops(57, 0.8, 35), bracketDrops(57, 0.8, 36), 'another seed, another phase');
  for (const seed of [1, 2, 35, 99]) {
    const d = bracketDrops(57, 0.8, seed);
    assert.ok(d.every((k, i) => Number.isInteger(k) && k >= 0 && k < 57 && (i === 0 || k > d[i - 1]!)), `${seed}: sorted distinct indices`);
    const gaps = d.map((k, i) => ((d[(i + 1) % d.length]! - k + 57) % 57));
    assert.ok(Math.max(...gaps) - Math.min(...gaps) <= 1, `${seed}: index gaps ${gaps.join(',')} differ by at most one`);
  }
});

test('on the mock data the dropped brackets are spread round the disc: no tier wedge loses more than its share, and no gap between two drops is twice the even spacing', () => {
  const drops = bracketDrops(bands.length, own.params.drop.keep.value, own.params.drop.seed.value).map((k) => bands[k]!);
  const mid = (b: { a0: number; a1: number }) => (b.a0 + b.a1) / 2;
  const angles = drops.map(mid).sort((x, y) => x - y);
  const TAU = Math.PI * 2;
  const gaps = angles.map((a, i) => (i + 1 < angles.length ? angles[i + 1]! - a : angles[0]! + TAU - a));
  assert.ok(Math.max(...gaps) < (2 * TAU) / drops.length, `largest angular gap ${Math.max(...gaps).toFixed(2)} under twice the even ${(TAU / drops.length).toFixed(2)}`);
  for (const w of layout.wedges) {
    const inWedge = bands.filter((b) => mid(b) >= w.a0 && mid(b) < w.a1).length;
    const dropped = drops.filter((b) => mid(b) >= w.a0 && mid(b) < w.a1).length;
    assert.ok(dropped <= Math.ceil(inWedge * 0.2) + 1, `${w.id}: ${dropped} of ${inWedge} dropped`);
  }
});
