/**
 * L7.2 focus-beams: the existing one-hop and two-hop neighbourhood of a focus (app.js sceneState's
 * `one` and `near`), drawn as laser beams over the disc. Two ribbon meshes, two draw calls:
 *
 * - one-hop: the focus to each neighbour, cyan neon, wide and bright;
 * - two-hop: each neighbour to its own neighbours, magenta, narrower and dimmer.
 *
 * Light pulses travel along every beam away from the focus; on a new focus the beams draw out from
 * it. Under reduced motion there are no pulses and the beams are drawn at once. With no focus (or a
 * tier focused, as in the original) nothing is drawn. `group.userData.probe()` reports the pairs
 * drawn and the two levels, for tests.
 */
import * as THREE from 'three';
import type { AssetFactory, AssetProps, AssetState, Theme } from '../../contract.ts';
import type { Vec3 } from '../../layout/index.ts';
import { approach, arcPath, ribbonMaterial, ribbonMesh, type Strand } from '../l7-serve-arcs/ribbon.ts';
import type { Nodes } from '../l7-serve-arcs/factory.ts';

export type Pair = [string, string];
export interface Neighbourhood { one: Pair[]; near: Pair[] }

export interface FocusBeamsProps extends AssetProps {
  /** A focus's one-hop and two-hop pairs (meta context neighbourhood). */
  neighbourhood: (focus: string) => Neighbourhood;
  /** An element's world position in a scene state (meta context worldOf). */
  worldOf: (id: string, nodes: Nodes) => Vec3 | null;
  /** The scene nodes used when the frame's state names none (the asset page). */
  nodes: Nodes;
}

/** Each hop's beam: full width (world units), brightness and opacity. One-hop is the brighter. */
export const BEAM = {
  one: { width: 0.018, alpha: 0.95, soft: 1.1 },
  near: { width: 0.009, alpha: 0.4, soft: 1.6 },
} as const;
const GROW_RATE = 2.2; // per second: a beam draws out in about half a second

export const createFocusBeams: AssetFactory<FocusBeamsProps> = (props, look) => {
  const group = new THREE.Group();
  group.name = 'l7-focus-beams';
  const oneMat = ribbonMaterial('focus-beams:one', { level: look.emissive.neon, alpha: BEAM.one.alpha, soft: BEAM.one.soft });
  const nearMat = ribbonMaterial('focus-beams:near', { level: look.emissive.glow, alpha: BEAM.near.alpha, soft: BEAM.near.soft });
  const one = ribbonMesh('one-hop beams', oneMat, look.layers.bloom);
  const near = ribbonMesh('two-hop beams', nearMat, look.layers.bloom);
  near.mesh.renderOrder = 1;
  one.mesh.renderOrder = 2;
  group.add(near.mesh, one.mesh);

  const setTheme = (theme: Theme) => {
    oneMat.uniforms.uColour.value.copy(look.colour(theme, 'beamOne'));
    nearMat.uniforms.uColour.value.copy(look.colour(theme, 'beamNear'));
  };
  setTheme(props.theme);

  let lastFocus: string | null = null, lastNodes: Nodes | null = null;
  let hood: Neighbourhood = { one: [], near: [] };
  let grow = 1, clock = 0, reduced = false;

  const strands = (pairs: Pair[], nodes: Nodes, width: number): Strand[] => pairs.flatMap(([a, b], k) => {
    const pa = props.worldOf(a, nodes), pb = props.worldOf(b, nodes);
    return pa && pb ? [{ points: arcPath(pa, pb, { halfWidth: width / 2 }), width, seed: (k * 0.381966) % 1 }] : [];
  });

  function update(dt: number, state: AssetState) {
    reduced = state.reduced;
    const focus = state.focus ?? '';
    const nodes = state.nodes ?? props.nodes;
    if (focus !== lastFocus || nodes !== lastNodes) {
      if (focus !== lastFocus) grow = lastFocus === null ? 1 : 0;
      lastFocus = focus;
      lastNodes = nodes;
      hood = focus ? props.neighbourhood(focus) : { one: [], near: [] };
      one.set(strands(hood.one, nodes, BEAM.one.width));
      near.set(strands(hood.near, nodes, BEAM.near.width));
    }
    grow = approach(grow, 1, dt, GROW_RATE, reduced);
    if (!reduced) clock += dt;
    for (const m of [oneMat, nearMat]) {
      m.uniforms.uTime.value = reduced ? 0 : clock;
      m.uniforms.uPulse.value = reduced ? 0 : 1;
      m.uniforms.uGrow.value = grow;
    }
  }

  const strength = (m: typeof oneMat) => m.uniforms.uLevel.value * m.uniforms.uAlpha.value;
  group.userData.probe = () => ({
    focus: lastFocus ?? '',
    one: hood.one.map((p) => [...p]),
    near: hood.near.map((p) => [...p]),
    shown: { one: one.mesh.visible, near: near.mesh.visible },
    width: { one: BEAM.one.width, near: BEAM.near.width },
    level: { one: strength(oneMat), near: strength(nearMat) },
    pulse: oneMat.uniforms.uPulse.value + nearMat.uniforms.uPulse.value,
    time: oneMat.uniforms.uTime.value,
    grow,
    reduced,
  });

  return {
    group,
    update,
    setTheme,
    dispose() {
      group.clear();
      one.dispose();
      near.dispose();
      oneMat.dispose();
      nearMat.dispose();
    },
  };
};
