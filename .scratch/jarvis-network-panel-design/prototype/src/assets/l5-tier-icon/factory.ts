/**
 * L5.4 tier-icon v5 (spec revision 3, D9; ticket 34): a tier as the live legend's icon, drawn from the
 * two marks a tier shows in the panel [designed: 34]: one lit dial block (L2.3's block, dial.lit,
 * raised to 0.35 of its size, with its dial.edge outline; voxel.lit and tile.hot until the owner's
 * recolour of 2026-12-07, v6) beside one stack cube (L1.4's cube,
 * voxel.lit, with its voxel.edge outline), the block two thirds of the cube, as 0.05 is of 0.075.
 * Pure three.js, no React, no DOM.
 *
 * States (states.ts, as L2.3's bar): idle draws the icon as the panel draws a tier at rest; hover and
 * focus (the legend's Tier entry, or the tier focused) brighten the voxels and the outlines; dimmed
 * (another legend entry hovered or isolated) fades them, but the icon never vanishes. Eased over
 * L2.1's settle time, instant under reduced motion. No motion of its own (the legend turns it).
 *
 * The pair is centred on the origin, `size` world units across, the cube resting on y = 0. Three
 * draw calls: the two voxels (one instanced call) and the two outline colours (one vector line each;
 * their halos are never drawn). In the meta prototype the scene's tiers are L1.4's and L2.3's: this
 * asset's composition line builds with `sharedWith` and draws nothing there.
 * Its numbers are in src/look/assets/l5-tier-icon.ts.
 */
import * as THREE from 'three';
import type { AssetFactory, AssetProps, AssetState, Theme } from '../../contract.ts';
import type { Sigil, Wedge } from '../../layout/index.ts';
import type { LookAuthor } from '../../look/index.ts';
import type { VectorLine } from '../../look/lines.ts';
import own from '../../look/assets/l5-tier-icon.ts';
import { valueOf } from '../../look/param.ts';
import { cubeEdgePoints, voxels, type Voxel } from '../kit/voxel.ts';
import { approach, wedgeLook } from '../l2-tier-plate/states.ts';

export interface TierIconProps extends AssetProps {
  /** The tier's wedge, as galaxyLayout() gives it: its id is the tier the icon answers to. */
  wedge: Wedge;
  /** The tier's sigil (kept for the legend's recipe; v5 draws no glyph). */
  sigil?: Sigil;
  /** The pair's width, world units (1 if not given). */
  size?: number;
  /** Draws nothing: the tiers are drawn by the named asset (the meta prototype's L2.3 and L1.4). */
  sharedWith?: string;
}

const P = own.params;

export const createTierIcon: AssetFactory<TierIconProps> = (props, look) => {
  const group = new THREE.Group();
  group.name = 'l5-tier-icon';
  let theme: Theme = props.theme;
  const litGain = valueOf(P.litGain), dimShare = valueOf(P.dimShare);
  const mark = (level: number) => ({ role: 'stack cube', colour: own.colours.lit, emission: level, alpha: 1 });
  if (props.sharedWith) {
    group.userData.sharedWith = props.sharedWith;
    // nothing is drawn here (the report has no pass); it still states what the icon draws where it is drawn
    look.report.attach(group, () => ({
      family: own.family, alsoFamily: own.alsoFamily, theme, colours: own.colours, peak: mark(1),
      states: { rest: mark(1), lit: mark(litGain), dimmed: mark(dimShare) },
      facts: { sharedWith: props.sharedWith!, drawn: false },
    }));
    return { group, update() {}, setTheme(next: Theme) { theme = next; }, dispose() {} };
  }

  // ---- the pair: the cube on the right, the block on the left, centred, `size` across ----
  const blockShare = valueOf(P.blockShare), gap = valueOf(P.gap);
  const unit = (props.size ?? 1) / (1 + gap + blockShare);
  const width = unit * (1 + gap + blockShare);
  const block: Voxel = { at: [-width / 2 + (blockShare * unit) / 2, blockShare * unit * valueOf(P.blockRise), 0], size: blockShare * unit, colour: 0 };
  const cube: Voxel = { at: [width / 2 - unit / 2, unit / 2, 0], size: unit, colour: 0 };
  const set = voxels('tier-icon:voxels', [block, cube]);
  const line = (name: string, v: Voxel, style: { widthPx: { value: number }; alpha: { value: number } }): VectorLine => {
    const positions: number[] = [];
    for (const [a, b] of cubeEdgePoints(v)) positions.push(a[0]!, a[1]!, a[2]!, b[0]!, b[1]!, b[2]!);
    const made = look.lines.create({
      name, coreName: `${name}:core`, haloName: `${name}:halo`, positions,
      styles: Array.from({ length: positions.length / 6 }, () => ({ widthPx: style.widthPx.value, alpha: style.alpha.value, haloAlpha: 0, capped: false })),
      haloScale: valueOf(P.haloScale), filterPx: valueOf(P.filterPx), encodedAlphaPower: valueOf(P.encodedAlphaPower), layer: look.layers.base,
    });
    made.halo.visible = false; // no halo in a 24 px icon
    return made;
  };
  const blockLine = line('tier-icon:block-outline', block, P.blockOutline);
  const cubeLine = line('tier-icon:cube-outline', cube, P.cubeOutline);
  group.add(set.mesh, blockLine.core, blockLine.halo, cubeLine.core, cubeLine.halo);

  let level = 0; // −1 dimmed, 0 rest, 1 lit
  const c = new THREE.Color();
  const paint = () => {
    const k = level >= 0 ? 1 + level * (litGain - 1) : 1 + level * (1 - dimShare);
    set.mesh.setColorAt(0, c.copy(look.colour(theme, own.colours.blockLit)).multiplyScalar(k));
    set.mesh.setColorAt(1, c.copy(look.colour(theme, own.colours.lit)).multiplyScalar(k));
    if (set.mesh.instanceColor) set.mesh.instanceColor.needsUpdate = true;
    blockLine.setColour(look.colour(theme, own.colours.blockEdge), 1);
    cubeLine.setColour(look.colour(theme, own.colours.cubeEdge), 1);
    blockLine.setFade(Math.min(k, 1 / P.blockOutline.alpha.value));
    cubeLine.setFade(Math.min(k, 1 / P.cubeOutline.alpha.value));
  };
  const setTheme = (next: Theme) => { theme = next; paint(); };
  setTheme(theme);

  group.userData.probe = () => ({ kind: 'tier-icon', id: props.wedge.id, level, sharedWith: 'L2.3' });
  look.report.attach(group, (): LookAuthor => ({
    family: own.family,
    alsoFamily: own.alsoFamily,
    theme,
    colours: own.colours,
    peak: mark(level >= 0 ? 1 + level * (litGain - 1) : 1 + level * (1 - dimShare)),
    states: { rest: mark(1), lit: mark(litGain), dimmed: mark(dimShare) },
    facts: { drawn: true, voxels: 2, blockOverCube: blockShare, level, blockOutlinePx: P.blockOutline.widthPx.value, cubeOutlinePx: P.cubeOutline.widthPx.value },
  }));

  return {
    group,
    update(dt: number, state: AssetState) {
      const mode = wedgeLook(props.wedge.id, state, [props.wedge.id]);
      const target = mode === 'hover' || mode === 'focused' ? 1 : mode === 'dimmed' ? -1 : 0;
      const next = approach(level, target, dt, P.settleS.value, state.reduced);
      if (next === level) return;
      level = next;
      paint();
    },
    setTheme,
    dispose() {
      group.clear();
      set.dispose();
      blockLine.dispose();
      cubeLine.dispose();
    },
  };
};
