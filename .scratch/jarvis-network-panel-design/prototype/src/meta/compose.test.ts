/**
 * The meta prototype's two decisions, in plain Node: which registry assets it draws for real and
 * which by a grey stand-in, and that its composition list covers the spec's 3D assets exactly once.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { REGISTRY, resolveAsset } from '../registry.ts';
import type { AssetRecord } from '../registry.ts';
import * as THREE from 'three';
import { checkHandle } from '../contract.ts';
import mock from '../data/mock.json' with { type: 'json' };
import { CENTRE_RADIUS, CENTRE_RADIUS_WORLD } from '../layout/index.ts';
import { SPOKE_FROM } from '../assets/l2-meander-border/spokes.ts';
import { crystalSize } from '../assets/l4-cluster-cartouche/crystal.ts';
import { look } from '../look/index.ts';
import { COMPOSITION, composeScene, entryMode, resolveMode } from './compose.ts';
import { metaContext, MOUNT_NAME } from './context.ts';
import type { MetaData } from './context.ts';

const voidBackdrop = resolveAsset('L0.1');
const approved = (record: AssetRecord): AssetRecord => ({ ...record, status: 'approved', approvedVersion: record.version });

test('an asset that is not approved is drawn by a stand-in', () => {
  assert.equal(resolveMode({ ...voidBackdrop, status: 'in review', approvedVersion: null }), 'stand-in');
  assert.equal(resolveMode({ ...resolveAsset('L5.1'), status: 'in review', approvedVersion: null }), 'stand-in');
  assert.equal(resolveMode({ ...resolveAsset('L5.1'), status: 'approved', approvedVersion: 'v1' }), 'stand-in', 'approved at an older version than the one built');
});

test('an approved asset with a factory, at its approved version, is drawn for real', () => {
  assert.equal(resolveMode(approved(voidBackdrop)), 'real');
});

test('an approval of an older version than the one built is not enough', () => {
  assert.equal(resolveMode({ ...voidBackdrop, status: 'approved', approvedVersion: 'v0' }), 'stand-in');
});

test('an approved asset with no factory still gets a stand-in', () => {
  assert.equal(resolveMode({ ...resolveAsset('L5.1'), status: 'approved', approvedVersion: null }), 'stand-in');
});

test('the test-only override treats the named ids as approved, and only those that have a factory', () => {
  assert.equal(resolveMode(voidBackdrop, ['l0-void-backdrop']), 'real');
  assert.equal(resolveMode(voidBackdrop, ['L0.1']), 'real');
  assert.equal(resolveMode({ ...resolveAsset('L6.6'), factory: null, version: null }, ['l6-in-attention']), 'stand-in'); // an asset not built yet
  assert.equal(resolveMode({ ...voidBackdrop, status: 'in review', approvedVersion: null }, ['l5-tool-star']), 'stand-in');
});

test('DOM overlays and effects are not drawn in the scene', () => {
  assert.equal(resolveMode(resolveAsset('L8.3')), 'dom');
  assert.equal(resolveMode(resolveAsset('L9.4')), 'effect');
});

test('without the override, the committed registry draws for real exactly the 3D assets the owner approved at their version', () => {
  const ownerApproved = REGISTRY.filter((r) => r.drawnBy === 'three' && r.factory && r.status === 'approved' && r.approvedVersion === r.version);
  assert.deepEqual(REGISTRY.filter((record) => resolveMode(record) === 'real').map((r) => r.code), ownerApproved.map((r) => r.code));
});

test('the composition list names every 3D asset of the spec exactly once, and nothing else', () => {
  const listed = COMPOSITION.map((entry) => entry.code);
  assert.equal(new Set(listed).size, listed.length, 'no code twice');
  assert.deepEqual([...listed].sort(), REGISTRY.filter((r) => r.drawnBy === 'three').map((r) => r.code).sort());
  assert.equal(listed.length, 29); // 35 less L1.1 disc-dust (2026-12-04), L0.2, L0.3, L1.2, L7.3 (2026-12-06, spec revision 3 D2) and L3.3 (2026-12-07), removed by the owner
});

const ctx = metaContext(mock as unknown as MetaData);

/** Real once it and every asset it carries are approved at their version; a stand-in otherwise. */
const expectedMode = (entry: (typeof COMPOSITION)[number]) =>
  [entry.code, ...(entry.carries ?? [])].every((code) => resolveMode(resolveAsset(code)) === 'real') ? 'real' : 'stand-in';

