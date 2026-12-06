/**
 * The liveness overlays (L6.6 to L6.8) in plain Node: the one gate (only implemented standing tools),
 * across every combination and across the whole mock dataset; one instanced mesh per overlay; forms
 * that differ by shape; steady under reduced motion; and how the meta prototype composes them.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import mock from '../../data/mock.json' with { type: 'json' };
import type { NodeState } from '../../contract.ts';
import { look } from '../../look/index.ts';
import { COMPOSITION, composeScene } from '../../meta/compose.ts';
import { metaContext } from '../../meta/context.ts';
import type { MetaData } from '../../meta/context.ts';
import { createLiveness, LIVE_CODE, LIVE_FORM, liveKindOf, type LiveKind, type LiveStar } from './factory.ts';
import { MOCK_LIVE_STARS } from './demo.ts';

const KINDS: LiveKind[] = ['attention', 'active', 'idle'];
type Probe = { kinds: { kind: LiveKind; count: number; motion: number; period: number }[]; marks: { id: string; kind: LiveKind; status: number; live: number; standing: boolean }[] };
const probe = (group: THREE.Group) => (group.userData.probe as () => Probe)();
const meshes = (group: THREE.Group) => group.children.filter((o) => (o as THREE.InstancedMesh).isInstancedMesh) as THREE.InstancedMesh[];

test('the gate: a liveness only on an implemented standing tool that is shown', () => {
  for (const status of [0, 1, 2] as const) {
    for (const live of [0, 1, 2, 3] as const) {
      for (const standing of [true, false]) {
        for (const hidden of [false, true]) {
          const want = status === 1 && standing && !hidden && live > 0 ? (['active', 'idle', 'attention'] as const)[live - 1] : null;
          assert.equal(liveKindOf({ status, live, hidden }, standing), want, JSON.stringify({ status, live, standing, hidden }));
        }
      }
    }
  }
});

test('every combination of status, liveness, presence and Hide: drawn exactly as the gate says', () => {
  const stars: LiveStar[] = [], nodes: Record<string, NodeState> = {};
  let k = 0;
  for (const status of [0, 1, 2] as const) for (const live of [0, 1, 2, 3] as const) for (const standing of [true, false]) for (const hidden of [false, true]) {
    const id = `tool:t${k++}`;
    stars.push({ id, a: k * 0.1, r: 200, spread: 0, standing });
    nodes[id] = { status, live, hidden };
  }
  const h = createLiveness({ theme: 'dark', stars, kinds: KINDS }, look);
  h.update(1 / 60, { reduced: false, tier: 'high', nodes });
  const marks = probe(h.group).marks;
  const expected = stars.filter((s) => liveKindOf(nodes[s.id]!, s.standing)).map((s) => s.id);
  assert.deepEqual(marks.map((m) => m.id).sort(), expected.sort());
  assert.equal(expected.length, 3, 'one star per liveness passes the gate');
  for (const m of marks) assert.ok(m.status === 1 && m.standing && LIVE_CODE[m.kind] === m.live);
  h.dispose();
});

test('across the whole mock dataset, no overlay on a catalogued, retired or triggered tool', () => {
  const nodes = Object.fromEntries(MOCK_LIVE_STARS.map((s) => [s.id, { status: s.status!, live: s.live! } as NodeState]));
  const h = createLiveness({ theme: 'dark', stars: MOCK_LIVE_STARS, kinds: KINDS }, look);
  h.update(1 / 60, { reduced: true, tier: 'high', nodes });
  const marks = probe(h.group).marks;
  const claimed = MOCK_LIVE_STARS.filter((s) => s.live! > 0);
  assert.ok(claimed.some((s) => !s.standing), 'the mock data has triggered tools with a liveness, so the gate is tested');
  for (const m of marks) assert.ok(m.status === 1 && m.standing, m.id);
  const want = claimed.filter((s) => s.status === 1 && s.standing).map((s) => s.id).sort();
  assert.deepEqual(marks.map((m) => m.id).sort(), want);
  // each overlay's mesh holds exactly its own liveness
  for (const mesh of meshes(h.group)) {
    const kind = mesh.name.split(':')[1] as LiveKind;
    assert.deepEqual([...(mesh.userData.ids as string[])].sort(), MOCK_LIVE_STARS.filter((s) => s.status === 1 && s.standing && s.live === LIVE_CODE[kind]).map((s) => s.id).sort(), kind);
  }
  h.dispose();
});

test('one InstancedMesh, one draw call, per overlay', () => {
  for (const kind of KINDS) {
    const h = createLiveness({ theme: 'dark', stars: MOCK_LIVE_STARS, kinds: [kind] }, look);
    let drawn = 0;
    h.group.traverse((o) => { if ((o as THREE.Mesh).geometry) drawn += 1; });
    assert.equal(drawn, 1, kind);
    assert.equal(meshes(h.group).length, 1, kind);
    h.dispose();
  }
});

/** The pieces one tool's mark draws, from the instance matrices: their offsets from the tool, sizes and flatness. */
function pieces(kind: LiveKind, reduced = true, dt = 0) {
  const star: LiveStar = { id: 'tool:x', a: 0.4, r: 250, spread: 0, standing: true };
  const h = createLiveness({ theme: 'dark', stars: [star], kinds: [kind] }, look);
  const nodes = { 'tool:x': { status: 1, live: LIVE_CODE[kind] } as NodeState };
  h.update(dt, { reduced, tier: 'high', nodes });
  const mesh = meshes(h.group)[0]!;
  const centre = (probe(h.group).marks[0] as unknown as { at: number[] }).at;
  const m = new THREE.Matrix4(), p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3();
  const out = [];
  for (let k = 0; k < mesh.count; k++) {
    mesh.getMatrixAt(k, m);
    m.decompose(p, q, s);
    const emission = (mesh.geometry.getAttribute('aEmit') as THREE.InstancedBufferAttribute).getX(k);
    out.push({ dx: p.x - centre[0]!, dy: p.y - centre[1]!, dz: p.z - centre[2]!, size: s.x, flat: s.y < s.x * 0.99, emission });
  }
  const box = mesh.geometry.type;
  h.dispose();
  return { out, box };
}

