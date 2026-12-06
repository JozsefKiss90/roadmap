/**
 * L5.4 tier-icon: a tier's wedge as a standalone icon, for the live legend's Tier entry. A small wedge
 * plate with its sigil. Pure three.js, no React, no DOM.
 *
 * - **The plate** is the L2.1 factory itself, given one wedge: its states (idle, hover, focused,
 *   dimmed) and its gold outline are L2.1's. v3 (the owner, 2026-12-04, ticket 19): L2.1 draws nothing
 *   at rest in the scene, so the icon builds it with `rest: 'active'` and shows the plate's active
 *   look at rest; dimmed, it fades but stays. v4 (the cyberspace redesign, owner decision O3, taken
 *   provisionally): L2.1's wash is gone, so the icon is the gold outline and the sigil, on no surface.
 * - **The sigil** is the tier's Roman numeral (T0 is N) and zodiac sign in L2.3's glyph shader and
 *   atlas, laid on the plate's outer end (two instanced quads, one call), ivory and gold at rest and
 *   neon when the tier is hovered or focused, as on the ring. v4: the ignited neon is scaled to its
 *   D12 index, only an ignited glyph draws into the bloom source (`userData.bloomSource`, as on the
 *   ring), and the glyph's side grows from 0.5 to 0.6 for legibility in the legend (owner decision O7,
 *   taken provisionally: the one sanctioned geometry change of the redesign).
 *
 * The wedge is turned so its outer end faces +z, centred on the origin and scaled so its length is
 * `size` world units, its top face on y = 0 (plane policy P). Two draw calls. The atlas is sampled
 * through a clone that shares the look's image and is the asset's to dispose.
 * Its numbers are in src/look/assets/l5-tier-icon.ts.
 *
 * In the meta prototype the scene's tiers are L2.1's and L2.3's: this asset's composition line builds
 * with `sharedWith: 'L2.1'` and draws nothing there.
 */
import * as THREE from 'three';
import type { AssetFactory, AssetProps, AssetState, Theme } from '../../contract.ts';
import { polar, RADII, S, type Sigil, type Wedge } from '../../layout/index.ts';
import { attachLook, emissionOf, valueOf } from '../../look/index.ts';
import type { LookAuthor } from '../../look/index.ts';
import own from '../../look/assets/l5-tier-icon.ts';
import { bloomSourceBlanks, glyphFragment, glyphVertex } from '../l2-sigil-ring/factory.ts';
import { createTierPlate, plateLookAuthor } from '../l2-tier-plate/factory.ts';
import { approach, plateLook, wedgeLook } from '../l2-tier-plate/states.ts';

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

const P = own.params;
/** Where the sigil sits on the plate (layout radius), its glyph side (world units; O7: 0.5 until v3, now 0.6) and lift. */
const SIGIL_R = RADII.plateOuter - 52;
const GLYPH = valueOf(P.glyphSize);
const LIFT = 0.004;
const IGNITE_S = P.igniteS.value;
const IGNITED = emissionOf(P.ignited);

export const createTierIcon: AssetFactory<TierIconProps> = (props, look) => {
  const group = new THREE.Group();
  group.name = 'l5-tier-icon';
  let theme: Theme = props.theme;
  // the sigil's two peaks, which the report states in either mode
  const restPeak = { role: 'numeral', colour: own.colours.numeral, emission: P.restLevel.value, alpha: 1 } as const;
  const ignitedPeak = { role: 'glyph, ignited', colour: own.colours.ignited, emission: IGNITED, alpha: 1 } as const;
  if (props.sharedWith) {
    group.userData.sharedWith = props.sharedWith;
    // nothing is drawn here (the report has no pass); it still states what the icon draws where it is drawn
    attachLook(group, () => ({
      family: 'M03', alsoFamily: 'M05', theme, colours: { ...own.colours }, peak: restPeak,
      states: { rest: restPeak, tierIconIgnited: ignitedPeak },
      facts: { sharedWith: props.sharedWith!, drawn: false, glyphSize: GLYPH },
    }));
    return { group, update() {}, setTheme(next: Theme) { theme = next; }, dispose() {} };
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
    uRestLevel: { value: P.restLevel.value }, uNeonLevel: { value: IGNITED }, uReveal: { value: 1 }, uBloomOnly: { value: 0 },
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
  // as on the ring (L9.1): in the bloom source pass only an ignited glyph's neon is drawn
  sigilMesh.userData.bloomSource = (on: boolean) => void (uniforms.uBloomOnly.value = on ? 1 : 0);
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

  const setTheme = (next: Theme) => {
    theme = next;
    plate.setTheme?.(theme);
    uniforms.uIvory.value.copy(look.colour(theme, own.colours.numeral));
    uniforms.uGold.value.copy(look.colour(theme, own.colours.sign));
    uniforms.uNeon.value.copy(look.colour(theme, own.colours.ignited));
  };
  setTheme(props.theme);
  group.userData.probe = () => ({ kind: 'tier-icon', id: w.id, numeral: sigil.numeral, sign: sigil.zodiac.sign, lit: [...lit], sharedWith: 'L2.1', ...(plate.group.userData.probe?.() ?? {}) });
  // The look report: the plate's own (its outline, as L2.1 states it for this one wedge) with the
  // sigil's beside it. The peak is an ignited glyph while the sigil is lit, else the ivory numeral.
  attachLook(group, (): LookAuthor => {
    const state = (plate.group.userData.state as () => Record<string, { hover: number; focus: number; dim: number }>)()[w.id]!;
    const show = plateLook(state, 'active').outline;
    const plateAuthor = plateLookAuthor(theme, look.emissive.glow, [{ name: `tier-plate ${w.id}`, notes: !!w.notes, hover: state.hover, focus: state.focus, show }]);
    const most = Math.max(lit[0]!, lit[1]!);
    return {
      family: 'M03',
      alsoFamily: 'M05',
      theme,
      colours: { ...own.colours },
      peak: most > 0.5 ? { ...ignitedPeak, emission: IGNITED * most } : restPeak,
      states: { rest: restPeak, tierIconIgnited: ignitedPeak, outline: plateAuthor.peak },
      facts: {
        sharedWith: 'L2.1',
        drawn: true,
        glyphSize: GLYPH,
        glyphsIgnited: lit.filter((each) => each > 0.5).length,
        plateOutline: show,
        plateWash: plateAuthor.facts!.wash!,
        bloomSourceBlanksRest: bloomSourceBlanks(sigilMesh, uniforms.uBloomOnly) && material.fragmentShader === glyphFragment,
      },
      passes: { ...plateAuthor.passes, 'tier-icon:sigil': { opacity: 1 } },
    };
  });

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