test('composed as the registry says, each 3D asset honours the contract: a labelled grey stand-in until approved, its real factory once approved', () => {
  const parts = composeScene(ctx, look, { theme: 'dark' });
  assert.equal(parts.length, 29); // L3.3 removed by the owner, 2026-12-07
  assert.ok(parts.some((p) => p.mode === 'stand-in') || parts.every((p) => p.mode === 'real'));
  for (const part of parts) {
    assert.deepEqual(checkHandle(part.handle), [], part.record.code);
    assert.equal(part.mode, expectedMode(part.entry), part.record.code);
    if (part.mode === 'stand-in') {
      assert.equal(part.handle.group.userData.standIn, true, part.record.code);
      assert.equal(part.handle.group.userData.tag?.text, `${part.record.code} stand-in`);
    } else {
      assert.equal(part.handle.group.userData.standIn, undefined, part.record.code);
      assert.equal(part.handle.group.userData.tag, undefined, part.record.code);
    }
    part.handle.update(1 / 60, { reduced: true, tier: 'high', nodes: ctx.sceneNodes('mock', 'dim', '') });
    part.handle.setTheme?.('light');
    part.handle.dispose();
  }
});

test('an asset in review is drawn for real under the test-only override, and only it changes', () => {
  const inReview = { ...resolveAsset('L2.1'), status: 'in review' as const, approvedVersion: null };
  assert.equal(resolveMode(inReview), 'stand-in');
  assert.equal(resolveMode(inReview, ['l2-tier-plate']), 'real');
  assert.equal(resolveMode(inReview, ['L2.1']), 'real');
  assert.equal(resolveMode(inReview, ['l2-meander-border']), 'stand-in', 'only the named asset changes');
  const before = composeScene(ctx, look, { theme: 'dark' });
  const parts = composeScene(ctx, look, { theme: 'dark', approve: ['l2-tier-plate'] });
  // L2.1 v3 is in review (the owner's ticket 19 adjustment) until approved: only it turns real under the override
  const changed = parts.filter((part, i) => part.mode !== before[i]!.mode).map((part) => part.record.code);
  const wasReal = before.find((part) => part.record.code === 'L2.1')!.mode === 'real';
  assert.deepEqual(changed, wasReal ? [] : ['L2.1']);
  assert.equal(parts.find((part) => part.record.code === 'L2.1')!.mode, 'real');
  [...before, ...parts].forEach((part) => part.handle.dispose());
});

/** Every drawn vertex of a group in world space, instances included; hidden objects draw nothing. */
function vertices(group: THREE.Object3D): THREE.Vector3[] {
  group.updateMatrixWorld(true);
  const out: THREE.Vector3[] = [];
  group.traverseVisible((object) => {
    const drawn = object as THREE.Mesh;
    const position = drawn.geometry?.attributes?.position;
    if (!position) return;
    const instanced = (object as THREE.InstancedMesh).isInstancedMesh ? (object as THREE.InstancedMesh) : null;
    const count = instanced ? instanced.count : 1;
    const m = new THREE.Matrix4();
    for (let k = 0; k < count; k++) {
      const world = object.matrixWorld.clone();
      if (instanced) { instanced.getMatrixAt(k, m); if (m.elements[0] === 0 && m.elements[5] === 0) continue; world.multiply(m); }
      for (let i = 0; i < position.count; i++) out.push(new THREE.Vector3().fromBufferAttribute(position, i).applyMatrix4(world));
    }
  });
  return out;
}

test('one pyramid per tier at 130% of lit crystal height sits between arc and halo, with the sphere still mounted', () => {
  const parts = composeScene(ctx, look, { theme: 'dark', approve: ['L3.5'] });
  const group = (code: string) => parts.find(p => p.entry.code === code)!.handle.group;
  const radii = (code: string) => vertices(group(code)).map(v => Math.hypot(v.x, v.z));
  // Measure the lit blocks, excluding the wider invisible pick quads.
  const blocks = group('L2.3').getObjectByName('sigil-ring:dial-blocks')!;
  const arc = Math.max(...vertices(blocks).map(v => Math.hypot(v.x, v.z)));
  const halo = Math.min(...radii('L3.2'));
  const markers = group('L1.4').children;
  assert.equal(markers.length, ctx.data.tiers.length);
  for (const tier of ctx.data.tiers) {
    const marker = markers.find(m => m.userData.id === tier.id);
    assert.ok(marker instanceof THREE.Points);
    const mid = ctx.wedges.find(w => w.id === tier.id)!.mid;
    const { x, z } = marker.position;
    assert.ok(Math.cos(Math.atan2(x, -z) - mid) > 0.999999);
    const points = vertices(marker);
    const rr = points.map(v => Math.hypot(v.x, v.z));
    assert.ok(Math.min(...rr) > arc && Math.max(...rr) < halo,
      `${tier.id}: ${Math.min(...rr)}–${Math.max(...rr)} must fit between ${arc} and ${halo}`);
    const ys = points.map(v => v.y);
    assert.ok(Math.abs(Math.max(...ys) - Math.min(...ys) - 1.3 * crystalSize(true).h) < 0.01);
  }
  assert.equal(parts.find(p => p.entry.code === 'L3.4')!.record.id, 'l3-galaxy-centre');
  parts.forEach(p => p.handle.dispose());
});

