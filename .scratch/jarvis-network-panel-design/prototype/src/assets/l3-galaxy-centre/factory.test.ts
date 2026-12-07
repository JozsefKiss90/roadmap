/**
 * L3.4 galaxy-centre v3 (the owner's request of 2026-12-07, brief rez-luminous-sphere-r3f-spec.md)
 * through its handle and its pure maths: the luminous particle sphere, and the mount point kept beside
 * it. Expected values are the look file's.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { CENTRE_RADIUS_WORLD } from '../../layout/index.ts';
import { look } from '../../look/index.ts';
import own from '../../look/assets/l3-galaxy-centre.ts';
import { PALETTE } from '../../look/palette.ts';
import { createGalaxyCentre, MOUNT_NAME } from './factory.ts';
import { orbitalBlocks, orbitArcs, reticleSegments, sphereParticles } from './sphere.ts';

const P = own.params;
const R = P.radius.value;
const build = (extra = {}) => createGalaxyCentre({ theme: 'dark', ...extra }, look);
const byName = (group: THREE.Object3D, name: string) => group.getObjectByName(name)!;
const hex = (c: THREE.Color) => `#${c.getHexString().toUpperCase()}`;
const options = () => ({
  seed: own.fixed.seed, radius: R,
  shell: { count: P.shell.count.value, jitter: P.shell.jitter.value, scaleMin: P.shell.scaleMin.value, scaleMax: P.shell.scaleMax.value },
  halo: { count: P.halo.count.value, inner: P.halo.inner.value, outer: P.halo.outer.value },
  inner: { count: P.inner.count.value, radius: P.inner.radius.value },
});

test('L3.4 sphere maths: the shell sits about the radius within ±2.5 σ of jitter, the halo between its two shares, the specks inside, seeded', () => {
  const a = sphereParticles(options()), b = sphereParticles(options());
  assert.deepEqual(a.positions, b.positions, 'the same seed gives the same sphere');
  assert.equal(a.shell + a.haloCount + a.innerCount, a.positions.length / 3);
  let mean = 0;
  for (let i = 0; i < a.positions.length / 3; i += 1) {
    const r = Math.hypot(a.positions[i * 3]!, a.positions[i * 3 + 1]!, a.positions[i * 3 + 2]!);
    if (a.kind[i] === 0) {
      assert.ok(i < a.shell && Math.abs(r / R - 1) <= 2.5 * P.shell.jitter.value + 1e-6, `shell particle ${i} at ${r}`);
      mean += r / a.shell;
    } else if (a.kind[i] === 2) {
      assert.ok(r <= R * P.inner.radius.value + 1e-6, `inner speck ${i} at ${r}`);
    } else {
      assert.ok(r >= R * P.halo.inner.value - 1e-6 && r <= R * P.halo.outer.value + 1e-6, `halo particle ${i} at ${r}`);
    }
    assert.ok(a.scale[i]! >= P.shell.scaleMin.value - 1e-6 && a.scale[i]! <= P.shell.scaleMax.value + 1e-6);
    assert.ok(a.seed[i]! >= 0 && a.seed[i]! < 1);
  }
  assert.ok(Math.abs(mean / R - 1) < 0.01, `the shell's mean radius ${mean}`);
  // uniform directions: each octant holds about an eighth of the shell
  const octants = new Array(8).fill(0);
  for (let i = 0; i < a.shell; i += 1) octants[(a.positions[i * 3]! > 0 ? 1 : 0) + (a.positions[i * 3 + 1]! > 0 ? 2 : 0) + (a.positions[i * 3 + 2]! > 0 ? 4 : 0)] += 1;
  for (const n of octants) assert.ok(Math.abs(n / a.shell - 1 / 8) < 0.02, `octant share ${n / a.shell}`);
});

test('L3.4 sphere maths: the blocks share three broken orbits, inside their band, and leave the gaps empty', () => {
  const blocks = orbitalBlocks({
    seed: 'x', count: P.blocks.count.value, orbits: 3, inner: P.blocks.inner.value, outer: P.blocks.outer.value, sphereRadius: R,
    size: [P.blocks.length.value, P.blocks.height.value, P.blocks.depth.value], spread: P.blocks.spread.value, gap: P.blocks.gap.value,
  });
  assert.equal(blocks.length, P.blocks.count.value);
  assert.deepEqual([0, 1, 2].map((o) => blocks.filter((b) => b.orbit === o).length), [18, 18, 18]);
  for (const b of blocks) assert.ok(b.radius >= R * P.blocks.inner.value - 1e-9 && b.radius <= R * P.blocks.outer.value + 1e-9);
  const arcs = orbitArcs(0.4, 4, 0.3);
  assert.equal(arcs.length, 4);
  const covered = arcs.reduce((s, [a0, a1]) => s + (a1 - a0), 0);
  assert.ok(Math.abs(covered / (Math.PI * 2) - 0.6) < 1e-9, 'the arcs cover 1 − gap of the turn');
});

test('L3.4 sphere maths: the reticle is a closed chamfered octagon and a centre ×', () => {
  const segs = reticleSegments(1, 0.17, 0.1);
  assert.equal(segs.length, 10);
  for (let i = 0; i < 8; i += 1) {
    const s = segs[i]!, next = segs[(i + 1) % 8]!;
    assert.deepEqual([s[2], s[3]], [next[0], next[1]], `edge ${i} meets edge ${(i + 1) % 8}`);
    for (const v of s) assert.ok(Math.abs(v) <= 0.5 + 1e-12);
  }
  const bevels = segs.slice(0, 8).filter((s) => Math.abs(s[2] - s[0]) > 1e-9 && Math.abs(s[3] - s[1]) > 1e-9);
  assert.equal(bevels.length, 4, 'four bevelled corners');
  assert.deepEqual(segs[8], [-0.05, -0.05, 0.05, 0.05]);
});

test('L3.4: four draws: one points object (shell, halo, inner specks), one instanced mesh of blocks and one reticle ink (core and halo), in the brief\'s colours, additive, writing no depth', () => {
  const handle = build();
  const points = byName(handle.group, 'galaxy-centre:particles') as THREE.Points;
  const blocks = byName(handle.group, 'galaxy-centre:blocks') as THREE.InstancedMesh;
  assert.ok(points.isPoints && blocks.isInstancedMesh);
  assert.equal(points.geometry.getAttribute('position').count, P.shell.count.value + P.halo.count.value + P.inner.count.value);
  const drawables: THREE.Object3D[] = [];
  handle.group.traverse((o) => { if ((o as THREE.Mesh).isMesh || (o as THREE.Points).isPoints) drawables.push(o); });
  assert.equal(drawables.length, 4, drawables.map((o) => o.name).join(', '));
  assert.equal(blocks.count, P.blocks.count.value);
  for (const o of [points, blocks]) {
    const m = o.material as THREE.Material;
    assert.ok(m.transparent && m.depthWrite === false && m.blending === THREE.AdditiveBlending, o.name);
  }
  const u = (points.material as THREE.ShaderMaterial).uniforms;
  assert.equal(hex(u.uTeal!.value), PALETTE.dark.sphereTeal);
  assert.equal(hex(u.uAqua!.value), PALETTE.dark.sphereAqua);
  assert.equal(hex(u.uHot!.value), PALETTE.dark.sphereHot);
  assert.deepEqual([PALETTE.dark.sphereTeal, PALETTE.dark.sphereAqua], ['#1CE8B5', '#00F0FF'], 'the brief\'s two colours');
  assert.equal(hex((blocks.material as THREE.MeshBasicMaterial).color), PALETTE.dark.sphereTeal);
  const reticle = byName(handle.group, 'galaxy-centre:reticle');
  const lines: THREE.Object3D[] = [];
  reticle.traverse((o) => { if ((o as THREE.Mesh).isMesh) lines.push(o); });
  assert.equal(lines.length, 2, 'the ink\'s core and halo');
  handle.dispose();
});

test('L3.4: the particles bloom; the blocks and the reticle stay crisp', () => {
  const handle = build();
  const blooms = (name: string) => byName(handle.group, name).layers.isEnabled(look.layers.bloom);
  assert.ok(blooms('galaxy-centre:particles'));
  assert.ok(!blooms('galaxy-centre:blocks'));
  byName(handle.group, 'galaxy-centre:reticle').traverse((o) => assert.equal(o.layers.isEnabled(look.layers.bloom), false, o.name));
  handle.dispose();
});

test('L3.4: everything stays inside the reserved centre, the sphere floats over the plane; the mount point stays, empty, at the origin; nothing picks', () => {
  const handle = build();
  const mount = byName(handle.group, MOUNT_NAME);
  assert.equal(mount.children.length, 0);
  assert.equal(mount.userData.reservedRadius, CENTRE_RADIUS_WORLD);
  assert.deepEqual(mount.getWorldPosition(new THREE.Vector3()).toArray(), [0, 0, 0]);
  assert.ok(!handle.pick || handle.pick.length === 0);
  const sphere = byName(handle.group, 'galaxy-centre:sphere');
  assert.ok(Math.abs(sphere.position.y - R * P.lift.value) < 1e-12 && sphere.position.y > 0);
  // the farthest anything reaches: the halo's drift, the blocks' band and a plate's half length
  const reach = Math.max(R * (P.halo.outer.value + P.halo.drift.value * 1.5), R * P.blocks.outer.value + P.blocks.length.value);
  assert.ok(reach < CENTRE_RADIUS_WORLD, `reach ${reach} inside ${CENTRE_RADIUS_WORLD}`);
  handle.dispose();
});

test('L3.4: under reduced motion nothing moves; with motion the shell spins, the halo and the orbits turn', () => {
  const handle = build();
  const spin = byName(handle.group, 'galaxy-centre:spin');
  const blocks = byName(handle.group, 'galaxy-centre:blocks') as THREE.InstancedMesh;
  const u = ((byName(handle.group, 'galaxy-centre:particles') as THREE.Points).material as THREE.ShaderMaterial).uniforms;
  const m0 = new THREE.Matrix4(), m1 = new THREE.Matrix4();
  blocks.getMatrixAt(0, m0);
  for (let i = 0; i < 30; i += 1) handle.update(1 / 30, { reduced: true, tier: 'high' });
  blocks.getMatrixAt(0, m1);
  assert.deepEqual([spin.rotation.y, u.uTime!.value, u.uHaloTurn!.value], [0, 0, 0]);
  assert.ok(m0.equals(m1));
  for (let i = 0; i < 30; i += 1) handle.update(1 / 30, { reduced: false, tier: 'high' });
  blocks.getMatrixAt(0, m1);
  assert.ok(Math.abs(spin.rotation.y - P.motion.spin.value) < 1e-9, `one second of spin: ${spin.rotation.y}`);
  assert.ok(u.uTime!.value > 0 && u.uHaloTurn!.value !== 0 && !m0.equals(m1));
  handle.dispose();
});

test('L3.4: the low tier hides the halo particles and the reticle\'s halo (three draws, as v2); the pulse and the switches are the brief\'s props', () => {
  const handle = build();
  const halo = byName(handle.group, 'galaxy-centre:reticle:0:halo') ?? byName(handle.group, 'galaxy-centre:reticle').children.find((o) => o.userData.pass === 'halo')!;
  const u = ((byName(handle.group, 'galaxy-centre:particles') as THREE.Points).material as THREE.ShaderMaterial).uniforms;
  handle.update(1 / 60, { reduced: true, tier: 'low' });
  assert.deepEqual([halo.visible, u.uHaloOn!.value], [false, 0]);
  handle.update(1 / 60, { reduced: true, tier: 'high' });
  assert.deepEqual([halo.visible, u.uHaloOn!.value], [true, 1]);
  handle.dispose();
  const bare = build({ showReticle: false, showBlocks: false, pulse: 1 });
  assert.equal(byName(bare.group, 'galaxy-centre:reticle').visible, false);
  assert.equal(byName(bare.group, 'galaxy-centre:blocks').visible, false);
  const pu = ((byName(bare.group, 'galaxy-centre:particles') as THREE.Points).material as THREE.ShaderMaterial).uniforms;
  assert.equal(pu.uPulse!.value, 1);
  bare.dispose();
});

test('L3.4: the look report names the sphere, and no radial streams', () => {
  const handle = build();
  const report = (handle.group.userData.probe as () => { look: { facts: Record<string, unknown> } } | undefined)?.();
  const facts = report?.look.facts ?? {};
  assert.equal(facts.shape, 'particle sphere');
  assert.equal(facts.streams, false);
  assert.equal(facts.shell, P.shell.count.value);
  assert.equal(facts.blocks, P.blocks.count.value);
  handle.dispose();
});
