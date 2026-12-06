/**
 * L7.1 serve-arcs, v2 (spec revision 3, D2 and D11; ticket 38). Pure three.js, no DOM.
 *
 * At rest nothing is drawn (owner ruling; the S0 drawing of L7.1 is null). The serve edges (an
 * implemented tool to each need it serves) are drawn only for the hovered or focused element: a
 * tool's own, a need's serving tools', a cluster's member tools' (arcs.ts `servedArcsOf`).
 *
 * `[designed: 38]` (src/look/assets/l7-serve-arcs.ts): every arc is a 1 px vector line in
 * `need.wire`, rising lower over the disc than the focus beams; all of them are ONE line object of
 * `look.lines` (kit/arc-line.ts): two calls when shown, none at rest. A new set draws out from each tool
 * over about 0.45 s; at once under reduced motion. No flow and no pulse.
 *
 * The arcs follow the frame's scene nodes: a tool that becomes implemented gains its arcs.
 * `group.userData.probe()` reports what is drawn, for tests.
 */
import * as THREE from 'three';
import type { AssetFactory, AssetProps, AssetState, NodeState, Theme } from '../../contract.ts';
import type { Vec3 } from '../../layout/index.ts';
import type { LookAuthor, PeakSpec } from '../../look/index.ts';
import { valueOf } from '../../look/index.ts';
import own from '../../look/assets/l7-serve-arcs.ts';
import { createArcLine } from '../kit/arc-line.ts';
import { servedArcsOf, type Pair } from './arcs.ts';
import { approach } from './ribbon.ts';

export type Nodes = Record<string, NodeState>;

export interface ServeArcsProps extends AssetProps {
  /** The serve edges to draw for a scene state: [tool, need] pairs (meta context serveEdges). */
  pairs: (nodes: Nodes) => [string, string][];
  /** An element's world position in a scene state (meta context worldOf). */
  worldOf: (id: string, nodes: Nodes) => Vec3 | null;
  /** The scene nodes used when the frame's state names none (the asset page). */
  nodes: Nodes;
  /** A tool's cluster, so a hovered or focused cluster draws its member tools' arcs. */
  clusterOf?: (tool: string) => string | null;
}

const P = own.params;

export const createServeArcs: AssetFactory<ServeArcsProps> = (props, look) => {
  const group = new THREE.Group();
  group.name = 'l7-serve-arcs';
  const clusterOf = props.clusterOf ?? (() => null);
  const arcs = createArcLine('serve-arcs', group, look, {
    widthPx: valueOf(P.widthPx), alpha: valueOf(P.alpha), haloAlpha: valueOf(P.haloAlpha), dashed: false,
    segments: valueOf(P.segments), rise: { base: valueOf(P.rise.base), gain: valueOf(P.rise.gain) }, pulseGain: 0,
    haloScale: valueOf(P.haloScale), filterPx: valueOf(P.filterPx), encodedAlphaPower: valueOf(P.encodedAlphaPower),
    layer: look.layers.base, renderOrder: valueOf(P.renderOrder),
  });

  let painted: Theme = props.theme;
  const setTheme = (theme: Theme) => {
    painted = theme;
    arcs.setColour(look.colour(theme, own.colours.arc));
  };
  setTheme(props.theme);

  let lastNodes: Nodes | null = null, lastKey = '\u0000';
  let drawn: Pair[] = [], all: Pair[] = [];
  let grow = 1, reduced = false;

  function update(dt: number, state: AssetState) {
    reduced = state.reduced;
    const nodes = state.nodes ?? props.nodes;
    const key = `${state.focus ?? ''}|${state.hover ?? ''}`;
    if (nodes !== lastNodes || key !== lastKey) {
      if (nodes !== lastNodes) all = props.pairs(nodes);
      const next = servedArcsOf(all, [state.focus, state.hover], clusterOf);
      const changed = JSON.stringify(next) !== JSON.stringify(drawn);
      lastNodes = nodes;
      lastKey = key;
      if (changed) {
        // a new set draws out; the first frame of the asset (or of an empty set) has nothing to draw out from
        if (next.length && drawn.length === 0) grow = 0;
        drawn = next;
        arcs.set(drawn.flatMap(([a, b]) => {
          const pa = props.worldOf(a, nodes), pb = props.worldOf(b, nodes);
          return pa && pb ? [{ a: pa, b: pb }] : [];
        }));
      }
    }
    grow = approach(grow, 1, dt, valueOf(P.growRate), reduced);
    arcs.paint(grow, 0, 0);
  }

  group.userData.probe = () => ({
    arcs: arcs.count(),
    pairs: drawn.map((p) => [...p]),
    shown: arcs.shown(),
    widthPx: valueOf(P.widthPx),
    alpha: valueOf(P.alpha),
    grow,
    flow: 0,
    pulse: 0,
    time: 0,
    reduced,
  });

  const peak: PeakSpec = { role: 'serve arc', colour: own.colours.arc, emission: 1, alpha: valueOf(P.alpha) };
  look.report.attach(group, (): LookAuthor => ({
    family: own.family,
    theme: painted,
    colours: own.colours,
    linePath: 'fat',
    peak,
    states: { serveArc: peak },
    facts: {
      kit: 'look.lines',
      atRest: 'nothing drawn',
      widthPx: valueOf(P.widthPx),
      haloAlpha: valueOf(P.haloAlpha),
      arcs: arcs.count(),
    },
  }));

  return {
    group,
    update,
    setTheme,
    dispose() {
      arcs.dispose();
      group.clear();
    },
  };
};
