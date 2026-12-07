/**
 * L7.3 constellation-ribbons: soft, wide, low-alpha violet arcs between constellations, over the
 * disc, every ribbon a strand of one mesh (one draw call). Width grows with the reference count
 * (ribbonWidth). The ribbons related to the focus brighten (relatesTo). A slow flow runs along them,
 * off under reduced motion. `group.userData.probe()` reports what is drawn, for tests.
 */
import * as THREE from 'three';
import type { AssetFactory, AssetProps, AssetState, Theme } from '../../contract.ts';
import { sceneBlend } from '../../look/blend.ts';
import { approach, arcPath, ribbonMaterial, ribbonMesh, type Rise } from '../l7-serve-arcs/ribbon.ts';
import { relatesTo, ribbonWidth, type Ribbon } from './ribbons.ts';

export interface ConstellationRibbonsProps extends AssetProps {
  /** From constellationRibbons(data, layout). */
  ribbons: readonly Ribbon[];
}

/** Ribbons rise lower than serve arcs: they lie over the disc, not over the stars. */
export const RIBBON_RISE: Rise = { base: 0.06, gain: 0.12 };
/** Opacity of a ribbon at rest and brightened; brightness likewise (times the look's emissive). */
export const RIBBON_LOOK = { alpha: 0.09, litAlpha: 0.6, level: 1, litLevel: 1.8 } as const;
const LIGHT_RATE = 4; // per second

export const createConstellationRibbons: AssetFactory<ConstellationRibbonsProps> = (props, look) => {
  const group = new THREE.Group();
  group.name = 'l7-constellation-ribbons';
  const material = ribbonMaterial('constellation-ribbons', {
    level: RIBBON_LOOK.level * look.emissive.glow, litLevel: RIBBON_LOOK.litLevel * look.emissive.glow,
    alpha: RIBBON_LOOK.alpha, litAlpha: RIBBON_LOOK.litAlpha, soft: 2.2,
  });
  const ribbon = ribbonMesh('constellation-ribbons', material, look.layers.bloom);
  ribbon.mesh.renderOrder = -1;
  group.add(ribbon.mesh);
  const u = material.uniforms;

  const max = Math.max(1, ...props.ribbons.map((r) => r.count));
  const widths = props.ribbons.map((r) => ribbonWidth(r.count, max));
  ribbon.set(props.ribbons.map((r, k) => ({
    points: arcPath(r.from, r.to, { steps: 24, rise: RIBBON_RISE, halfWidth: widths[k]! / 2 }),
    width: widths[k]!,
    seed: (k * 0.618034) % 1,
  })));

  const setTheme = (theme: Theme) => {
    u.uColour.value.copy(look.colour(theme, 'ribbon'));
    sceneBlend(material, theme); // L9.7: additive on the void, multiply on paper
  };
  setTheme(props.theme);

  let lastFocus: string | null = null, lit: boolean[] = [], fade = 1, clock = 0, reduced = false;

  function update(dt: number, state: AssetState) {
    reduced = state.reduced;
    const focus = state.focus ?? '';
    if (focus !== lastFocus) {
      fade = lastFocus === null ? 1 : 0;
      lastFocus = focus;
      lit = props.ribbons.map((r) => relatesTo(r, focus));
      ribbon.light(lit);
    }
    // a newly brightened set rises from the rest level
    fade = approach(fade, 1, dt, LIGHT_RATE, reduced);
    u.uLitAlpha.value = RIBBON_LOOK.alpha + (RIBBON_LOOK.litAlpha - RIBBON_LOOK.alpha) * fade;
    u.uLitLevel.value = (RIBBON_LOOK.level + (RIBBON_LOOK.litLevel - RIBBON_LOOK.level) * fade) * look.emissive.glow;
    if (!reduced) clock += dt;
    u.uTime.value = reduced ? 0 : clock;
    u.uFlow.value = reduced ? 0 : 0.6;
  }

  group.userData.probe = () => ({
    ribbons: props.ribbons.map((r, k) => ({ a: r.a, b: r.b, count: r.count, width: widths[k]!, lit: !!lit[k] })),
    level: { rest: u.uLevel.value * u.uAlpha.value, lit: u.uLitLevel.value * u.uLitAlpha.value },
    flow: u.uFlow.value,
    time: u.uTime.value,
    reduced,
  });

  return {
    group,
    update,
    setTheme,
    dispose() {
      group.clear();
      ribbon.dispose();
      material.dispose();
    },
  };
};