test('the three read apart by form, as voxels: four corner cubes above, a ring of flat tiles, one flat tile', () => {
  const corners = pieces('attention'), ring = pieces('active'), tile = pieces('idle');
  for (const each of [corners, ring, tile]) assert.equal(each.box, 'BoxGeometry', 'kit voxels');
  assert.equal(corners.out.length, 4);
  assert.ok(corners.out.every((p) => !p.flat && p.dy > 0.0375), 'whole cubes above the top face');
  assert.ok(ring.out.length >= 6 && ring.out.every((p) => p.flat && Math.abs(p.dy) < 1e-6), 'flat tiles level with the middle');
  const radii = ring.out.map((p) => Math.hypot(p.dx, p.dz));
  assert.ok(Math.max(...radii) - Math.min(...radii) < 1e-5, 'all at one radius');
  assert.equal(tile.out.length, 1);
  assert.ok(tile.out[0]!.flat && tile.out[0]!.dy < 0, 'one flat tile at the foot');
  assert.deepEqual(KINDS.map((k) => LIVE_FORM[k].period), [1.2, 2, 6]);
});

test('reduced motion holds every mark still; otherwise they move', () => {
  for (const kind of KINDS) {
    assert.deepEqual(pieces(kind, true, 0.3).out, pieces(kind, true, 0.9).out, `${kind} still when reduced`);
    assert.notDeepEqual(pieces(kind, false, 0.3 * LIVE_FORM[kind].period).out, pieces(kind, false, 0.6 * LIVE_FORM[kind].period).out, `${kind} moves`);
  }
  const h = createLiveness({ theme: 'dark', stars: MOCK_LIVE_STARS, kinds: KINDS }, look);
  const nodes = Object.fromEntries(MOCK_LIVE_STARS.map((s) => [s.id, { status: s.status!, live: s.live! } as NodeState]));
  h.update(0.5, { reduced: true, tier: 'high', nodes });
  assert.ok(probe(h.group).kinds.every((k) => k.motion === 0));
  h.update(0.5, { reduced: false, tier: 'high', nodes });
  assert.ok(probe(h.group).kinds.every((k) => k.motion === 1));
  h.dispose();
});

test('the meta prototype draws each overlay from its own line, one kind each, not through the star shader', () => {
  const star = COMPOSITION.find((e) => e.code === 'L5.1')!;
  for (const code of ['L6.6', 'L6.7', 'L6.8']) {
    assert.ok(!(star.carries ?? []).includes(code), `${code} is not carried by L5.1`);
    assert.ok(COMPOSITION.find((e) => e.code === code)?.props, `${code} has its own props`);
  }
  const ctx = metaContext(mock as unknown as MetaData);
  const parts = composeScene(ctx, look, { theme: 'dark', approve: ['l6-in-attention', 'l6-active', 'l6-idle'] });
  const nodes = ctx.sceneNodes('mock', 'dim', '');
  const presence = new Map(ctx.data.tools.map((t) => [t.id, t.presence]));
  for (const [code, kind] of [['L6.6', 'attention'], ['L6.7', 'active'], ['L6.8', 'idle']] as const) {
    const part = parts.find((p) => p.record.code === code)!;
    assert.equal(part.mode, 'real', code);
    part.handle.update(1 / 60, { reduced: true, tier: 'high', nodes });
    let drawn = 0;
    part.handle.group.traverse((o) => { if ((o as THREE.Mesh).geometry) drawn += 1; });
    assert.equal(drawn, 1, `${code} draws its overlay alone`);
    const p = probe(part.handle.group);
    assert.deepEqual(p.kinds.map((k) => k.kind), [kind]);
    const want = ctx.data.tools.filter((t) => nodes[t.id]!.status === 1 && presence.get(t.id) === 'standing' && nodes[t.id]!.live === LIVE_CODE[kind]).map((t) => t.id);
    assert.ok(want.length > 0, code);
    assert.deepEqual(p.marks.map((m) => m.id).sort(), want.sort(), code);
  }
  parts.forEach((p) => p.handle.dispose());
});

test('under a focus, a mark on an unrelated star sinks with it (as L5.1), and returns when the focus clears', () => {
  const h = createLiveness({ theme: 'dark', stars: MOCK_LIVE_STARS, kinds: KINDS, related: () => new Set<string>() }, look);
  const nodes = Object.fromEntries(MOCK_LIVE_STARS.map((s) => [s.id, { status: s.status!, live: s.live! } as NodeState]));
  const heights = () => new Map(probe(h.group).marks.map((m) => [m.id, (m as unknown as { at: number[] }).at[1]!]));
  h.update(0, { reduced: true, tier: 'high', nodes });
  const rest = heights();
  assert.ok(rest.size > 0);
  h.update(0, { reduced: true, tier: 'high', nodes, focus: 'tool:elsewhere' });
  for (const [id, y] of heights()) assert.ok(Math.abs(y - rest.get(id)! * 0.65) < 1e-9, `${id} sinks to 65 % of its height`);
  h.update(0, { reduced: true, tier: 'high', nodes, focus: null });
  for (const [id, y] of heights()) assert.equal(y, rest.get(id));
  h.dispose();
});
