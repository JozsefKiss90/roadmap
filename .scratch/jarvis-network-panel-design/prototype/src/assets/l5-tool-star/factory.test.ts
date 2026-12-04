// The tool star factory, observed from outside: what its group draws for a scene state. Read
// through `group.userData.formOf(id)`, which reports the uploaded instance buffers (matrix and
// per-instance form), and through the instanced meshes' counts and ids.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import type { AssetState, NodeState } from '../../contract.ts';
import { LIFT, STAR_Y, polar } from '../../layout/index.ts';
import { look } from '../../look/index.ts';
import { createToolStar, type DrawnForm, type StarPlace } from './factory.ts';

const STARS: StarPlace[] = [
  { id: 'tool:a', a: 0.5, r: 200, spread: 0.03 },
  { id: 'tool:b', a: 0.6, r: 220, spread: 0 },
  { id: 'tool:c', a: 0.7, r: 240, spread: 0.1 },
  { id: 'tool:d', a: 0.8, r: 260, spread: 0.05 },
];
const NODES: Record<string, NodeState> = {
  'tool:a': { status: 1, live: 0 },
  'tool:b': { status: 0, live: 0 },
  'tool:c': { status: 2, live: 0 },
  'tool:d': { status: 0, live: 0, hidden: true },
};
const STATE: AssetState = { reduced: true, tier: 'high', nodes: NODES };

function drawn(parts?: ('stars' | 'pillars' | 'strikes')[]) {
  const handle = createToolStar({ theme: 'dark', stars: STARS, parts }, look);
  handle.update(1 / 60, STATE);
  const formOf = handle.group.userData.formOf as (id: string) => DrawnForm | null;
  const meshes = (name: string) => handle.group.children.filter((o) => o.name.endsWith(name)) as THREE.InstancedMesh[];
  return { handle, formOf, meshes };
}

test('all stars draw in one instanced mesh, at the layout position plus spread, raised when implemented', () => {
  const { handle, formOf, meshes } = drawn();
  const [stars] = meshes(':stars');
  assert.ok(stars?.isInstancedMesh);
  assert.equal(stars!.count, 4);
  assert.deepEqual(stars!.userData.ids, STARS.map((s) => s.id));
  const a = formOf('tool:a')!;
  const want = polar(0.5, 200, LIFT + 0.03);
  a.at.forEach((v, i) => assert.ok(Math.abs(v - want[i]!) < 1e-6));
  assert.ok(Math.abs(formOf('tool:b')!.at[1] - STAR_Y) < 1e-9);
  assert.deepEqual(handle.pick, [stars]);
  handle.dispose();
});

test('each status reads its own form from the drawn buffers', () => {
  const { handle, formOf } = drawn();
  const a = formOf('tool:a')!, b = formOf('tool:b')!, c = formOf('tool:c')!, d = formOf('tool:d')!;
  assert.equal(a.edge, 1);
  assert.ok(b.edge <= 0.2 + 1e-6 && b.opacity < 0.5); // float32 buffers
  assert.ok(c.split > 0 && c.strike);
  assert.ok(a.pillar && !b.pillar && !c.pillar);
  assert.equal(d.scale, 0);
  assert.ok(a.scale > c.scale && c.scale > b.scale);
  handle.dispose();
});

test('pillars stand under raised stars only, from the plane to the star; strikes cross retired ones', () => {
  const { handle, meshes } = drawn();
  const [pillars] = meshes(':pillars');
  const [strikes] = meshes(':strikes');
  assert.equal(pillars!.count, 1);
  assert.deepEqual(pillars!.userData.ids.slice(0, 1), ['tool:a']);
  const m = new THREE.Matrix4(), p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3();
  pillars!.getMatrixAt(0, m);
  m.decompose(p, q, s);
  pillars!.geometry.computeBoundingBox();
  const box = pillars!.geometry.boundingBox!;
  assert.ok(Math.abs(p.y - (LIFT + 0.03)) < 1e-6, 'the pillar is anchored at the star');
  assert.ok(Math.abs(p.y + box.min.y * s.y) < 1e-6, 'and reaches down to y = 0');
  assert.equal(strikes!.count, 1);
  assert.equal(strikes!.userData.ids[0], 'tool:c');
  handle.dispose();
});

test('parts split the drawing across composition lines; sharedWith draws nothing', () => {
  assert.deepEqual(drawn(['pillars']).meshes(':stars'), []);
  assert.equal(drawn(['pillars']).meshes(':pillars').length, 1);
  const shared = createToolStar({ theme: 'dark', stars: STARS, sharedWith: 'L5.1' }, look);
  assert.equal(shared.group.children.length, 0);
  assert.equal(shared.group.userData.sharedWith, 'L5.1');
  shared.dispose();
});

test('v2 (ticket 19): the star draws in the green tool colours, the pillars in the green beam; retired stays grey', () => {
  const handle = createToolStar({ theme: 'dark', stars: STARS }, look);
  const hex = (theme: 'dark' | 'light', name: string) => look.colour(theme, name).getHexString();
  for (const theme of ['dark', 'light'] as const) {
    handle.setTheme?.(theme);
    const uniforms: Record<string, { value: unknown }>[] = [];
    handle.group.traverse((o) => { const m = (o as THREE.Mesh).material as THREE.ShaderMaterial | undefined; if (m?.uniforms) uniforms.push(m.uniforms); });
    const crystal = uniforms.find((u) => u.uEdge)!;
    const pillar = uniforms.find((u) => u.uBeam)!;
    const of = (u: Record<string, { value: unknown }>, k: string) => (u[k]!.value as THREE.Color).getHexString();
    assert.equal(of(crystal, 'uCore'), hex(theme, 'toolGreenCore'));
    assert.equal(of(crystal, 'uHot'), hex(theme, 'toolGreenHot'));
    assert.equal(of(crystal, 'uEdge'), hex(theme, 'toolGreenEdge'));
    assert.equal(of(crystal, 'uCatalogued'), hex(theme, 'toolGreenCatalogued'));
    assert.equal(of(crystal, 'uFaint'), hex(theme, 'toolGreenFaint'));
    assert.equal(of(crystal, 'uRetired'), hex(theme, 'statusRetired'));
    assert.equal(of(pillar, 'uBeam'), hex(theme, 'toolGreenBeam'));
  }
  handle.dispose();
});
