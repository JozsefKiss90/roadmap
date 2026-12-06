/**
 * L3 reference rings and the empty Galaxy Centre (ticket 08), through the asset contract's handle:
 * what each factory draws (measured as world vertices), how update and setTheme change it, and the
 * mount point. The contract test (src/contract.test.ts) covers shape, reduced motion and dispose.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import type { AssetHandle, AssetState } from '../contract.ts';
import { look } from '../look/index.ts';
import ringsLook from '../look/assets/l3-authority-rings.ts';
import boundaryLook from '../look/assets/l3-centre-boundary.ts';
import { resolveAsset } from '../registry.ts';

const WORLD = 0.01; // layout unit → world unit, as the spec's drawing scale
const HIGH: AssetState = { reduced: false, tier: 'high' };

function build(id: string, theme: 'dark' | 'light' = 'dark'): AssetHandle {
  const record = resolveAsset(id);
  assert.ok(record.factory, `${id} has a factory`);
  return record.factory({ ...record.props!, theme }, look);
}

/** Every drawn vertex in world space. */
function vertices(group: THREE.Object3D): THREE.Vector3[] {
  group.updateMatrixWorld(true);
  const out: THREE.Vector3[] = [];
  group.traverseVisible((object) => {
    const attributes = (object as THREE.Mesh).geometry?.attributes;
    if (!attributes?.position) return;
    // A fat line (redesign spec D9): `position` is the quad every segment is an instance of; the
    // line's own points are the instanced segment ends.
    const ends = attributes.instanceStart && attributes.instanceEnd ? [attributes.instanceStart, attributes.instanceEnd] : [attributes.position];
    for (const end of ends) {
      for (let i = 0; i < end.count; i++) out.push(new THREE.Vector3().fromBufferAttribute(end as THREE.BufferAttribute, i).applyMatrix4(object.matrixWorld));
    }
  });
  return out;
}
/** How many vertices sit at each planar radius, in whole layout units. */
function radii(group: THREE.Object3D): Map<number, number> {
  const out = new Map<number, number>();
  for (const v of vertices(group)) {
    const r = Math.round(Math.hypot(v.x, v.z) / WORLD);
    out.set(r, (out.get(r) ?? 0) + 1);
  }
  return out;
}
const drawn = (group: THREE.Object3D) => {
  const list: THREE.Object3D[] = [];
  group.traverse((o) => { if ((o as THREE.Mesh).geometry) list.push(o); });
  return list;
};
const opacityOf = (group: THREE.Object3D) => {
  const m = (drawn(group)[0] as THREE.Mesh).material as THREE.Material & { uniforms?: Record<string, { value: number }> };
  return m.uniforms?.uOpacity ? m.uniforms.uOpacity.value : m.opacity;
};

test('L3.3 centre-boundary: one hairline ring at exactly the reserved radius, on the plane, nothing inside', () => {
  const handle = build('l3-centre-boundary');
  // redesign spec D9, D1(2): the line and its halo, the second draw of the line's own geometry
  assert.equal(drawn(handle.group).length, 2, 'the line and its halo');
  assert.equal((drawn(handle.group)[1] as THREE.Mesh).geometry, (drawn(handle.group)[0] as THREE.Mesh).geometry, 'the halo draws the line\'s own geometry');
  assert.equal(drawn(handle.group)[1]!.userData.pass, 'halo');
  const vs = vertices(handle.group);
  assert.ok(vs.length >= 128);
  for (const v of vs) {
    assert.ok(Math.abs(Math.hypot(v.x, v.z) - 0.7) < 1e-6, `vertex at r = ${Math.hypot(v.x, v.z)}`);
    assert.ok(Math.abs(v.y) <= 0.005, `vertex at y = ${v.y}`);
  }
  assert.equal(handle.pick?.length ?? 0, 0, 'no pick target');
  handle.dispose();
});

test('L3.4 galaxy-centre: a named, empty mount point at the origin with the reserved radius, nothing to draw or pick', () => {
  const handle = build('l3-galaxy-centre');
  assert.equal(handle.group.name, 'galaxy-centre-mount');
  assert.equal(handle.group.children.length, 0);
  assert.ok(Math.abs(handle.group.userData.reservedRadius - 0.7) < 1e-12, 'reserved radius 0.7 world units');
  assert.deepEqual(handle.group.position.toArray(), [0, 0, 0]);
  assert.equal(drawn(handle.group).length, 0);
  assert.equal(handle.pick?.length ?? 0, 0);
  handle.update(1 / 60, HIGH);
  handle.dispose();
});

