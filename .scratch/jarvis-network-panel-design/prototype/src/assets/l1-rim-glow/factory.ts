/**
 * L1.4 rim-glow v4, re-roled as the rim tier stacks (spec revision 3, D2, D9, ruling R2; ticket 34):
 * the direction frame's `tierStacks` drawing ported. At r halos[0] + 10 on each tier's mid angle,
 * one 0.075 voxel.lit cube per implemented tool, stacked six high, then a second column, faces
 * yawed to the radius (stacks.ts); each cube outlined in voxel.edge at alpha 0.55.
 *
 * The counts follow the scene state: the panel's nodes (mock or day 1) when it passes them, else the
 * mock data's implemented tools (`implemented`). A change of counts rebuilds the stacks in place.
 *
 * [designed: 34] A hovered or focused tier (states.ts) lights its stack: its cubes brighten and
 * its outlines strengthen, eased over L2.1's settle time, instant under reduced
 * motion. A dimmed tier stays at rest. No motion of its own.
 *
 * Draws: every cube in one instanced call (the kit's voxels), the outlines in one vector line (two).
 * No pick target. Its numbers are in src/look/assets/l1-rim-glow.ts.
 */
import * as THREE from 'three';
import type { AssetFactory, AssetProps, AssetState, Theme } from '../../contract.ts';
import type { Wedge } from '../../layout/index.ts';
import type { LookAuthor } from '../../look/index.ts';
import own from '../../look/assets/l1-rim-glow.ts';
import { valueOf } from '../../look/param.ts';
import { voxels, voxelMatrix, type Voxel } from '../kit/voxel.ts';
import { implementedOf, tierTally } from '../l2-sigil-ring/dial.ts';
import { GroupOutline } from '../l2-sigil-ring/outline.ts';
import { approach, tierLight, TIER_SETTLE_S, wedgeLook } from '../l2-tier-plate/states.ts';
import { stackCubes, STACK_HEIGHT, STACK_R } from './stacks.ts';

export interface RimGlowProps extends AssetProps {
  /** The tier wedges and the notes wedge (the notes wedge has no stack). */
  wedges: readonly Pick<Wedge, 'id' | 'a0' | 'a1' | 'notes'>[];
  /** Every tool and its tier: what each stack counts. */
  tools: readonly { id: string; tier: string }[];
  /** The tools implemented when the frame passes no nodes (the mock data's). */
  implemented: readonly string[];
}

const P = own.params;
const HIDDEN = new THREE.Matrix4().makeScale(0, 0, 0);

