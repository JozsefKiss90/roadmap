// The tool voxel factory (spec revision 3, D10; ticket 36), observed from outside: what its group
// draws for a scene state. Read through `group.userData.formOf(id)` (the instance buffers), the
// instanced mesh's ids and the lines' drawn segment counts.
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

function drawn(parts?: ('stars' | 'pillars' | 'strikes')[], state: AssetState = STATE) {
  const handle = createToolStar({ theme: 'dark', stars: STARS, parts }, look);
  handle.update(1 / 60, state);
  const formOf = handle.group.userData.formOf as (id: string) => DrawnForm | null;
  const lines = (handle.group.userData.probe() as { lines: Record<string, number> }).lines;
  return { handle, formOf, lines };
}

test('every tool is one instance of one instanced shaded cube, the pick target, at its layout place, raised when implemented, yawed to the centre', () => {
  const { handle, formOf } = drawn();
  const voxels = handle.group.children.filter((o) => (o as THREE.InstancedMesh).isInstancedMesh) as THREE.InstancedMesh[];
  assert.equal(voxels.length, 1);
  const [mesh] = voxels as [THREE.InstancedMesh];
  assert.equal(mesh.name, 'tool-star:stars');
  assert.equal(mesh.count, 4);
  assert.deepEqual(mesh.userData.ids, STARS.map((s) => s.id));
  assert.equal(mesh.geometry.type, 'BoxGeometry');
  assert.ok(mesh.geometry.getAttribute('color'), 'the kit\'s face shades');
  assert.deepEqual(handle.pick, [mesh]);
  const a = formOf('tool:a')!;
  polar(0.5, 200, LIFT + 0.03).forEach((v, i) => assert.ok(Math.abs(a.at[i]! - v) < 1e-6));
  assert.ok(Math.abs(formOf('tool:b')!.at[1] - STAR_Y) < 1e-9);
  assert.ok(Math.abs(a.yaw - Math.atan2(a.at[0], a.at[2])) < 1e-5);
  handle.dispose();
});

test('each status reads its own form from the drawn buffers; a hidden tool is drawn at no size', () => {
  const { handle, formOf } = drawn();
  const a = formOf('tool:a')!, b = formOf('tool:b')!, c = formOf('tool:c')!, d = formOf('tool:d')!;
  assert.deepEqual([a.fill, a.outline, a.stem], ['lit', 'edge', true]);
  assert.deepEqual([b.fill, b.outline, b.stem], ['catalogued', null, false]);
  assert.deepEqual([c.fill, c.outline, c.opacity], ['none', 'retired', 0]);
  assert.ok(Math.abs(a.size - 0.075) < 1e-6 && Math.abs(b.size - 0.037) < 1e-6); // faint 0.037 since L6.4 v5 (owner 2026-12-07)
  assert.ok(a.size > c.size && c.size > b.size);
  assert.equal(d.size, 0);
  handle.dispose();
});

test('the lines: 12 outline edges per implemented tool, 12 grey edges per retired one, one stem per raised one', () => {
  const { handle, lines } = drawn();
  assert.deepEqual(lines, { 'tool-star:outline:core': 12, 'tool-star:stems:core': 1, 'tool-star:retired:core': 12 });
  handle.dispose();
});

test('the stem runs from the cube\'s foot down to the disc', () => {
  const handle = createToolStar({ theme: 'dark', stars: STARS, parts: ['pillars'] }, look);
  handle.update(1 / 60, STATE);
  const core = handle.group.children.find((o) => o.name === 'tool-star:stems:core') as THREE.Mesh;
  const g = core.geometry as THREE.InstancedBufferGeometry;
  const start = g.getAttribute('instanceStart') as THREE.InterleavedBufferAttribute, end = g.getAttribute('instanceEnd') as THREE.InterleavedBufferAttribute;
  assert.equal(g.instanceCount, 1);
  assert.ok(Math.abs(start.getY(0) - (LIFT + 0.03 - 0.075 / 2)) < 1e-6);
  assert.equal(end.getY(0), 0);
  handle.dispose();
});

