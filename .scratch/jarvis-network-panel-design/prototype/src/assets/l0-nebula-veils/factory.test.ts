/** L0.3 nebula-veils through its handle: two or three veils, off on the low tier, still under reduced motion. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { look } from '../../look/index.ts';
import own from '../../look/assets/l0-nebula-veils.ts';
import { createNebulaVeils } from './factory.ts';

/** The deep veil's colour in a theme: cyberVoidViolet mixed toward cyberWire (spec D14 L0.3, the look file's deepMix). */
const deep = (theme: 'dark' | 'light') => look.colour(theme, 'cyberVoidViolet').clone().lerp(look.colour(theme, 'cyberWire'), own.params.deepMix.value).getHexString();
const veils = (group: THREE.Object3D) => group.children.filter((child) => (child as THREE.Mesh).isMesh) as THREE.Mesh[];

// The redesign (spec D14 L0.3) re-tints the veils: cyberWire, and cyberVoidViolet mixed toward
// cyberWire (the look file's deepMix), where v1 had nebulaMagenta and nebulaTeal. The veil count is
// as it was.
test('two or three veils, in the violets of the look: no magenta, no teal', () => {
  const handle = createNebulaVeils({ theme: 'dark' }, look);
  const drawn = veils(handle.group);
  assert.ok(drawn.length >= 2 && drawn.length <= 3, `${drawn.length} veils`);
  const colours = drawn.map((veil) => (veil.material as THREE.ShaderMaterial).uniforms.uColour!.value.getHexString());
  assert.ok(colours.includes(look.colour('dark', 'cyberWire').getHexString()));
  assert.ok(colours.includes(deep('dark')));
  assert.ok(!colours.includes(look.colour('dark', 'nebulaMagenta').getHexString()) && !colours.includes(look.colour('dark', 'nebulaTeal').getHexString()));
  handle.setTheme!('light');
  const light = drawn.map((veil) => (veil.material as THREE.ShaderMaterial).uniforms.uColour!.value.getHexString());
  assert.ok(light.includes(deep('light')));
  handle.dispose();
});

test('the high tier shows the veils, the low tier none', () => {
  const handle = createNebulaVeils({ theme: 'dark' }, look);
  handle.update(1 / 60, { reduced: false, tier: 'high' });
  assert.ok(veils(handle.group).every((veil) => veil.visible));
  handle.update(1 / 60, { reduced: false, tier: 'low' });
  assert.equal(veils(handle.group).filter((veil) => veil.visible).length, 0);
  handle.dispose();
});

test('the veils drift without reduced motion and hold still with it', () => {
  const handle = createNebulaVeils({ theme: 'dark' }, look);
  const uniforms = (veils(handle.group)[0]!.material as THREE.ShaderMaterial).uniforms;
  handle.update(1, { reduced: false, tier: 'high' });
  const drifted = uniforms.uTime!.value;
  assert.ok(drifted > 0);
  handle.update(1, { reduced: true, tier: 'high' });
  assert.equal(uniforms.uTime!.value, drifted);
  handle.dispose();
});