export const createRimGlow: AssetFactory<RimGlowProps> = (props, look) => {
  const group = new THREE.Group();
  group.name = 'l1-rim-glow';
  let theme: Theme = props.theme;
  const size = valueOf(P.cube), litGain = valueOf(P.litGain), outlineGain = valueOf(P.outlineGain);
  const ids = props.wedges.map((w) => w.id);
  const fallback = new Set(props.implemented);
  const capacity = tierTally(props.tools, () => false);

  // one slot range per tier, as many slots as the tier has tools (the most it could ever stack)
  let next = 0;
  const stacks = props.wedges.filter((w) => !w.notes).map((w) => {
    const slots = capacity.get(w.id)?.total ?? 0;
    const stack = { w, mid: (w.a0 + w.a1) / 2, from: next, slots, count: 0, light: 0 };
    next += slots;
    return stack;
  });
  const set = voxels('rim-glow:tier-stacks', Array.from({ length: Math.max(1, next) }, () => ({ at: [0, 0, 0], size: 0, colour: 0 })));
  set.mesh.count = next;
  set.mesh.layers.set(look.layers.base);
  const outline = new GroupOutline(look, 'rim-glow:outline', { widthPx: valueOf(P.outline.widthPx), alpha: valueOf(P.outline.alpha), haloAlpha: valueOf(P.outline.haloAlpha),
    haloScale: valueOf(P.haloScale), filterPx: valueOf(P.filterPx), encodedAlphaPower: valueOf(P.encodedAlphaPower) }, false);
  group.add(set.mesh, outline.holder);

  const cubesOf = (s: (typeof stacks)[number]): Voxel[] => stackCubes(s.count, s.mid, size).map((c) => ({ at: c.at, size, colour: 0, yaw: c.yaw }));
  const m = new THREE.Matrix4(), c = new THREE.Color();
  const placeAll = () => {
    const outlined: { group: string; voxel: Voxel }[] = [];
    for (const s of stacks) {
      const cubes = cubesOf(s);
      for (let k = 0; k < s.slots; k += 1) set.mesh.setMatrixAt(s.from + k, k < cubes.length ? voxelMatrix(cubes[k]!, m) : HIDDEN);
      cubes.forEach((voxel) => outlined.push({ group: s.w.id, voxel }));
    }
    set.mesh.instanceMatrix.needsUpdate = true;
    outline.set(outlined);
  };
  const paint = (only?: (typeof stacks)[number]) => {
    const base = look.colour(theme, own.colours.cube);
    for (const s of stacks) {
      if (only && s !== only) continue;
      c.copy(base).multiplyScalar(1 + s.light * (litGain - 1));
      for (let k = 0; k < s.slots; k += 1) set.mesh.setColorAt(s.from + k, c);
    }
    if (set.mesh.instanceColor) set.mesh.instanceColor.needsUpdate = true;
  };

  // ---- the counts: the frame's nodes or the mock data ----
  let seen: { nodes: unknown } | null = null;
  const count = (nodes: AssetState['nodes']) => {
    if (seen && seen.nodes === nodes) return;
    seen = { nodes };
    const tally = tierTally(props.tools, implementedOf(nodes, props.tools, fallback));
    let changed = false;
    for (const s of stacks) {
      const n = Math.min(s.slots, tally.get(s.w.id)?.done ?? 0);
      if (n !== s.count) { s.count = n; changed = true; }
    }
    if (changed || !outline.line) placeAll();
  };
  count(undefined);

  const setTheme = (nextTheme: Theme) => {
    theme = nextTheme;
    paint();
    outline.setColour(look.colour(theme, own.colours.edge), valueOf(P.outlineEmission));
  };
  setTheme(theme);

  // ---- the test hook and the look report ----
  group.userData.state = () => ({
    stacks: Object.fromEntries(stacks.map((s) => [s.w.id, { count: s.count, columns: Math.ceil(s.count / STACK_HEIGHT), light: s.light }])),
    radius: STACK_R,
  });
  group.userData.probe = () => ({ cubes: stacks.reduce((n, s) => n + s.count, 0), counts: Object.fromEntries(stacks.map((s) => [s.w.id, s.count])) });
  const cubeMark = (light: number) => ({ role: 'stack cube', colour: own.colours.cube, emission: 1 + light * (litGain - 1), alpha: 1 });
  look.report.attach(group, (): LookAuthor => {
    const most = Math.max(0, ...stacks.map((s) => s.light));
    return {
      family: own.family,
      theme,
      colours: own.colours,
      peak: cubeMark(most),
      states: {
        rest: cubeMark(0),
        outline: { role: 'stack outline', colour: own.colours.edge, emission: valueOf(P.outlineEmission), alpha: valueOf(P.outline.alpha) },
        hover: cubeMark(tierLight('hover')),
        focused: cubeMark(1),
      },
      facts: {
        kit: 'voxel',
        cubes: stacks.reduce((n, s) => n + s.count, 0),
        stacks: stacks.filter((s) => s.count > 0).length,
        radius: STACK_R,
        height: STACK_HEIGHT,
        bloom: set.mesh.layers.isEnabled(look.layers.bloom),
        lightMost: most,
      },
    };
  });

  // The tier light eases in full motion: while it settles the asset asks the panel for frames (ticket 40;
  // a panel with no other animated asset stops drawing at rest, which froze the light mid-ease).
  let settling = false;
  group.userData.busy = () => settling;

  return {
    group,
    update(dt: number, state: AssetState) {
      count(state.nodes);
      settling = false;
      for (const s of stacks) {
        const target = tierLight(wedgeLook(s.w.id, state, ids));
        const light = approach(s.light, target, dt, TIER_SETTLE_S, state.reduced);
        if (light !== target) settling = true;
        if (light === s.light) continue;
        s.light = light;
        paint(s);
        outline.setLevel(s.w.id, 1 + light * (outlineGain - 1));
      }
    },
    setTheme,
    dispose() {
      group.clear();
      set.dispose();
      outline.dispose();
    },
  };
};