// L3.4 v3, the particle sphere, and L2.2 v5, whose spokes run in to just outside it (the owner's requests
// of 2026-12-07), were approved with layout v3. Nothing else reaches inside the reserved centre, and the
// spokes stop at SPOKE_FROM, outside the sphere.
test('nothing but the Galaxy Centre (L3.4, the particle sphere) and the ends of the spokes (L2.2, from SPOKE_FROM) is drawn inside the reserved centre, and its mount point stays empty', () => {
  const parts = composeScene(ctx, look, { theme: 'dark' });
  const spokeFloor = (CENTRE_RADIUS_WORLD * SPOKE_FROM) / CENTRE_RADIUS;
  const nodes = ctx.sceneNodes('mock', 'dim', '');
  for (const part of parts) {
    part.handle.update(1 / 60, { reduced: true, tier: 'high', nodes, focus: 'tool:autoresearch', hover: 'T3' });
    if (part.background) continue;
    const inside = vertices(part.handle.group).filter((v) => Math.hypot(v.x, v.z) < CENTRE_RADIUS_WORLD - 1e-4);
    if (part.record.code === 'L3.4') { assert.ok(inside.length > 0, `L3.4 draws ${inside.length} vertices in the centre`); continue; }
    if (part.record.code === 'L2.2') {
      const nearest = Math.min(...inside.map((v) => Math.hypot(v.x, v.z)));
      assert.ok(inside.length === 0 || nearest >= spokeFloor * 0.97, `L2.2 reaches r ${nearest.toFixed(3)}, inside the spokes' start ${spokeFloor.toFixed(3)}`);
      continue;
    }
    assert.equal(inside.length, 0, `${part.record.code} draws ${inside.length} vertices inside the centre`);
  }
  const centre = parts.find((part) => part.record.code === 'L3.4')!;
  const mount = centre.handle.group.getObjectByName(MOUNT_NAME)!;
  assert.ok(mount, 'the mount point exists');
  assert.equal(mount.children.length, 0);
  assert.equal(mount.userData.reservedRadius, CENTRE_RADIUS_WORLD);
  assert.equal(centre.handle.pick?.length ?? 0, 0, 'the centre has no pick target');
  parts.forEach((part) => part.handle.dispose());
});

test('plane-policy stand-ins (plates, borders, sigils, rings, cartouches) sit on y = 0', () => {
  // every asset is approved now, so the stand-ins are built directly from the composition list
  for (const code of ['L2.1', 'L2.2', 'L2.3', 'L3.1', 'L4.1']) {
    const entry = COMPOSITION.find((e) => e.code === code)!;
    const handle = entry.standIn(ctx, look, 'dark', code);
    handle.update(1 / 60, { reduced: true, tier: 'high', nodes: ctx.sceneNodes('mock', 'dim', '') });
    const top = Math.max(...vertices(handle.group).map((v) => v.y));
    assert.ok(Math.abs(top) <= 0.005, `${code} top at y = ${top}`);
    handle.dispose();
  }
});

test('an asset whose real factory also draws other assets\' looks waits for all of them to be approved', () => {
  // The tool star's shader draws the implemented, catalogued, faint and retired looks (L6.1, L6.3, L6.4, L6.5).
  const star = COMPOSITION.find((entry) => entry.code === 'L5.1')!;
  assert.deepEqual(star.carries, ['L6.1', 'L6.3', 'L6.4', 'L6.5']);
  // made-up registry states: everything in review, then approved one by one
  const recordsWith = (approvedCodes: string[]) => (code: string): AssetRecord => {
    const record = resolveAsset(code);
    return approvedCodes.includes(code) ? approved(record) : { ...record, status: 'in review', approvedVersion: null };
  };
  assert.equal(entryMode(star, [], recordsWith(['L5.1'])), 'stand-in', 'approving the star alone must not ship four unapproved looks');
  assert.equal(entryMode(star, [], recordsWith(['L5.1', 'L6.1', 'L6.3', 'L6.4'])), 'stand-in', 'retired is still in review');
  assert.equal(entryMode(star, ['L6.5'], recordsWith(['L5.1', 'L6.1', 'L6.3', 'L6.4'])), 'real', 'the override counts for a carried look too');
  assert.equal(entryMode(star, [], recordsWith(['L5.1', 'L6.1', 'L6.3', 'L6.4', 'L6.5'])), 'real');
  // and as the registry stands: real exactly when the star and every look it carries are approved at their versions
  // (the owner approved them all on 2026-12-04; the redesign, ticket 21, may put later versions in review)
  const approvedNow = [star.code, ...star.carries!].every((code) => { const r = resolveAsset(code); return r.status === 'approved' && r.approvedVersion === r.version; });
  assert.equal(entryMode(star), approvedNow ? 'real' : 'stand-in');
});
