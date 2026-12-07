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
import { orbitalBlocks, orbitArcs, sphereParticles } from './sphere.ts';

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

test('L3.4: two draws: one points object (shell, halo, inner specks) and one instanced mesh of blocks, in the brief\'s colours, additive, writing no depth; no reticle (removed by the owner, 2026-12-07)', () => {
  const handle = build();
  const points = byName(handle.group, 'galaxy-centre:particles') as THREE.Points;
  const blocks = byName(handle.group, 'galaxy-centre:blocks') as THREE.InstancedMesh;
  assert.ok(points.isPoints && blocks.isInstancedMesh);
  assert.equal(points.geometry.getAttribute('position').count, P.shell.count.value + P.halo.count.value + P.inner.count.value);
  const drawables: THREE.Object3D[] = [];
  handle.group.traverse((o) => { if ((o as THREE.Mesh).isMesh || (o as THREE.Points).isPoints) drawables.push(o); });
  assert.equal(drawables.length, 2, drawables.map((o) => o.name).join(', '));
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
  assert.equal(handle.group.getObjectByName('galaxy-centre:reticle'), undefined);
  handle.dispose();
});

test('L3.4: the particles bloom; the blocks stay crisp', () => {
  const handle = build();
  const blooms = (name: string) => byName(handle.group, name).layers.isEnabled(look.layers.bloom);
  assert.ok(blooms('galaxy-centre:particles'));
  assert.ok(!blooms('galaxy-centre:blocks'));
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

test('L3.4: the low tier hides the halo particles; the pulse and the blocks switch are the brief\'s props', () => {
  const handle = build();
  const u = ((byName(handle.group, 'galaxy-centre:particles') as THREE.Points).material as THREE.ShaderMaterial).uniforms;
  handle.update(1 / 60, { reduced: true, tier: 'low' });
  assert.equal(u.uHaloOn!.value, 0);
  handle.update(1 / 60, { reduced: true, tier: 'high' });
  assert.equal(u.uHaloOn!.value, 1);
  handle.dispose();
  const bare = build({ showBlocks: false, pulse: 1 });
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