test('the meta prototype mounts the L3.4 mount point, as a stand-in and once approved', async () => {
  const { COMPOSITION, composeScene } = await import('../meta/compose.ts');
  const { metaContext, MOUNT_NAME } = await import('../meta/context.ts');
  const mock = (await import('../data/mock.json', { with: { type: 'json' } })).default;
  const ctx = metaContext(mock as never);
  const made = build('l3-galaxy-centre');
  const check = (group: THREE.Object3D) => {
    const mount = group.getObjectByName(MOUNT_NAME)!;
    assert.equal(mount.name, made.group.name);
    assert.deepEqual(mount.userData.reservedRadius, made.group.userData.reservedRadius);
    assert.equal(mount.children.length, 0);
    return mount;
  };
  // the stand-in, built directly (the committed registry has L3.4 approved, so composeScene draws it for real)
  const standIn = COMPOSITION.find((entry) => entry.code === 'L3.4')!.standIn(ctx, look, 'dark', 'L3.4');
  check(standIn.group);
  standIn.dispose();
  // approved: by the owner (2026-12-04), and the same under the test-only override
  for (const approve of [[], ['l3-galaxy-centre']]) {
    const parts = composeScene(ctx, look, { theme: 'dark', approve });
    const centre = parts.find((part) => part.record.code === 'L3.4')!;
    assert.equal(centre.mode, 'real');
    assert.equal(centre.handle.group, check(centre.handle.group), 'the real asset group is the mount point');
    parts.forEach((part) => part.handle.dispose());
  }
  made.dispose();
});

const uniformsOf = (group: THREE.Object3D) => ((drawn(group)[0] as THREE.Points).material as THREE.ShaderMaterial).uniforms;

test('L3.2 orbit-halos: the two dotted orbits, 360 dots at 492 and 150 at 540, on the plane, in one object', () => {
  const handle = build('l3-orbit-halos');
  assert.equal(drawn(handle.group).length, 1);
  const at = radii(handle.group);
  assert.equal(at.get(492), 360);
  assert.equal(at.get(540), 150);
  assert.equal([...at.values()].reduce((a, b) => a + b, 0), 510, 'no other dots');
  for (const v of vertices(handle.group)) assert.equal(v.y, 0);
  handle.dispose();
});

test('L3.2 orbit-halos: the dots creep slowly along their orbits, and stand still under reduced motion', () => {
  const handle = build('l3-orbit-halos');
  const phase = () => uniformsOf(handle.group).uCreep!.value as number;
  handle.update(1 / 60, { reduced: true, tier: 'high' });
  const still = phase();
  for (let i = 0; i < 60; i++) handle.update(1 / 60, { reduced: true, tier: 'high' });
  assert.equal(phase(), still);
  for (let i = 0; i < 60; i++) handle.update(1 / 60, HIGH);
  const turned = phase() - still; // radians of the inner orbit in one second
  assert.ok(turned > 0, 'it creeps');
  assert.ok(turned < 0.05, `slowly: ${turned} rad/s`);
  handle.dispose();
});

test('L3.1 authority-rings: the three guide rings at 160, 280 and 360, with astrolabe ticks, on the plane, in two draws of one geometry', () => {
  const handle = build('l3-authority-rings');
  // redesign spec D9, D1(2): the lines and their halo, the second draw of the lines' own geometry
  assert.equal(drawn(handle.group).length, 2);
  assert.equal((drawn(handle.group)[1] as THREE.Mesh).geometry, (drawn(handle.group)[0] as THREE.Mesh).geometry, 'the halo draws the lines\' own geometry');
  assert.equal(drawn(handle.group)[1]!.userData.pass, 'halo');
  const at = radii(handle.group);
  for (const r of [160, 280, 360]) assert.ok((at.get(r) ?? 0) >= 256, `ring at ${r}: ${at.get(r) ?? 0} vertices`);
  const ticks = [...at.entries()].filter(([r]) => ![160, 280, 360].includes(r)).reduce((n, [, c]) => n + c, 0);
  assert.ok(ticks >= 3 * 72 * 2, `astrolabe ticks: ${ticks} vertices off the ring lines`);
  for (const v of vertices(handle.group)) {
    assert.ok(Math.abs(v.y) <= 0.005, `y = ${v.y}`);
    assert.ok(Math.hypot(v.x, v.z) > 0.7, 'outside the reserved centre');
  }
  // redesign spec D5 (owner decision O2): ringIvory goes to cyberLavender
  const colour = (uniformsOf(handle.group).uColor!.value as THREE.Color).getHexString();
  assert.equal(colour, look.colour('dark', 'cyberLavender').getHexString());
  handle.dispose();
});

test('L3.1 authority-rings: focus fades them, at once under reduced motion, and they come back without focus', () => {
  const handle = build('l3-authority-rings');
  handle.update(1 / 60, { reduced: true, tier: 'high' });
  const rest = opacityOf(handle.group);
  handle.update(1 / 60, { reduced: true, tier: 'high', focus: 'T3' });
  const faded = opacityOf(handle.group);
  assert.ok(faded < rest * 0.6, `faded ${faded} against ${rest}`);
  for (let i = 0; i < 120; i++) handle.update(1 / 60, { ...HIGH, focus: null });
  assert.equal(opacityOf(handle.group), rest, 'eased back to rest');
  handle.dispose();
});

