/**
 * L7.1 serve-arcs: the existing serve edges (an implemented tool to each need it serves) as thin
 * violet laser arcs rising over the disc, as galaxy.js draws its base edges. Every arc is one strand
 * of one ribbon mesh: one draw call. A faint shimmer flows along the arcs (off under reduced motion).
 * Under focus the arcs dim, as the original dims its base edges (0.13 to 0.05 opacity).
 *
 * The arcs follow the frame's scene nodes: a tool that becomes implemented gains its arcs, and an
 * implemented star stands at its raised height, so its arcs start there. `group.userData.probe()`
 * reports what is drawn, for tests.
 */
import * as THREE from 'three';
import type { AssetFactory, AssetProps, AssetState, NodeState, Theme } from '../../contract.ts';
import type { Vec3 } from '../../layout/index.ts';
import { approach, arcPath, ribbonMaterial, ribbonMesh } from './ribbon.ts';

export type Nodes = Record<string, NodeState>;

export interface ServeArcsProps extends AssetProps {
  /** The serve edges to draw for a scene state: [tool, need] pairs (meta context serveEdges). */
  pairs: (nodes: Nodes) => [string, string][];
  /** An element's world position in a scene state (meta context worldOf). */
  worldOf: (id: string, nodes: Nodes) => Vec3 | null;
  /** The scene nodes used when the frame's state names none (the asset page). */
  nodes: Nodes;
}

/** Full width of an arc, world units: a thin laser line. */
export const SERVE_WIDTH = 0.006;
/** Opacity at rest, and under focus: the original's ratio (0.13 to 0.05). */
export const SERVE_ALPHA = { rest: 0.55, focus: 0.55 * (0.05 / 0.13) } as const;
const DIM_RATE = 4; // per second

export const createServeArcs: AssetFactory<ServeArcsProps> = (props, look) => {
  const group = new THREE.Group();
  group.name = 'l7-serve-arcs';
  const material = ribbonMaterial('serve-arcs', { level: look.emissive.glow, alpha: SERVE_ALPHA.rest, soft: 1.2 });
  const ribbon = ribbonMesh('serve-arcs', material, look.layers.bloom);
  group.add(ribbon.mesh);
  const u = material.uniforms;

  const setTheme = (theme: Theme) => u.uColour.value.copy(look.colour(theme, 'serveArc'));
  setTheme(props.theme);

  let lastNodes: Nodes | null = null, pairs: [string, string][] = [];
  let dim = -1, clock = 0, reduced = false;

  function update(dt: number, state: AssetState) {
    reduced = state.reduced;
    const nodes = state.nodes ?? props.nodes;
    if (nodes !== lastNodes) {
      lastNodes = nodes;
      pairs = props.pairs(nodes);
      ribbon.set(pairs.flatMap(([a, b]) => {
        const pa = props.worldOf(a, nodes), pb = props.worldOf(b, nodes);
        return pa && pb ? [{ points: arcPath(pa, pb, { halfWidth: SERVE_WIDTH / 2 }), width: SERVE_WIDTH }] : [];
      }));
    }
    const target = state.focus ? 1 : 0;
    dim = approach(dim, target, dt, DIM_RATE, reduced || dim < 0);
    u.uAlpha.value = SERVE_ALPHA.rest + (SERVE_ALPHA.focus - SERVE_ALPHA.rest) * dim;
    u.uLitAlpha.value = u.uAlpha.value;
    if (!reduced) clock += dt;
    u.uTime.value = reduced ? 0 : clock;
    u.uFlow.value = reduced ? 0 : 1;
  }

  group.userData.probe = () => ({
    arcs: pairs.length,
    alpha: u.uAlpha.value,
    dimmed: dim >= 1,
    flow: u.uFlow.value,
    pulse: u.uPulse.value,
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
