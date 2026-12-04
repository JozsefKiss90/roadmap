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

/** The unit shape of each overlay's geometry: its extent per axis and whether it covers its centre. */
function shape(kind: LiveKind) {
  const h = createLiveness({ theme: 'dark', stars: [], kinds: [kind] }, look);
  const g = meshes(h.group)[0]!.geometry;
  g.computeBoundingBox();
  const size = g.boundingBox!.getSize(new THREE.Vector3());
  const pos = g.getAttribute('position');
  let near = Infinity;
  for (let i = 0; i < pos.count; i++) near = Math.min(near, Math.hypot(pos.getX(i), pos.getY(i), pos.getZ(i)));
  const out = { size: size.toArray(), near, vertices: pos.count, uniforms: (meshes(h.group)[0]!.material as THREE.ShaderMaterial).uniforms };
  h.dispose();
  return out;
}

test('the three read apart by form: corner brackets, a tilted ring, a filled halo', () => {
  const brackets = shape('attention'), ring = shape('active'), halo = shape('idle');
  // brackets: flat, four corners only (nothing near the centre, nothing mid-edge)
  assert.equal(brackets.size[2], 0);
  assert.equal(brackets.vertices, 4 * 2 * 6, 'four L-shaped corners of two quads each');
  assert.ok(brackets.near > 0.8, 'the brackets leave the star clear');
  // ring: a closed loop that leans out of every axis plane
  assert.ok(ring.size.every((s) => s > 0.5), `the ring is tilted: ${ring.size.map((s) => s.toFixed(2))}`);
  assert.ok(ring.near > 0.9);
  // halo: a filled disc covering the star
  assert.equal(halo.size[2], 0);
  assert.equal(halo.near, Math.SQRT2, 'a quad whose shader fills it from the centre out');
  assert.deepEqual(KINDS.map((k) => LIVE_FORM[k].period), [1.2, 2, 6]);
});

test('reduced motion holds every overlay still; otherwise they move', () => {
  for (const reduced of [true, false]) {
    const h = createLiveness({ theme: 'dark', stars: MOCK_LIVE_STARS, kinds: KINDS }, look);
    const nodes = Object.fromEntries(MOCK_LIVE_STARS.map((s) => [s.id, { status: s.status!, live: s.live! } as NodeState]));
    const time = () => meshes(h.group).map((m) => (m.material as THREE.ShaderMaterial).uniforms.uTime!.value as number);
    h.update(0.5, { reduced, tier: 'high', nodes });
    const t0 = time();
    h.update(0.5, { reduced, tier: 'high', nodes });
    if (reduced) {
      assert.deepEqual(time(), [0, 0, 0]);
      assert.deepEqual(t0, [0, 0, 0]);
      assert.ok(probe(h.group).kinds.every((k) => k.motion === 0));
    } else {
      assert.ok(time().every((t, i) => t > t0[i]!));
      assert.ok(probe(h.group).kinds.every((k) => k.motion === 1));
    }
    h.dispose();
  }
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
