/**
 * L2.3 the block dial, its drawn colours and its bloom (the owner's recolour, 2026-12-07), read back
 * from the instanced blocks: lit blocks dial.lit, unlit dial.off, the last lit outlined in dial.edge;
 * the blocks on the bloom layer, where only the lit ones feed the bloom source.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { look, PALETTE } from '../../look/index.ts';
import { meta } from './meta.ts';
import own from '../../look/assets/l2-sigil-ring.ts';
import bloomLook from '../../look/assets/l9-selective-bloom.ts';
import { valueOf, type Param } from '../../look/param.ts';
import { createSigilRing, type SigilRingProps } from './factory.ts';

const make = (theme: 'dark' | 'light' = 'dark') => createSigilRing({ ...(meta.props as SigilRingProps), theme }, look);
const blocksOf = (group: THREE.Group) => group.children.find((o) => o.name === 'sigil-ring:dial-blocks') as THREE.InstancedMesh;
const hexAt = (mesh: THREE.InstancedMesh, i: number) => {
  const c = new THREE.Color();
  mesh.getColorAt(i, c);
  return `#${c.getHexString().toUpperCase()}`;
};
const litIndices = (group: THREE.Group) => {
  const bars = (group.userData.state as () => { bars: Record<string, { blocks: number; lit: number }> })().bars;
  const lit: number[] = [], off: number[] = [];
  let i = 0;
  for (const bar of Object.values(bars)) for (let k = 0; k < bar.blocks; k += 1, i += 1) (k < bar.lit ? lit : off).push(i);
  return { lit, off };
};

test('lit blocks are dial.lit, unlit dial.off, in each theme\'s palette (the light one for L9.7)', () => {
  for (const theme of ['dark', 'light'] as const) {
    const handle = make(theme);
    const mesh = blocksOf(handle.group), { lit, off } = litIndices(handle.group);
    assert.ok(lit.length > 0 && off.length > 0);
    assert.equal(hexAt(mesh, lit[0]!), PALETTE[theme].dialLit, theme);
    assert.equal(hexAt(mesh, off[0]!), PALETTE[theme].dialOff, theme);
    handle.dispose();
  }
});

test('the blocks are on the bloom layer; in the bloom source the lit blocks draw brighter, the unlit ones (recolour 2) at their own emission, and the screen colours come back after', () => {
  const handle = make();
  const mesh = blocksOf(handle.group), { lit, off } = litIndices(handle.group);
  assert.equal(mesh.layers.isEnabled(look.layers.bloom), true);
  const source = mesh.userData.bloomSource as (on: boolean) => void;
  const screen = mesh.instanceColor;
  source(true);
  const c = new THREE.Color();
  mesh.getColorAt(off[0]!, c);
  const offWant = look.colour('dark', 'dialOff').multiplyScalar(own.params.offBloomEmission.value);
  assert.ok(Math.abs(c.r - offWant.r) < 1e-5 && Math.abs(c.b - offWant.b) < 1e-5, 'an unlit block feeds it at dial.off times its own emission (recolour 2)');
  mesh.getColorAt(lit[0]!, c);
  const want = look.colour('dark', 'dialLit');
  assert.ok(c.b > want.b && Math.abs(c.r / c.b - want.r / want.b) < 1e-6, 'a lit block feeds it brighter, at its own hue');
  source(false);
  assert.equal(mesh.instanceColor, screen);
  assert.equal(hexAt(mesh, lit[0]!), PALETTE.dark.dialLit);
  handle.dispose();
});

test('the last lit block\'s outline is dial.edge', () => {
  const handle = make();
  let core: THREE.Mesh | undefined;
  handle.group.traverse((o) => { if (o.name.startsWith('sigil-ring:outline') && o.name.endsWith(':core')) core = o as THREE.Mesh; });
  assert.ok(core, 'the outline line exists');
  const colour = (core!.material as THREE.ShaderMaterial).uniforms.uColor!.value as THREE.Color;
  assert.equal(`#${colour.getHexString().toUpperCase()}`, PALETTE.dark.dialEdge);
  handle.dispose();
});

/**
 * Recolour 2 (owner request 2026-12-07): "Make the deep violet (#251A5E) blocks in the dial glow." The
 * bloom keeps what clears the luminance threshold, smoothly over its smoothing band, at the colour's own
 * strength (postprocessing's luminance pass: colour times smoothstep(t, t + s, luminance)). A block's top
 * face (shade 1) is what clears it.
 */
const linear = (key: 'dialLit' | 'dialOff') => look.colour('dark', key);
const lum = (c: THREE.Color) => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
const t = valueOf(bloomLook.params.threshold), s = valueOf(bloomLook.params.smoothing);
const smooth = (x: number) => { const k = Math.min(1, Math.max(0, (x - t) / s)); return k * k * (3 - 2 * k); };
/** The glow a top face feeds the blur: its luminance in the source times the threshold's mask. */
const glow = (key: 'dialLit' | 'dialOff', e: number) => { const l = lum(linear(key)) * e; return l * smooth(l); };
const ends = (q: Param) => [q.min, q.value, q.max];

test('an unlit block glows: across its emission\'s range its top face clears the bloom threshold, softly (inside the smoothing band)', () => {
  for (const e of ends(own.params.offBloomEmission)) {
    const l = lum(linear('dialOff')) * e;
    assert.ok(l > t && l < t + s, `at ${e}: top-face luminance ${l.toFixed(3)} inside (${t}, ${t + s})`);
    assert.ok(glow('dialOff', e) > 0.1, `at ${e}: it glows visibly (${glow('dialOff', e).toFixed(3)})`);
  }
});

test('the bar still reads lit against unlit: an unlit block\'s glow is under half the lit one\'s at rest, and under it across both ranges', () => {
  const P = own.params;
  assert.ok(glow('dialOff', P.offBloomEmission.value) < 0.5 * glow('dialLit', P.bloomEmission.value),
    `unlit ${glow('dialOff', P.offBloomEmission.value).toFixed(3)} against lit ${glow('dialLit', P.bloomEmission.value).toFixed(3)}`);
  assert.ok(glow('dialOff', P.offBloomEmission.max) < 0.8 * glow('dialLit', P.bloomEmission.min), 'the brightest unlit under the dimmest lit');
  // the sides (shades 0.72 and 0.5) stay under the threshold, so the glow comes off the top faces alone and stays tight
  assert.ok(lum(linear('dialOff')) * P.offBloomEmission.max * 0.72 < t);
});
