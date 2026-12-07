/**
 * L5.2 need-glyph. Pure three.js, no React.
 *
 * Spec revision 3 (ticket 37) ports the direction frame's `needWires` (src/direction-s0/drawings.ts at 34c04d6, removed by ticket 40):
 * every need is a wire octahedron (form.ts), in `need.vivid` since the owner's recolour (2026-12-07,
 * v4; `need.wire` before), and every need's wire is ONE line object
 * of `look.lines` (one colour group: two draw calls, the cores and the halo). The segments' places
 * and styles are written into that one geometry as the state changes.
 *
 * The served state `[designed: 37]` (src/look/assets/l5-need-glyph.ts): a served need is the frame's
 * wire with a faint halo and a core of three axes that grows from its centre over FILL_S as it
 * becomes served (and drains twice as fast when it no longer is; instant under reduced motion); an
 * unserved need is the hollow wire alone, dimmer. A need's status comes from the frame's scene state
 * (`nodes[id].status`, 1 when an implemented tool serves it); without one, from its place's `served`.
 *
 * States: unserved, filling, served, hover, focused, dimmed. Hover and focus grow the octahedron and
 * lift its wire. The live legend (ticket 16, legend-match.ts): the Need entry hovered lights every
 * need; another entry hovered recedes them, and another kind isolated dims them. The reveal (L9.3)
 * grows each need in as before.
 *
 * Every need sits at its layout place at NEED_Y plus its y-spread, never more. Picking: an instanced
 * octahedron per need that is never drawn (`visible` false; the raycaster does not read it), whose
 * `userData.ids` names the instances. `group.userData.probe()` reports what is drawn, read back from
 * the line's own buffers.
 *
 * Bloom (v4, the owner's recolour): the wire's cores and halo are on the bloom layer. Their
 * `userData.bloomSource(on)` raises the emission to `bloomEmission` for the bloom source pass only
 * (src/effects/l9-selective-bloom/effect.ts) and hands the screen's `emission` back after it.
 */
import * as THREE from 'three';
import type { InterleavedBufferAttribute } from 'three';
import type { AssetFactory, AssetProps, AssetState, Theme } from '../../contract.ts';
import { NEED_Y, polar, type Vec3 } from '../../layout/index.ts';
import { legendLook, legendRecorder } from '../../legend-match.ts';
import { ignition, type RevealState } from '../../effects/l9-reveal-sequence/timeline.ts';
import { valueOf } from '../../look/index.ts';
import type { LookAuthor, PeakSpec, SegmentStyle } from '../../look/index.ts';
import own from '../../look/assets/l5-need-glyph.ts';
import { reveal } from '../kit/reveal.ts';
import { FILL_S, needCoreSegments, needStyle, octahedronSegments, type Segment } from './form.ts';

/** One need on the disc: its layout angle and radius and its y-spread; `served` when no scene state says. */
export interface NeedPlace { id: string; a: number; r: number; spread: number; served?: boolean }

export interface NeedGlyphProps extends AssetProps {
  needs: NeedPlace[];
  /** Seconds: drains and refills every served need on this period (an asset-page demo of the fill). */
  replayFill?: number;
}

/** What is drawn for one need, read back from the buffers. */
export interface DrawnNeed {
  id: string;
  /** Whether it is served now (the fill's target). */
  served: boolean;
  /** How far the served state has come, 0 unserved to 1 served. */
  fill: number;
  at: Vec3;
  /** Drawn size over the resting size (0 when not shown). */
  scale: number;
  /** The wire's alpha, its halo's alpha and the core's alpha as drawn. */
  alpha: number;
  haloAlpha: number;
  coreAlpha: number;
  /** The legend's share of every alpha: 1, or below it when receded or dimmed. */
  opacity: number;
  dimmed: boolean;
}

const L = own.params;
const HALF = valueOf(L.halfSize), HALF_H = valueOf(L.halfHeight), REACH = valueOf(L.coreReach);
const HIGHLIGHT = valueOf(L.highlight);
/** Segments a need: the octahedron's 12 edges, then the core's three axes. */
const WIRE = 12, CORE = 3, PER = WIRE + CORE;