test('hover grows a tool and widens its outline; Hide removes its lines', () => {
  const rest = drawn().formOf('tool:a')!;
  const hovered = drawn(undefined, { ...STATE, hover: 'tool:a' }).formOf('tool:a')!;
  assert.ok(hovered.size > rest.size);
  const hidden = drawn(undefined, { ...STATE, nodes: { ...NODES, 'tool:a': { status: 1, live: 0, hidden: true } } });
  assert.equal(hidden.formOf('tool:a')!.size, 0);
  assert.equal(hidden.lines['tool-star:outline:core'], 0);
  assert.equal(hidden.lines['tool-star:stems:core'], 0);
});

test('parts split the drawing across composition lines; sharedWith draws nothing', () => {
  const stems = drawn(['pillars']).handle;
  assert.equal(stems.group.children.some((o) => o.name === 'tool-star:stars'), false);
  assert.equal(stems.pick, undefined);
  const shared = createToolStar({ theme: 'dark', stars: STARS, sharedWith: 'L5.1' }, look);
  assert.equal(shared.group.children.length, 0);
  assert.equal(shared.group.userData.sharedWith, 'L5.1');
  shared.dispose();
});

test('colours are D6 roles in the theme the star is painted in: the scene theme, or the light one once L9.7 hands it the page\'s', () => {
  for (const theme of ['dark', 'light'] as const) {
    const handle = createToolStar({ theme, stars: STARS }, look);
    handle.setTheme?.(theme);
    const voxel = (handle.group.children.find((o) => o.name === 'tool-star:stars') as THREE.Mesh).material as THREE.ShaderMaterial;
    const hex = (name: string) => look.colour(theme, name).getHexString();
    assert.equal((voxel.uniforms.uLit!.value as THREE.Color).getHexString(), hex('voxelLit'));
    assert.equal((voxel.uniforms.uCatalogued!.value as THREE.Color).getHexString(), hex('voxelCatalogued'));
    const lineColour = (name: string) => ((handle.group.children.find((o) => o.name === name) as THREE.Mesh).material as THREE.ShaderMaterial).uniforms.uColor!.value.getHexString();
    assert.equal(lineColour('tool-star:outline:core'), hex('voxelEdge'));
    assert.equal(lineColour('tool-star:stems:core'), hex('voxelLit'));
    assert.equal(lineColour('tool-star:retired:core'), hex('structureDim'));
    handle.dispose();
  }
});

test('only implemented voxels and their outline are on the bloom layer path; stems and retired outlines are not', () => {
  const { handle } = drawn();
  const on = (name: string) => handle.group.children.find((o) => o.name === name)!.layers.isEnabled(look.layers.bloom);
  assert.deepEqual([on('tool-star:stars'), on('tool-star:outline:core'), on('tool-star:stems:core'), on('tool-star:retired:core')], [true, true, false, false]);
  handle.dispose();
});

test('the look report: family M05, an entry\'s own mark as the peak, the parts naming the entry when nothing else does', () => {
  type Look = { family: string; alsoFamily?: string; peak: { colour: string }; facts: Record<string, unknown> };
  const lookOf = (props: Partial<Parameters<typeof createToolStar>[0]>) => {
    const handle = createToolStar({ theme: 'dark', stars: STARS, ...props }, look);
    handle.update(1 / 60, STATE);
    const report = (handle.group.userData.probe() as { look: Look }).look;
    handle.dispose();
    return report;
  };
  const all = lookOf({});
  assert.equal(all.family, 'M05');
  assert.equal(all.peak.colour, 'voxelLit');
  assert.equal(lookOf({ entry: 'L6.3' }).peak.colour, 'voxelCatalogued');
  assert.equal(lookOf({ parts: ['strikes'] }).peak.colour, 'structureDim');
  assert.deepEqual([lookOf({ parts: ['pillars'] }).facts.entry, lookOf({ parts: ['pillars'] }).alsoFamily], ['L6.2', 'M06']);
});
