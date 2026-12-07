/**
 * L2.2 meander-border v3, the wedge spokes (spec revision 3, D9; ticket 34): the direction frame's
 * `tileSpokes` drawing ported. Along each wedge boundary (`wedges[].a0`, the notes wedge's too), a
 * run of flat voxel tiles every 0.13 world units from r 84 to r 432 (spokes.ts); every fifth tile,
 * from the first, is spoke.hot at 0.04, the rest spoke.base at 0.028 (tile.hot and tile.base until
 * the owner's recolour of 2026-12-07, v4). The tiles sit at y 0.006, are
 * 0.3 as tall as wide and face along the spoke.
 *
 * One instanced draw call (the kit's voxels), opaque, never on the bloom layer (D5). No state changes
 * it [designed: 34]: the frame's tool focus shows the spokes as at rest, and a tier's light is its
 * stack and bar (L1.4, L2.3). Its numbers are in src/look/assets/l2-meander-border.ts.
 */
import * as THREE from 'three';
import type { AssetFactory, AssetProps, Theme } from '../../contract.ts';
import { polar, type Wedge } from '../../layout/index.ts';
import type { LookAuthor } from '../../look/index.ts';
import own from '../../look/assets/l2-meander-border.ts';
import { valueOf } from '../../look/param.ts';
import { glassOf, glowingVoxels, voxels, type Voxel } from '../kit/voxel.ts';
import { fromBoundary, placedTiles } from '../l3-authority-rings/measure.ts';
import { spokeTiles } from './spokes.ts';

export interface MeanderBorderProps extends AssetProps {
  /** The tier wedges and the notes wedge, as galaxyLayout() gives them: a spoke runs along each one's a0. */
  wedges: readonly Pick<Wedge, 'id' | 'a0'>[];
}

const P = own.params;

export const createMeanderBorder: AssetFactory<MeanderBorderProps> = (props, look) => {
  const tiles = spokeTiles(props.wedges.map((w) => w.a0));
  const y = valueOf(P.y), yScale = valueOf(P.yScale), hotSize = valueOf(P.hotSize), baseSize = valueOf(P.baseSize);
  let theme: Theme = props.theme;
  const colourOf = (hot: boolean) => look.colour(theme, hot ? own.colours.hot : own.colours.base);
  const list: Voxel[] = tiles.map((t) => {
    const [x, , z] = polar(t.a, t.r, 0);
    return { at: [x, y, z], size: t.size ?? (t.hot ? hotSize : baseSize), colour: colourOf(t.hot), yaw: -t.a, yScale };
  });
  // v5 (the owner's request of 2026-12-07): glass-like, slightly transparent, a slight glow like the lit dial's
  const glass = glassOf(P.glass);
  const set = voxels('meander-border:spoke-tiles', list, 1, glass);
  set.mesh.layers.set(look.layers.base);
  const glow = glowingVoxels(set, look.layers.bloom, valueOf(P.bloomEmission));
  const group = new THREE.Group();
  group.name = 'l2-meander-border';
  group.add(set.mesh);

  const setTheme = (next: Theme) => {
    theme = next;
    const c = new THREE.Color();
    tiles.forEach((t, i) => set.mesh.setColorAt(i, c.copy(colourOf(t.hot))));
    if (set.mesh.instanceColor) set.mesh.instanceColor.needsUpdate = true;
    glow.refresh();
  };
  setTheme(theme);

  const hot = tiles.filter((t) => t.hot).length;
  const mark = (role: 'base' | 'hot') => ({ role, colour: own.colours[role], emission: 1, alpha: glass.edge });
  group.userData.probe = () => ({ tiles: tiles.length, hot, spokes: props.wedges.length });
  // the test hook, read back from the drawn instances: tiles on each spoke, any off a spoke, their radii (layout units)
  const boundaries = props.wedges.map((w) => w.a0);
  group.userData.state = () => {
    const drawn = placedTiles(set.mesh);
    const perSpoke = boundaries.map((b) => drawn.filter((t) => fromBoundary(t, [b]) < 0.5).length);
    return {
      tiles: drawn.length, perSpoke, offSpoke: drawn.filter((t) => fromBoundary(t, boundaries) >= 0.5).length,
      from: Math.min(...drawn.map((t) => t.r)), to: Math.max(...drawn.map((t) => t.r)), hot, calls: 1,
    };
  };
  look.report.attach(group, (): LookAuthor => ({
    family: own.family,
    theme,
    colours: own.colours,
    peak: mark('hot'),
    states: { rest: mark('hot'), base: mark('base') },
    facts: { kit: 'voxel', tiles: tiles.length, hot, spokes: props.wedges.length, baseSize, hotSize, glass: true, alpha: glass.body, bloom: true, bloomEmission: glow.emission },
  }));

  return {
    group,
    update() {},
    setTheme,
    dispose() {
      group.remove(set.mesh);
      set.dispose();
    },
  };
};
