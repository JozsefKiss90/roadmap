/**
 * L2.2 meander-border, fix round 1: the key's two long strokes and its stroke width are measured from
 * the look's own meander texture, and the strip draws no band and no fill in any state.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { look } from '../../look/index.ts';
import { meta } from './meta.ts';
import { measureKey } from './factory.ts';

test('the key is measured from the texture: two long strokes near the strip\'s two edges, about ten texels wide', () => {
  const image = look.textures.meander!.image as { width: number; height: number; data: Uint8Array };
  const key = measureKey(image);
  // the raster: a 7-unit strip of 24 px units, the key's long lines on unit centres 6.5 and 1.5 from the top, stroke 0.42 unit
  assert.ok(Math.abs(key.rails[0] - 0.5 / 7) < 0.01, `edge rail at v ${key.rails[0]}`);
  assert.ok(Math.abs(key.rails[1] - 5.5 / 7) < 0.01, `inner rail at v ${key.rails[1]}`);
  assert.ok(key.stroke > 8 && key.stroke < 12.5, `stroke ${key.stroke} texels`);
});

test('the shader has no band and no fill: its shape is the key\'s contour or the two rails, nothing else', () => {
  const handle = meta.factory(meta.props, look);
  const mesh = handle.group.getObjectByName('meander-border:strips') as THREE.Mesh;
  const material = mesh.material as THREE.ShaderMaterial;
  assert.match(material.fragmentShader, /float shape = mix\(rails, contour, inner\);/);
  assert.doesNotMatch(material.fragmentShader, /uFar|float band/);
  const facts = ((handle.group.userData.probe as () => { look: { facts: Record<string, unknown> } })().look.facts);
  assert.equal(facts.bandAlpha, 0);
  handle.dispose();
});
