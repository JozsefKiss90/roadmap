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
  assert.ok(b.edge <= 0.4 + 1e-6 && b.opacity < 0.5); // float32 buffers; look pin: was 0.2; spec D12 rank 5 puts faint (edge x 0.4) in 0.08 to 0.16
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

test('redesign (spec D12): the look report states each status as the forms table draws it, and the reference is untouched', () => {
  type Look = { family: string; alsoFamily?: string; peakIndex: number; passes: { name: string; bloom: string; opacity: number; lineWidthPx?: number }[]; states: Record<string, { index: number; emission: number; alpha: number; colour: string }>; facts: Record<string, unknown> };
  const lookOf = (props: Partial<Parameters<typeof createToolStar>[0]>) => {
    const handle = createToolStar({ theme: 'dark', stars: STARS, ...props }, look);
    handle.update(1 / 60, STATE);
    const report = (handle.group.userData.probe() as { look: Look }).look;
    handle.dispose();
    return report;
  };
  const all = lookOf({});
  assert.equal(all.family, 'M05');
  assert.deepEqual(all.passes.map((pass) => [pass.name, pass.bloom]), [['tool-star:stars', 'all'], ['tool-star:pillars', 'all'], ['tool-star:strikes', 'none']]);
  // the reference of the whole panel: toolGreenEdge at the neon level, alpha 1
  const reference = all.states.implementedStar!;
  assert.deepEqual([reference.colour, reference.emission, reference.alpha, reference.index], ['toolGreenEdge', look.emissive.neon, 1, 1]);
  assert.equal(all.peakIndex, 1);
  for (const row of ['cataloguedStar', 'faintStar', 'retiredStar', 'focusedMark']) assert.ok(look.luminance.within(row, all.states[row]!.index), `${row}: ${all.states[row]!.index}`);
  // an entry reports its own D12 mark as the peak, and the parts name the entry when nothing else does
  assert.equal(lookOf({ entry: 'L6.3' }).peakIndex, all.states.cataloguedStar!.index);
  assert.equal(lookOf({ entry: 'L6.4', sharedWith: 'L5.1' }).peakIndex, all.states.faintStar!.index);
  assert.deepEqual([lookOf({ parts: ['pillars'] }).facts.entry, lookOf({ parts: ['pillars'] }).alsoFamily], ['L6.2', 'M06']);
  assert.equal(lookOf({ parts: ['strikes'] }).facts.entry, 'L6.5');
  // the probe keeps what it returned before
  const handle = createToolStar({ theme: 'dark', stars: STARS }, look);
  handle.update(1 / 60, STATE);
  assert.ok('legend' in (handle.group.userData.probe() as object));
  handle.dispose();
});
