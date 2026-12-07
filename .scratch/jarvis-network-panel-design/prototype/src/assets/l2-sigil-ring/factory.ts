/**
 * L2.3 sigil-ring v3, the block dial (spec revision 3, D9, ruling R1; ticket 34): the direction
 * frame's `blockDial` drawing ported. At r 462 (sigilRing) one bar per tier wedge, none for the
 * notes wedge: voxel blocks 0.05 apart by 1.35 × their size along the arc. A tier's implemented share
 * lights the first `litCount` blocks (R1's log scale, at least one when any tool is implemented):
 * dial.lit, full size, raised to 0.35 of their size; the rest dial.off at 0.8 size. The last lit
 * block of each bar is outlined in dial.edge. (voxel.lit, bar.off and tile.hot until the owner's
 * recolour of 2026-12-07, v5.)
 *
 * Bloom (v5): the blocks' mesh is on the bloom layer as a partial member. Its
 * `userData.bloomSource(on)` swaps the instance colours for the source pass: each lit block dial.lit
 * times `bloomEmission` (the tier light's gain too), each unlit block (recolour 2, black before) its rest
 * dial.off times `offBloomEmission`, so it glows softly, clearly dimmer than the lit blocks;
 * after the pass the screen's colours are back. The swap exchanges two instance colour attributes,
 * each uploaded once when it changes.
 *
 * The counts follow the scene state: the panel's nodes (mock or day 1) when it passes them, else the
 * mock data's implemented tools (`implemented`). A change of counts rebuilds the bars in place.
 *
 * [designed: 34] A hovered or focused tier (states.ts: the same four looks as v2, and the legend's
 * Tier entry) lights its bar: its lit blocks brighten, its unlit blocks lift
 * toward dial.lift and its outline brightens, eased over L2.1's settle time, instant under reduced
 * motion. A dimmed tier stays at rest. No motion of its own.
 *
 * Draws: every block in one instanced call (the kit's voxels), the outlines in one vector line (two).
 * Picking keeps v2's target: "sigil-ring:glyphs", two never-rendered instances a tier (T0, T0, T1,
 * T1, ...), now the two halves of the tier's bar. Its numbers are in src/look/assets/l2-sigil-ring.ts.
 */
import * as THREE from 'three';
import type { AssetFactory, AssetProps, AssetState, Theme } from '../../contract.ts';
import { polar, RADII, type Sigil, type Wedge } from '../../layout/index.ts';
import type { LookAuthor } from '../../look/index.ts';
import own from '../../look/assets/l2-sigil-ring.ts';
import { valueOf } from '../../look/param.ts';
import { voxels, voxelMatrix, type Voxel } from '../kit/voxel.ts';
import { approach, tierLight, TIER_SETTLE_S, wedgeLook } from '../l2-tier-plate/states.ts';
import { settleWatch } from '../kit/settle.ts';
import { dialAngles, implementedOf, litCount, tierTally } from './dial.ts';
import { GroupOutline } from './outline.ts';

export interface SigilRingProps extends AssetProps {
  /** One per tier (sigilRing()): the pick targets, two a tier, as v2's numeral and sign. */
  sigils: readonly Sigil[];
  /** The tier wedges and the notes wedge, as galaxyLayout() gives them. */
  wedges: readonly Wedge[];
  /** Every tool and its tier: what each bar counts. */
  tools: readonly { id: string; tier: string }[];
  /** The tools implemented when the frame passes no nodes (the mock data's). */
  implemented: readonly string[];
}

const P = own.params;

