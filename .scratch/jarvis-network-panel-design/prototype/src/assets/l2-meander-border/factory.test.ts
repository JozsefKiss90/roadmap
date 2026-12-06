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

test('the shader has no band and no fill: its shape is the key\'s contour, its strokes as hairlines, or the two rails, nothing else', () => {
  const handle = meta.factory(meta.props, look);
  const mesh = handle.group.getObjectByName('meander-border:strips') as THREE.Mesh;
  const material = mesh.material as THREE.ShaderMaterial;
  assert.match(material.fragmentShader, /float shape = mix\(mix\(rails, key, strokes\), contour, inner\);/);
  // the raw key (a fill) only through the test-only switch, which is off when drawn
  assert.match(material.fragmentShader, /shape = mix\(shape, key, uProbeFill\);/);
  assert.doesNotMatch(material.fragmentShader, /uFar|float band/);
  assert.equal(material.uniforms.uProbeFill!.value, 0);
  // the strokes stand in for the contour only where a stroke is under the contour's regime
  const fade = material.uniforms.uStrokeFade!.value as THREE.Vector3, key = material.uniforms.uKeyFade!.value as THREE.Vector2;
  assert.ok(fade.x < fade.y && fade.y <= key.x && key.x < key.y, `strokes ${fade.toArray()} then contour ${key.toArray()}`);
  // the switch is reached through the state, not enumerable, and restores
  const state = (handle.group.userData.state as () => { probeFill?: (on: boolean) => void })();
  assert.equal(typeof state.probeFill, 'function');
  assert.ok(!Object.keys(state).includes('probeFill'));
  state.probeFill!(true);
  assert.equal(material.uniforms.uProbeFill!.value, 1);
  state.probeFill!(false);
  assert.equal(material.uniforms.uProbeFill!.value, 0);
  handle.dispose();
});

test('a lit wedge\'s strip leaves the plate\'s gold outline band clear (the plates keep render order 0)', async () => {
  const plate = (await import('../../look/assets/l2-tier-plate.ts')).default;
  const handle = meta.factory(meta.props, look);
  const material = (handle.group.getObjectByName('meander-border:strips') as THREE.Mesh).material as THREE.ShaderMaterial;
  const under = material.uniforms.uUnderOutline!.value as THREE.Vector2;
  const width = plate.params.outlineWidth.value + plate.params.outlineWidthLit.value;
  assert.ok(Math.abs(under.y - 0.6 * width / 0.11) < 1e-9, `the band ends at v ${under.y}, where the outline's solid core ends`);
  // the edge rail lies inside the band (its stroke too: about 0.03 of v either side), the inner one outside it
  const rails = material.uniforms.uRails!.value as THREE.Vector2;
  assert.ok(rails.x + 0.03 < under.x && rails.y > under.y, `rails ${rails.toArray()}, band ${under.toArray()}`);
  assert.match(material.fragmentShader, /\* \(1\.0 - under\);/);
  handle.dispose();
});