test('L3.2 orbit-halos: the dots follow the theme', () => {
  const handle = build('l3-orbit-halos', 'dark');
  const colour = () => (uniformsOf(handle.group).uColor!.value as THREE.Color).getHexString();
  // redesign spec D14: orbitHalo goes to cyberLavender
  assert.equal(colour(), look.colour('dark', 'cyberLavender').getHexString());
  handle.setTheme!('light');
  assert.equal(colour(), look.colour('light', 'cyberLavender').getHexString());
  handle.dispose();
});

/**
 * Every segment of a fat line with the style the shader draws it with (redesign spec D9): its start
 * and end radius in whole layout units, and the instanceStyle attribute (core width in CSS px, core
 * alpha, halo alpha, capped), read from the geometry itself.
 */
function segmentStyles(group: THREE.Object3D) {
  const host = drawn(group)[0] as THREE.Mesh;
  const { instanceStart, instanceEnd, instanceStyle } = host.geometry.attributes as Record<string, THREE.BufferAttribute>;
  assert.ok(instanceStart && instanceEnd && instanceStyle, 'a fat line with a style per segment');
  const radius = (attribute: THREE.BufferAttribute, i: number) => {
    const v = new THREE.Vector3().fromBufferAttribute(attribute, i);
    return Math.round(Math.hypot(v.x, v.z) / WORLD);
  };
  const near = (value: number) => Math.round(value * 1e5) / 1e5; // 32-bit floats, to the look's precision
  return Array.from({ length: instanceStyle.count }, (_, i) => ({
    r0: radius(instanceStart, i), r1: radius(instanceEnd, i),
    widthPx: near(instanceStyle.getX(i)), alpha: near(instanceStyle.getY(i)), haloAlpha: near(instanceStyle.getZ(i)),
  }));
}

test('L3.1 authority-rings: each segment is drawn with its D9 row: rings strictly thinner outward with a halo, grooves and ticks without', () => {
  const handle = build('l3-authority-rings');
  const segments = segmentStyles(handle.group);
  const { params } = ringsLook;
  const rows = { 160: params.ring160, 280: params.ring280, 360: params.ring360 } as const;
  const one = (list: typeof segments, what: string) => {
    assert.ok(list.length > 0, `${what}: some segments`);
    const set = new Set(list.map((each) => `${each.widthPx}/${each.alpha}/${each.haloAlpha}`));
    assert.equal(set.size, 1, `${what}: one style for all its segments, found ${[...set].join(', ')}`);
    return list[0]!;
  };
  const widths: number[] = [];
  for (const r of [160, 280, 360] as const) {
    const row = rows[r];
    const ring = one(segments.filter((each) => each.r0 === r && each.r1 === r), `ring ${r}`);
    assert.deepEqual([ring.widthPx, ring.alpha, ring.haloAlpha], [row.widthPx.value, row.alpha.value, row.haloAlpha.value].map((v) => Math.round(v * 1e5) / 1e5), `ring ${r}: its D9 row`);
    widths.push(ring.widthPx);
    const groove = one(segments.filter((each) => each.r0 === r - 3 && each.r1 === r - 3), `groove ${r - 3}`);
    assert.deepEqual([groove.widthPx, groove.alpha, groove.haloAlpha], [params.groove.widthPx.value, params.groove.alpha.value, 0], `groove ${r - 3}: D9's groove row, no halo`);
    const ticks = one(segments.filter((each) => each.r0 === r - 3 && each.r1 < r - 3), `ticks of ring ${r}`);
    assert.deepEqual([ticks.widthPx, ticks.alpha, ticks.haloAlpha], [params.ticks.widthPx.value, params.ticks.alpha.value, 0], `ticks of ring ${r}: D9's tick row, no halo`);
  }
  assert.ok(widths[0]! > widths[1]! && widths[1]! > widths[2]!, `ring widths strictly decrease outward: ${widths.join(' > ')}`);
  // and the look report states what is drawn
  const facts = (handle.group.userData.probe() as { look: { facts: Record<string, number> } }).look.facts;
  assert.deepEqual([facts.coreWidthPx160, facts.coreWidthPx280, facts.coreWidthPx360], widths);
  assert.equal(facts.tickHaloAlpha, 0);
  assert.equal(facts.grooveHaloAlpha, 0);
  handle.dispose();
});

test('L3.3 centre-boundary: every segment is drawn 1 px at its look alpha with the D9 halo', () => {
  const handle = build('l3-centre-boundary');
  const segments = segmentStyles(handle.group);
  const { params } = boundaryLook;
  const set = new Set(segments.map((each) => `${each.r0}/${each.r1}/${each.widthPx}/${each.alpha}/${each.haloAlpha}`));
  assert.deepEqual([...set], [`70/70/1/${params.alpha.value}/${params.haloAlpha.value}`]);
  assert.ok(params.alpha.value >= 0.35 && params.alpha.value <= 0.65, 'D9: alpha 0.35 to 0.65');
  assert.ok(params.haloAlpha.value >= 0.06 && params.haloAlpha.value <= 0.2, 'D9: halo alpha 0.06 to 0.2');
  handle.dispose();
});
