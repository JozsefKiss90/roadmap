/**
 * L2.3 sigil-ring and L5.4 tier-icon: only an ignited glyph blooms (spec D14 row L2.3, "only ignited
 * glyphs bloom [G]"; D13). The bloom-source hook must change what the glyph shader draws, not merely
 * exist: on, the rest colour is multiplied away (uBloomOnly 1); off, it is back (0).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { look } from '../../look/index.ts';
import { meta } from './meta.ts';
import { meta as iconMeta } from '../l5-tier-icon/meta.ts';
import { bloomSourceBlanks, glyphFragment } from './factory.ts';

const glyphMeshOf = (group: THREE.Object3D, name: string) => {
  const found = group.getObjectByName(name) as THREE.InstancedMesh | undefined;
  assert.ok(found, `${name} is in the group`);
  return found;
};

for (const [label, build, name] of [
  ['L2.3 ring', () => meta.factory(meta.props, look), 'sigil-ring:glyphs'],
  ['L5.4 icon', () => iconMeta.factory(iconMeta.props, look), 'tier-icon:sigil'],
] as const) {
  test(`${label}: the glyph mesh's bloomSource hook switches the shader's uBloomOnly, which blanks the rest colour`, () => {
    const handle = build();
    const mesh = glyphMeshOf(handle.group, name);
    const material = mesh.material as THREE.ShaderMaterial;
    const hook = mesh.userData.bloomSource as (on: boolean) => void;
    assert.equal(typeof hook, 'function');
    assert.equal(material.fragmentShader, glyphFragment, 'the ring\'s glyph shader');
    assert.match(glyphFragment, /uRestLevel \* \(1\.0 - uBloomOnly\)/, 'the rest colour is multiplied by (1 - uBloomOnly)');
    assert.equal(material.uniforms.uBloomOnly!.value, 0);
    hook(true);
    assert.equal(material.uniforms.uBloomOnly!.value, 1);
    hook(false);
    assert.equal(material.uniforms.uBloomOnly!.value, 0);
    assert.equal(bloomSourceBlanks(mesh, material.uniforms.uBloomOnly!), true);
    // a no-op hook is caught
    mesh.userData.bloomSource = () => {};
    assert.equal(bloomSourceBlanks(mesh, material.uniforms.uBloomOnly!), false);
    handle.dispose();
  });
}
