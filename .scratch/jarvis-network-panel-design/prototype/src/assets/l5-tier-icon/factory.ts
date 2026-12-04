/**
 * L5.4 tier-icon: a tier's wedge as a standalone icon, for the live legend's Tier entry. A small wedge
 * plate with its sigil. Pure three.js, no React, no DOM.
 *
 * - **The plate** is the L2.1 factory itself, given one wedge: its states (idle, hover, focused,
 *   dimmed) and its gold outline and wash are L2.1's. v3 (the owner, 2026-12-04, ticket 19): L2.1
 *   draws nothing at rest in the scene, so the icon builds it with `rest: 'active'` and shows the
 *   plate's active look at rest; dimmed, it fades but stays.
 * - **The sigil** is the tier's Roman numeral (T0 is N) and zodiac sign in L2.3's glyph shader and
 *   atlas, laid on the plate's outer end (two instanced quads, one call), ivory and gold at rest and
 *   neon when the tier is hovered or focused, as on the ring.
 *
 * The wedge is turned so its outer end faces +z, centred on the origin and scaled so its length is
 * `size` world units, its top face on y = 0 (plane policy P). Two draw calls. The atlas is sampled
 * through a clone that shares the look's image and is the asset's to dispose.
 *
 * In the meta prototype the scene's tiers are L2.1's and L2.3's: this asset's composition line builds
 * with `sharedWith: 'L2.1'` and draws nothing there.
 */
import * as THREE from 'three';
import type { AssetFactory, AssetProps, AssetState, Theme } from '../../contract.ts';
import { polar, RADII, S, type Sigil, type Wedge } from '../../layout/index.ts';
import { glyphFragment, glyphVertex } from '../l2-sigil-ring/factory.ts';
import { createTierPlate } from '../l2-tier-plate/factory.ts';
import { approach, wedgeLook } from '../l2-tier-plate/states.ts';

export interface TierIconProps extends AssetProps {
  /** The tier's wedge, as galaxyLayout() gives it. */
  wedge: Wedge;
  /** The tier's sigil, as sigilRing() gives it. */
  sigil: Sigil;
  /** The wedge's length, in world units (1 if not given). */
  size?: number;
  /** Draws nothing: the tiers are drawn by the named asset (the meta prototype's L2.1). */
  sharedWith?: string;
}

/** Where the sigil sits on the plate (layout radius), its glyph side (world units) and lift. */
const SIGIL_R = RADII.plateOuter - 52;
const GLYPH = 0.5;
const LIFT = 0.004;
const IGNITE_S = 0.25;

export const createTierIcon: AssetFactory<TierIconProps> = (props, look) => {
  const group = new THREE.Group();
  group.name = 'l5-tier-icon';
  if (props.sharedWith) {
    group.userData.sharedWith = props.sharedWith;
    return { group, update() {}, dispose() {} };
  }
  const w = props.wedge, sigil = props.sigil;
  const mid = (w.a0 + w.a1) / 2;
  // v3: the plate draws nothing at rest in the scene; the icon shows its active look, so it never vanishes
  const plate = createTierPlate({ theme: props.theme, wedges: [w], rest: 'active' }, look);

  // ---- the sigil: numeral and sign side by side across the plate's outer end ----
  const spread = Math.min((GLYPH * 0.62) / (SIGIL_R * S), (w.a1 - w.a0) / 4);
  const glyphs = [
    { glyph: sigil.numeral, kind: 0, a: mid + spread }, // reads numeral first, seen from the outer end
    { glyph: sigil.zodiac.sign, kind: 1, a: mid - spread },
  ];
  const geometry = new THREE.PlaneGeometry(GLYPH, GLYPH);
  geometry.rotateX(-Math.PI / 2);
  geometry.translate(0, LIFT, 0);
  const rects = new Float32Array(8), kinds = new Float32Array(2), lit = new Float32Array(2);
  glyphs.forEach((g, k) => {
    const cell = look.glyph(g.glyph);
    rects.set([cell.u0, cell.v0, cell.u1, cell.v1], k * 4);
    kinds[k] = g.kind;
  });
  const litAttribute = new THREE.InstancedBufferAttribute(lit, 1);
  litAttribute.setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('aRect', new THREE.InstancedBufferAttribute(rects, 4));
  geometry.setAttribute('aLit', litAttribute);
  geometry.setAttribute('aKind', new THREE.InstancedBufferAttribute(kinds, 1));
  const atlas = look.textures.glyphAtlas!.clone();
  atlas.name = 'l5-tier-icon:glyphAtlas';
  atlas.needsUpdate = true;
  const uniforms = {
    uAtlas: { value: atlas }, uIvory: { value: new THREE.Color() }, uGold: { value: new THREE.Color() }, uNeon: { value: new THREE.Color() },
    uNeonLevel: { value: look.emissive.neon }, uReveal: { value: 1 },
  };
  const material = new THREE.ShaderMaterial({
    name: 'tier-icon glyphs', uniforms, vertexShader: glyphVertex, fragmentShader: glyphFragment,
    transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide,
  });
  const sigilMesh = new THREE.InstancedMesh(geometry, material, 2);
  sigilMesh.name = 'tier-icon:sigil';
  sigilMesh.renderOrder = 3;
  sigilMesh.frustumCulled = false;
  sigilMesh.layers.enable(look.layers.bloom);
  const m = new THREE.Matrix4();
  glyphs.forEach((g, k) => {
    const at = polar(g.a, SIGIL_R, 0);
    sigilMesh.setMatrixAt(k, m.makeRotationY(Math.PI - g.a).setPosition(at[0], 0, at[2]));
  });
  sigilMesh.instanceMatrix.needsUpdate = true;

  // ---- turn the wedge's outer end onto +z, centre it on the origin and scale it ----
  const turn = new THREE.Group();
  turn.name = 'tier-icon:turn';
  turn.rotation.y = Math.PI + mid;
  turn.position.set(0, 0, -((RADII.plateInner + RADII.plateOuter) / 2) * S);
  turn.add(plate.group, sigilMesh);
  const fit = new THREE.Group();
  fit.name = 'tier-icon:fit';
  fit.scale.setScalar((props.size ?? 1) / ((RADII.plateOuter - RADII.plateInner) * S));
  fit.add(turn);
  group.add(fit);

  const setTheme = (theme: Theme) => {
    plate.setTheme?.(theme);
    uniforms.uIvory.value.copy(look.colour(theme, 'bezelIvory'));
    uniforms.uGold.value.copy(look.colour(theme, 'bezelGold'));
    uniforms.uNeon.value.copy(look.colour(theme, 'sigilNeon'));
  };
  setTheme(props.theme);
  group.userData.probe = () => ({ kind: 'tier-icon', id: w.id, numeral: sigil.numeral, sign: sigil.zodiac.sign, lit: [...lit], sharedWith: 'L2.1', ...(plate.group.userData.probe?.() ?? {}) });

  return {
    group,
    update(dt: number, state: AssetState) {
      plate.update(dt, state);
      const mode = wedgeLook(w.id, state, [w.id]);
      const on = mode === 'hover' || mode === 'focused' ? 1 : 0;
      let changed = false;
      for (let k = 0; k < 2; k++) {
        const next = approach(lit[k]!, on, dt, IGNITE_S, state.reduced);
        if (next !== lit[k]) { lit[k] = next; changed = true; }
      }
      if (changed) litAttribute.needsUpdate = true;
    },
    setTheme,
    dispose() {
      plate.dispose();
      group.clear();
      geometry.dispose();
      material.dispose();
      sigilMesh.dispose();
      atlas.dispose();
    },
  };
};
