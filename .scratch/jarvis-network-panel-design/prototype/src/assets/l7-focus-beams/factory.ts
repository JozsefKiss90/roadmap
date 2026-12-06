/**
 * L7.2 focus-beams, v2 (spec revision 3, D11; ticket 38): the one-hop and two-hop neighbourhood of a
 * focus (app.js sceneState's `one` and `near`, today's rules [G]), drawn as vector lines of
 * `look.lines` over the disc. Two colour groups, two line objects (kit/arc-line.ts):
 *
 * - one-hop: the focus to each neighbour, in `tile.hot`, W 1.25, solid, with a faint halo;
 * - two-hop: each neighbour to its own neighbours, in `crystal.edge`, W 1, dimmer, dashed, no halo.
 *
 * So the two read apart without colour `[designed: 38]`. No purple (D11). Today's timing [G]: light
 * pulses travel along every beam away from the focus, and on a new focus the beams draw out from it.
 * Under reduced motion there are no pulses and the beams are drawn at once. With no focus, or a tier
 * focused (as in the original), nothing is drawn and no call is made. `group.userData.probe()`
 * reports the pairs drawn and the two levels, for tests. Its numbers are in
 * src/look/assets/l7-focus-beams.ts.
 */
import * as THREE from 'three';
import type { AssetFactory, AssetProps, AssetState, Theme } from '../../contract.ts';
import type { Vec3 } from '../../layout/index.ts';
import type { LookAuthor, PeakSpec } from '../../look/index.ts';
import { valueOf } from '../../look/index.ts';
import own from '../../look/assets/l7-focus-beams.ts';
import { createArcLine } from '../kit/arc-line.ts';
import { approach } from '../l7-serve-arcs/ribbon.ts';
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

const P = own.params;
/** Each hop's line: width (CSS px), alpha and halo alpha, from the look file. */
export const BEAM = {
  one: { widthPx: valueOf(P.one.widthPx), alpha: valueOf(P.one.alpha), haloAlpha: valueOf(P.one.haloAlpha), dashed: false },
  near: { widthPx: valueOf(P.near.widthPx), alpha: valueOf(P.near.alpha), haloAlpha: valueOf(P.near.haloAlpha), dashed: true },
} as const;

export const createFocusBeams: AssetFactory<FocusBeamsProps> = (props, look) => {
  const group = new THREE.Group();
  group.name = 'l7-focus-beams';
  const shared = {
    segments: valueOf(P.segments), rise: { base: valueOf(P.rise.base), gain: valueOf(P.rise.gain) }, pulseGain: valueOf(P.pulseGain),
    pulseShape: { span: valueOf(P.pulse.span), speed: valueOf(P.pulse.speed), riseFrom: valueOf(P.pulse.riseFrom), peak: valueOf(P.pulse.peak) },
    haloScale: valueOf(P.haloScale), filterPx: valueOf(P.filterPx), encodedAlphaPower: valueOf(P.encodedAlphaPower), layer: look.layers.base,
  };
  const near = createArcLine('two-hop beams', group, look, { ...shared, ...BEAM.near, renderOrder: valueOf(P.renderOrder.near) });
  const one = createArcLine('one-hop beams', group, look, { ...shared, ...BEAM.one, renderOrder: valueOf(P.renderOrder.one) });

  let painted: Theme = props.theme;
  const setTheme = (theme: Theme) => {
    painted = theme;
    one.setColour(look.colour(theme, own.colours.one));
    near.setColour(look.colour(theme, own.colours.near));
  };
  setTheme(props.theme);

  let lastFocus: string | null = null, lastNodes: Nodes | null = null;
  let hood: Neighbourhood = { one: [], near: [] };
  let grow = 1, clock = 0, reduced = false;

  const ends = (pairs: Pair[], nodes: Nodes) => pairs.flatMap(([a, b]) => {
    const pa = props.worldOf(a, nodes), pb = props.worldOf(b, nodes);
    return pa && pb ? [{ a: pa, b: pb }] : [];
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
      one.set(ends(hood.one, nodes));
      near.set(ends(hood.near, nodes));
    }
    grow = approach(grow, 1, dt, valueOf(P.growRate), reduced);
    if (!reduced) clock += dt;
    const pulse = reduced ? 0 : 1, time = reduced ? 0 : clock;
    one.paint(grow, time, pulse);
    near.paint(grow, time, pulse);
  }

  const peakOf = (role: string, colour: string, alpha: number): PeakSpec => ({ role, colour: colour as PeakSpec['colour'], emission: 1, alpha });
  const onePeak = peakOf('one-hop beam', own.colours.one, BEAM.one.alpha), nearPeak = peakOf('two-hop beam', own.colours.near, BEAM.near.alpha);
  group.userData.probe = () => ({
    focus: lastFocus ?? '',
    one: hood.one.map((p) => [...p]),
    near: hood.near.map((p) => [...p]),
    shown: { one: one.shown(), near: near.shown() },
    width: { one: BEAM.one.widthPx, near: BEAM.near.widthPx },
    dashed: { one: BEAM.one.dashed, near: BEAM.near.dashed },
    halo: { one: BEAM.one.haloAlpha, near: BEAM.near.haloAlpha },
    level: { one: look.index(onePeak, painted), near: look.index(nearPeak, painted) },
    pulse: reduced ? 0 : 1,
    time: reduced ? 0 : clock,
    grow,
    reduced,
  });

  look.report.attach(group, (): LookAuthor => ({
    family: own.family,
    theme: painted,
    colours: own.colours,
    linePath: 'fat',
    peak: onePeak,
    states: { oneHop: onePeak, twoHop: nearPeak },
    facts: {
      kit: 'look.lines',
      atRest: 'nothing drawn',
      oneWidthPx: BEAM.one.widthPx,
      nearWidthPx: BEAM.near.widthPx,
      nearDashed: true,
    },
  }));

  return {
    group,
    update,
    setTheme,
    dispose() {
      one.dispose();
      near.dispose();
      group.clear();
    },
  };
};