export const createNeedGlyph: AssetFactory<NeedGlyphProps> = (props, look) => {
  const group = new THREE.Group();
  group.name = 'l5-need-glyph';
  const needs = props.needs;
  const n = needs.length;
  const ids = needs.map((x) => x.id);
  const indexOf = new Map(ids.map((id, i) => [id, i]));
  const home = needs.map((need) => polar(need.a, need.r, NEED_Y + need.spread));

  // ---------- the wire: one line object for every need ----------
  const hiddenStyle: SegmentStyle = { widthPx: valueOf(L.widthPx), alpha: 0, haloAlpha: 0, capped: false };
  const count = Math.max(n, 1) * PER;
  const line = look.lines.create({
    name: 'need-glyph', coreName: 'wires', haloName: 'glow',
    positions: new Array(count * 6).fill(0),
    // the peak the line reports (and its material's linewidth) is the widest and brightest a need draws
    styles: Array.from({ length: count }, (_, i) => (i === 0 ? { widthPx: valueOf(L.widthPx), alpha: valueOf(L.onAlpha), haloAlpha: valueOf(L.onHaloAlpha), capped: false } : hiddenStyle)),
    haloScale: valueOf(L.haloScale), filterPx: valueOf(L.filterPx), encodedAlphaPower: valueOf(L.encodedAlphaPower),
    layer: 0,
  });
  line.core.frustumCulled = false;
  line.halo.frustumCulled = false;
  const EMISSION = valueOf(L.emission), BLOOM_EMISSION = valueOf(L.bloomEmission);
  let wire = look.colour(props.theme, own.colours.wire);
  // the wire glows (the owner's recolour): on the bloom layer, drawn brighter into the bloom source alone
  const bloomSource = (on: boolean) => line.setColour(wire, on ? BLOOM_EMISSION : EMISSION);
  for (const o of [line.core, line.halo]) { o.layers.enable(look.layers.bloom); o.userData.bloomSource = bloomSource; }
  group.add(line.core, line.halo);
  const start = line.geometry.getAttribute('instanceStart') as InterleavedBufferAttribute;
  const positions = start.data.array as Float32Array;
  const styleAttribute = line.geometry.getAttribute('instanceStyle') as THREE.InstancedBufferAttribute;
  const styles = styleAttribute.array as Float32Array;

  // ---------- picking: an instanced octahedron per need, never drawn ----------
  const pickGeometry = new THREE.OctahedronGeometry(1).scale(HALF, HALF_H, HALF);
  const pickMaterial = new THREE.MeshBasicMaterial({ name: 'need-glyph:pick' });
  const pickMesh = new THREE.InstancedMesh(pickGeometry, pickMaterial, Math.max(n, 1));
  pickMesh.name = 'need-glyph:needs'; // the pick target's name, as the anchor baseline holds it (AC-1)
  pickMesh.count = n;
  pickMesh.visible = false;
  pickMesh.frustumCulled = false;
  pickMesh.userData.ids = ids;
  group.add(pickMesh);

  let painted: Theme = props.theme;
  const setTheme = (theme: Theme) => {
    painted = theme;
    wire = look.colour(theme, own.colours.wire);
    line.setColour(wire, EMISSION);
  };
  setTheme(props.theme);

  const fill = new Float32Array(n).fill(-1); // -1 before the first frame
  const target = new Uint8Array(n);
  const dimmed = new Uint8Array(n);
  const share = new Float32Array(n).fill(1);
  const drawn = Array.from({ length: n }, () => ({ alpha: 0, haloAlpha: 0, coreAlpha: 0 }));
  let replayClock = 0;
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3();
  const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
  const legend = legendRecorder();

  const write = (index: number, seg: Segment, widthPx: number, alpha: number, haloAlpha: number) => {
    const o = index * 6;
    positions.set([seg[0][0], seg[0][1], seg[0][2], seg[1][0], seg[1][1], seg[1][2]], o);
    styles.set([widthPx, alpha, haloAlpha, 0], index * 4);
  };

  function update(dt: number, state: AssetState) {
    const reduced = state.reduced;
    const nodes = state.nodes ?? {};
    let replay = false;
    if (props.replayFill && !reduced) {
      replayClock += dt;
      if (replayClock >= props.replayFill) { replayClock = 0; replay = true; }
    }
    legend.begin();
    for (let i = 0; i < n; i++) {
      const need = needs[i]!;
      const node = nodes[need.id];
      const want = node ? (node.status === 1 ? 1 : 0) : need.served ? 1 : 0;
      target[i] = want;
      if (replay && want === 1) fill[i] = 0;
      if (fill[i]! < 0 || reduced) fill[i] = want;
      else if (fill[i]! < want) fill[i] = Math.min(1, fill[i]! + dt / FILL_S);
      else if (fill[i]! > want) fill[i] = Math.max(0, fill[i]! - (2 * dt) / FILL_S);
      const revealK = ignition(state as RevealState, need.a, need.r); // the reveal (L9.3), as the tool star
      const legendView = legendLook(state, { id: need.id, kind: 'need', code: 'L5.2' });
      if (revealK > 0) legend.note(need.id, legendView);
      const on = state.hover === need.id || state.focus === need.id || legendView.lit;
      const level = legendView.level === 2 ? 2 : legendView.level === 1 ? 1 : 0;
      dimmed[i] = level > 0 ? 1 : 0;
      const k = revealK > 0 ? (on ? HIGHLIGHT : 1) * reveal(revealK, valueOf(L.revealFloor)) : 0;
      share[i] = level === 2 ? valueOf(L.dim) : level === 1 ? valueOf(L.recede) : 1;
      const style = needStyle(fill[i]!, on, level, L);
      const shown = k > 0 ? 1 : 0;
      drawn[i] = { alpha: style.alpha * shown, haloAlpha: style.haloAlpha * shown, coreAlpha: style.coreAlpha * shown };
      const at = home[i]!;
      octahedronSegments(at, HALF * k, HALF_H * k).forEach((seg, j) => write(i * PER + j, seg, style.widthPx, drawn[i]!.alpha, drawn[i]!.haloAlpha));
      needCoreSegments(at, HALF * k, HALF_H * k, fill[i]!, REACH).forEach((seg, j) => write(i * PER + WIRE + j, seg, style.widthPx, drawn[i]!.coreAlpha, 0));
      if (k > 0) pickMesh.setMatrixAt(i, m.compose(p.set(at[0], at[1], at[2]), q.identity(), s.setScalar(k)));
      else pickMesh.setMatrixAt(i, ZERO);
    }
    legend.end();
    start.data.needsUpdate = true;
    styleAttribute.needsUpdate = true;
    pickMesh.instanceMatrix.needsUpdate = true;
    pickMesh.boundingSphere = null;
  }

  /** What is drawn for one need, read back from the line's buffers. */
  function needOf(id: string): DrawnNeed | null {
    const i = indexOf.get(id);
    if (i === undefined) return null;
    // the centre is the midpoint of the vertical core axis; the scale is the equator's reach over the half-size
    const o = (i * PER) * 6; // the first ring edge starts at the +x corner
    const c = (i * PER + WIRE) * 6;
    const at: Vec3 = [(positions[c]! + positions[c + 3]!) / 2, (positions[c + 1]! + positions[c + 4]!) / 2, (positions[c + 2]! + positions[c + 5]!) / 2];
    const reach = Math.hypot(positions[o]! - at[0], positions[o + 1]! - at[1], positions[o + 2]! - at[2]);
    const wire = styles[i * PER * 4 + 1]!, halo = styles[i * PER * 4 + 2]!, core = styles[(i * PER + WIRE) * 4 + 1]!;
    return {
      id, served: target[i] === 1, fill: fill[i]!, at, scale: reach / HALF,
      alpha: wire, haloAlpha: halo, coreAlpha: core, opacity: share[i]!, dimmed: dimmed[i] === 1,
    };
  }
  group.userData.formOf = needOf;
  group.userData.probe = () => ({
    kind: 'need', count: n, calls: 2, size: HALF, base: NEED_Y,
    needs: ids.map((id) => needOf(id)!),
    legend: legend.report(),
  });

  // The look report: the wire is the need's brightest mark; a served one's once any need is served.
  const peakAt = (alpha: number): PeakSpec => ({ role: 'wire', colour: own.colours.wire, emission: EMISSION, alpha });
  const served = peakAt(valueOf(L.servedAlpha)), unserved = peakAt(valueOf(L.unservedAlpha));
  look.report.attach(group, (): LookAuthor => ({
    family: 'M05',
    theme: painted,
    colours: own.colours,
    linePath: 'fat',
    peak: target.some((each) => each === 1) ? served : unserved,
    states: { servedNeed: served, unservedNeed: unserved },
    facts: {
      kit: 'look.lines',
      widthPx: valueOf(L.widthPx),
      servedAlpha: valueOf(L.servedAlpha),
      unservedAlpha: valueOf(L.unservedAlpha),
      coreAlpha: valueOf(L.coreAlpha),
      bloom: line.core.layers.isEnabled(look.layers.bloom),
      bloomEmission: BLOOM_EMISSION,
      servedHighlighted: look.index(peakAt(valueOf(L.onAlpha))),
    },
  }));

  return {
    group,
    update,
    setTheme,
    pick: [pickMesh],
    dispose() {
      group.clear();
      line.dispose();
      pickGeometry.dispose();
      pickMaterial.dispose();
    },
  };
};