export const createSigilRing: AssetFactory<SigilRingProps> = (props, look) => {
  const group = new THREE.Group();
  group.name = 'l2-sigil-ring';
  let theme: Theme = props.theme;
  const size = valueOf(P.block), litRise = valueOf(P.litRise), offRise = valueOf(P.offRise), offScale = valueOf(P.offScale);
  const litGain = valueOf(P.litGain), offLift = valueOf(P.offLift), outlineGain = valueOf(P.outlineGain);
  const r = RADII.sigilRing;
  const tiers = props.wedges.filter((w) => !w.notes);
  const ids = props.wedges.map((w) => w.id);
  const fallback = new Set(props.implemented);

  // ---- the bars: every block of every tier, one instanced mesh ----
  const bars = tiers.map((w) => ({ w, angles: dialAngles(w.a0, w.a1, r, size, valueOf(P.pitch)), lit: 0, done: 0, total: 0, light: 0 }));
  const blocks: { bar: (typeof bars)[number]; k: number; a: number }[] = bars.flatMap((bar) => bar.angles.map((a, k) => ({ bar, k, a })));
  const set = voxels('sigil-ring:dial-blocks', blocks.map((b) => ({ at: polar(b.a, r, 0), size, colour: 0, yaw: -b.a })));
  set.mesh.layers.set(look.layers.base);
  // the lit blocks glow (the owner's recolour): a partial bloom member, whose source colours are their own attribute
  const bloomEmission = valueOf(P.bloomEmission), offBloomEmission = valueOf(P.offBloomEmission);
  const screenColours = set.mesh.instanceColor!;
  const sourceColours = new THREE.InstancedBufferAttribute(new Float32Array(screenColours.array.length), 3);
  set.mesh.layers.enable(look.layers.bloom);
  set.mesh.userData.bloomSource = (on: boolean) => { set.mesh.instanceColor = on ? sourceColours : screenColours; };
  const outline = new GroupOutline(look, 'sigil-ring:outline', { widthPx: valueOf(P.outline.widthPx), alpha: valueOf(P.outline.alpha), haloAlpha: valueOf(P.outline.haloAlpha),
    haloScale: valueOf(P.haloScale), filterPx: valueOf(P.filterPx), encodedAlphaPower: valueOf(P.encodedAlphaPower) }, false);
  group.add(set.mesh, outline.holder);

  const voxelOf = (b: (typeof blocks)[number]): Voxel => {
    const on = b.k < b.bar.lit;
    const [x, , z] = polar(b.a, r, 0);
    return { at: [x, on ? size * litRise : size * offRise, z], size: on ? size : size * offScale, colour: 0, yaw: -b.a };
  };
  const m = new THREE.Matrix4(), c = new THREE.Color(), off = new THREE.Color(), offLit = new THREE.Color(), lit = new THREE.Color();
  const placeAll = () => {
    blocks.forEach((b, i) => set.mesh.setMatrixAt(i, voxelMatrix(voxelOf(b), m)));
    set.mesh.instanceMatrix.needsUpdate = true;
    outline.set(blocks.filter((b) => b.k === b.bar.lit - 1).map((b) => ({ group: b.bar.w.id, voxel: voxelOf(b) })));
  };
  const paint = (only?: (typeof bars)[number]) => {
    lit.copy(look.colour(theme, own.colours.lit));
    off.copy(look.colour(theme, own.colours.off));
    offLit.copy(look.colour(theme, own.colours.offLit));
    blocks.forEach((b, i) => {
      if (only && b.bar !== only) return;
      const light = b.bar.light;
      const on = b.k < b.bar.lit;
      if (on) c.copy(lit).multiplyScalar(1 + light * (litGain - 1));
      else c.copy(off).lerp(offLit, light * offLift);
      c.toArray(screenColours.array, i * 3);
      // recolour 2: an unlit block glows too, from its rest colour at its own (dimmer) emission
      if (on) c.multiplyScalar(bloomEmission).toArray(sourceColours.array, i * 3);
      else c.copy(off).multiplyScalar(offBloomEmission).toArray(sourceColours.array, i * 3);
    });
    screenColours.needsUpdate = true;
    sourceColours.needsUpdate = true;
  };

  // ---- the counts: R1, from the frame's nodes or the mock data ----
  let seen: { nodes: unknown } | null = null;
  const count = (nodes: AssetState['nodes']) => {
    if (seen && seen.nodes === nodes) return;
    seen = { nodes };
    const tally = tierTally(props.tools, implementedOf(nodes, props.tools, fallback));
    let changed = false;
    for (const bar of bars) {
      const t = tally.get(bar.w.id) ?? { total: 0, done: 0 };
      const next = litCount(bar.angles.length, t.done, t.total);
      bar.done = t.done;
      bar.total = t.total;
      if (next !== bar.lit) { bar.lit = next; changed = true; }
    }
    if (changed || !outline.line) { placeAll(); paint(); }
  };
  count(undefined);

  // ---- the pick: two never-rendered quads a tier, the halves of its bar ----
  const pickGeometry = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const pickMaterial = new THREE.MeshBasicMaterial({ name: 'sigil-ring:glyphs', visible: false, side: THREE.DoubleSide, transparent: true, opacity: 0, depthWrite: false });
  const pickIds = props.sigils.flatMap((s) => [s.tier, s.tier]);
  const pick = new THREE.InstancedMesh(pickGeometry, pickMaterial, pickIds.length);
  pick.name = 'sigil-ring:glyphs';
  props.sigils.forEach((s, i) => {
    const w = props.wedges.find((each) => each.id === s.tier)!;
    const mid = (w.a0 + w.a1) / 2;
    [s.numeralAt.a, s.zodiacAt.a].forEach((a, j) => {
      const [h0, h1] = a < mid ? [w.a0, mid] : [mid, w.a1];
      const centre = (h0 + h1) / 2, length = (h1 - h0) * r * 0.01;
      const [x, , z] = polar(centre, r, 0);
      m.compose(new THREE.Vector3(x, 0.001, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -centre), new THREE.Vector3(length, 1, P.pickDepth.value));
      pick.setMatrixAt(i * 2 + j, m);
    });
  });
  pick.instanceMatrix.needsUpdate = true;
  pick.userData.ids = pickIds;
  pick.computeBoundingSphere();
  group.add(pick);

  const setTheme = (next: Theme) => {
    theme = next;
    paint();
    outline.setColour(look.colour(theme, own.colours.outline), valueOf(P.outlineEmission));
  };
  setTheme(theme);

  // ---- the test hook and the look report ----
  group.userData.state = () => ({
    bars: Object.fromEntries(bars.map((b) => [b.w.id, { blocks: b.angles.length, lit: b.lit, done: b.done, total: b.total, light: b.light }])),
    outlined: outline.segments / 12,
  });
  group.userData.probe = () => ({ bars: bars.length, blocks: blocks.length, lit: bars.reduce((n, b) => n + b.lit, 0), picks: pickIds.length });
  const litMark = (light: number) => ({ role: 'lit block', colour: own.colours.lit, emission: 1 + light * (litGain - 1), alpha: 1 });
  look.report.attach(group, (): LookAuthor => {
    const most = Math.max(0, ...bars.map((b) => b.light));
    return {
      family: own.family,
      alsoFamily: own.alsoFamily,
      theme,
      colours: own.colours,
      peak: litMark(most),
      states: {
        rest: litMark(0),
        off: { role: 'unlit block', colour: own.colours.off, emission: 1, alpha: 1 },
        outline: { role: 'last lit block outline', colour: own.colours.outline, emission: valueOf(P.outlineEmission), alpha: valueOf(P.outline.alpha) },
        hover: litMark(tierLight('hover')),
        focused: litMark(1),
      },
      facts: {
        kit: 'voxel',
        bars: bars.length,
        blocks: blocks.length,
        lit: bars.reduce((n, b) => n + b.lit, 0),
        litScale: 'R1 log',
        outlined: outline.segments / 12,
        bloom: set.mesh.layers.isEnabled(look.layers.bloom),
        bloomEmission,
        offBloomEmission,
        lightMost: most,
      },
    };
  });

  // The tier light eases in full motion: while it settles the asset asks the panel for frames (the kit's settle watch).
  const settle = settleWatch();

  return {
    group,
    busy: settle.busy,
    pick: [pick],
    update(dt: number, state: AssetState) {
      count(state.nodes);
      settle.begin();
      for (const bar of bars) {
        const target = tierLight(wedgeLook(bar.w.id, state, ids));
        const next = settle.track(approach(bar.light, target, dt, TIER_SETTLE_S, state.reduced), target);
        if (next === bar.light) continue;
        bar.light = next;
        paint(bar);
        outline.setLevel(bar.w.id, 1 + next * (outlineGain - 1));
      }
    },
    setTheme,
    dispose() {
      group.clear();
      set.dispose();
      outline.dispose();
      pickGeometry.dispose();
      pickMaterial.dispose();
      pick.dispose();
    },
  };
};
