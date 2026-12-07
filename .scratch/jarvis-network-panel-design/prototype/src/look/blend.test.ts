/** L9.7 light-scene: the scene blend (blend.ts) turns an additive sprite into a multiply on paper, and back. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { isSceneMultiply, sceneBlend } from './blend.ts';

test('a shader sprite adds on the void and multiplies on paper, its alpha scaled by the density there; dark comes back whole', () => {
  const m = new THREE.ShaderMaterial({ fragmentShader: 'void main() {\n  gl_FragColor = vec4(1.0);\n}', blending: THREE.AdditiveBlending });
  sceneBlend(m, 'dark');
  assert.equal(m.blending, THREE.AdditiveBlending);
  assert.equal(isSceneMultiply(m), false);
  sceneBlend(m, 'light', 3);
  assert.equal(isSceneMultiply(m), true);
  assert.deepEqual([m.blendSrc, m.blendDst], [THREE.DstColorFactor, THREE.OneMinusSrcAlphaFactor]);
  assert.deepEqual(m.defines, { SCENE_MULTIPLY: '', SCENE_DENSITY: '3.0000' });
  assert.equal(m.fragmentShader.match(/scene-multiply/g)!.length, 1);
  sceneBlend(m, 'light', 3);
  assert.equal(m.fragmentShader.match(/scene-multiply/g)!.length, 1, 'patched once');
  sceneBlend(m, 'dark');
  assert.equal(m.blending, THREE.AdditiveBlending);
  assert.deepEqual(m.defines, {});
});

test('a basic material premultiplies on paper and takes its density as opacity; dark restores its own opacity', () => {
  const m = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending });
  sceneBlend(m, 'light', 2.5);
  assert.equal(isSceneMultiply(m), true);
  assert.equal(m.premultipliedAlpha, true);
  assert.ok(Math.abs(m.opacity - 0.55) < 1e-9);
  sceneBlend(m, 'dark');
  assert.equal(m.blending, THREE.AdditiveBlending);
  assert.equal(m.premultipliedAlpha, false);
  assert.equal(m.opacity, 0.22);
});
