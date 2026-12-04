/** L1.4 rim: which arc a hover tints, where the arch lies, and (v2, the owner, ticket 19) that it is a carved obsidian arch. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import mock from '../../data/mock.json' with { type: 'json' };
import { galaxyLayout, RADII, S, type MockData } from '../../layout/index.ts';
import { look } from '../../look/index.ts';
import { ARCH_HEIGHT, RIM_BAND, archProfile, hoveredArc } from './arc.ts';
import { revolve } from './factory.ts';
import { meta } from './meta.ts';

const { wedges } = galaxyLayout(mock as unknown as MockData);

test('hovering a tier tints exactly that tier wedge\'s arc', () => {
  const t3 = wedges.find((w) => w.id === 'T3')!;
  assert.deepEqual(hoveredArc(wedges, 'T3'), { id: 'T3', a0: t3.a0, a1: t3.a1 });
});

test('no arc is tinted with no hover, a node hover or the notes wedge', () => {
  assert.equal(hoveredArc(wedges, null), null);
  assert.equal(hoveredArc(wedges, undefined), null);
  assert.equal(hoveredArc(wedges, 'notes'), null);
  assert.equal(hoveredArc(wedges, 'some-tool-id'), null);
});

test('the arch lies beyond the cluster gems, the plates and the sigil bezel, between the two orbits', () => {
  assert.ok(RIM_BAND.inner > RADII.cellOuter && RIM_BAND.inner >= RADII.plateOuter);
  assert.ok(RIM_BAND.inner > RADII.sigilRing + 22, 'clear of the bezel');
  assert.ok(RIM_BAND.inner > RADII.halos[0] && RIM_BAND.outer < RADII.halos[1], 'between the orbits');
  for (const run of archProfile()) for (const [r] of run.pts) assert.ok(r >= RIM_BAND.inner && r <= RIM_BAND.outer, `r ${r}`);
});

test('the profile is carved, not a plain torus: stepped plinths, ledges, a bead and a crest channel', () => {
  const runs = archProfile();
  const parts = runs.map((r) => r.part);
  assert.ok(runs.length >= 10, `${runs.length} runs, each a hard carved edge where it meets the next`);
  assert.equal(parts.filter((p) => p === 2).length, 1, 'one crest channel');
  assert.equal(parts.filter((p) => p === 3).length, 1, 'one ledge, facing the disc, for the edge line');
  assert.ok(parts.filter((p) => p === 0).length >= 4, 'stepped plinths on both sides');
  const ys = runs.flatMap((r) => r.pts.map((p) => p[1]));
  assert.equal(Math.min(...ys), 0, 'it stands on the plane');
  assert.ok(Math.abs(Math.max(...ys) - ARCH_HEIGHT) < 1e-9 || Math.max(...ys) < ARCH_HEIGHT, 'the crest is the top');
  // the channel dips below the crest on either side of it
  const channel = runs.find((r) => r.part === 2)!.pts;
  assert.ok(channel[1]![1] < channel[0]![1] && channel[2]![1] < channel.at(-1)![1]);
  // the runs join end to end, inner foot to outer foot
  for (let i = 1; i < runs.length; i++) {
    const [p, q] = [runs[i]!.pts[0]!, runs[i - 1]!.pts.at(-1)!];
    assert.ok(Math.abs(p[0] - q[0]) < 1e-9 && Math.abs(p[1] - q[1]) < 1e-9, `run ${i}: ${p} after ${q}`);
  }
});

test('the arch\'s low enough to hide neither orbit from the panel camera', () => {
  // the panel camera looks down at least ~29° at the far rim and ~52° at the near rim
  const runs = archProfile();
  for (const run of runs) for (const [r, y] of run.pts) {
    assert.ok(r - (y / Math.tan((52 * Math.PI) / 180)) / S > RADII.halos[0], `near side, r ${r}`);
    assert.ok(r + (y / Math.tan((29 * Math.PI) / 180)) / S < RADII.halos[1], `far side, r ${r}`);
  }
});

test('the revolved surface faces out: every triangle winds with its normals', () => {
  const g = revolve(archProfile(), 32);
  const pos = g.attributes.position as THREE.BufferAttribute, nor = g.attributes.normal as THREE.BufferAttribute, idx = g.index!;
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3();
  let checked = 0;
  for (let t = 0; t < idx.count; t += 3) {
    a.fromBufferAttribute(pos, idx.getX(t)); b.fromBufferAttribute(pos, idx.getX(t + 1)); c.fromBufferAttribute(pos, idx.getX(t + 2));
    const face = b.clone().sub(a).cross(c.clone().sub(a));
    if (face.lengthSq() < 1e-14) continue;
    n.fromBufferAttribute(nor, idx.getX(t)).add(c.set(0, 0, 0).fromBufferAttribute(nor, idx.getX(t + 1)));
    assert.ok(face.dot(n) > 0, `triangle ${t / 3}`);
    checked += 1;
  }
  assert.ok(checked > 100);
  g.dispose();
});

test('v2: an opaque obsidian body off the bloom layer, and only the thin edge line on it', () => {
  const handle = meta.factory(meta.props, look);
  const meshes: THREE.Mesh[] = [];
  handle.group.traverse((o) => { if ((o as THREE.Mesh).isMesh) meshes.push(o as THREE.Mesh); });
  assert.equal(meshes.length, 2);
  const body = meshes.find((m) => m.name === 'rim-arch:body')!, line = meshes.find((m) => m.name === 'rim-arch:edge-line')!;
  const bm = body.material as THREE.ShaderMaterial;
  assert.equal(bm.transparent, false);
  assert.equal(bm.depthWrite, true);
  assert.equal(body.layers.isEnabled(look.layers.bloom), false, 'the body never blooms');
  assert.equal(line.layers.isEnabled(look.layers.bloom), true);
  // the line is thin: its ledges, no more
  const box = new THREE.Box3().setFromBufferAttribute(line.geometry.attributes.position as THREE.BufferAttribute);
  assert.ok(box.max.y - box.min.y < 0.002);
  const probe = (handle.group.userData.probe as () => { arch: { body: { opaque: boolean; bloom: boolean }; line: { bloom: boolean }; carved: number } })().arch;
  assert.deepEqual([probe.body.opaque, probe.body.bloom, probe.line.bloom, probe.carved], [true, false, true, 1]);
  // the body's colours are the Obelisk tokens' (DESIGN.md: stage #0D0D0E, plate-top #1A1B20, plate-side #101116)
  for (const theme of ['dark', 'light'] as const) {
    handle.setTheme?.(theme);
    const u = bm.uniforms;
    for (const k of ['uBody', 'uTop', 'uSide'] as const) {
      const hsl = { h: 0, s: 0, l: 0 };
      (u[k]!.value as THREE.Color).getHSL(hsl);
      assert.ok(hsl.l < 0.06, `${theme} ${k} near black (${hsl.l.toFixed(3)})`);
    }
  }
  handle.dispose();
});
