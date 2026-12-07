/**
 * L3.1 authority-rings v3 (spec revision 3, D9; ticket 34): the three guide rings (authority falls
 * off outward) as bands of flat violet voxel tiles, the direction frame's `rings` drawing ported:
 * three rows at r 160, two at r 280, one at r 360, the middle row authority.core and the edge rows
 * authority.edge, each tile smaller as the band's strength falls. A tile is skipped where a spoke
 * (a wedge boundary) passes. No markers, no lines (owner ruling).
 *
 * One instanced draw call (the kit's voxels), no depth write. v4 (the owner's request of 2026-12-07):
 * glass-like, slightly transparent (the kit's glass finish) with a slight glow like the lit dial's (a
 * partial bloom member at bloomEmission). No state changes it [designed: 34]: the frame's tool focus shows the bands as at
 * rest, and a tier's light is its stack and bar (L1.4, L2.3). The placement is tiles.ts; the
 * numbers are src/look/assets/l3-authority-rings.ts.
 */
import * as THREE from 'three';
import type { AssetFactory, AssetProps, Theme } from '../../contract.ts';
import { polar, type Wedge } from '../../layout/index.ts';
import type { LookAuthor } from '../../look/index.ts';
import own from '../../look/assets/l3-authority-rings.ts';
import { valueOf } from '../../look/param.ts';
import { glassOf, glowingVoxels, voxels, type Voxel } from '../kit/voxel.ts';
import { fromBoundary, placedTiles } from './measure.ts';
import { ringTiles } from './tiles.ts';

export interface AuthorityRingsProps extends AssetProps {
  /** The tier wedges and the notes wedge (galaxyLayout().wedges): the spokes pass along each one's a0. */
  wedges: readonly Pick<Wedge, 'id' | 'a0'>[];
}

const P = own.params;

export const createAuthorityRings: AssetFactory<AuthorityRingsProps> = (props, look) => {
  const tiles = ringTiles(props.wedges.map((w) => w.a0));
  const yScale = valueOf(P.yScale), rise = valueOf(P.rise), lift = valueOf(P.lift), alpha = valueOf(P.alpha);
  let theme: Theme = props.theme;
  const colourOf = (core: boolean) => look.colour(theme, core ? own.colours.core : own.colours.edge);
  const list: Voxel[] = tiles.map((t) => {
    const [x, , z] = polar(t.a, t.r * 100, 0);
    return { at: [x, t.size * rise + lift, z], size: t.size, colour: colourOf(t.core), yaw: -t.a, yScale };
  });
  const glass = glassOf(P.glass);
  const set = voxels('authority-rings:tiles', list, alpha, glass);
  set.mesh.layers.set(look.layers.base);
  const glow = glowingVoxels(set, look.layers.bloom, valueOf(P.bloomEmission));
  const group = new THREE.Group();
  group.name = 'l3-authority-rings';
  group.add(set.mesh);

  const setTheme = (next: Theme) => {
    theme = next;
    const c = new THREE.Color();
    tiles.forEach((t, i) => set.mesh.setColorAt(i, c.copy(colourOf(t.core))));
    if (set.mesh.instanceColor) set.mesh.instanceColor.needsUpdate = true;
    glow.refresh();
  };
  setTheme(theme);

  const rows = (ring: number) => new Set(tiles.filter((t) => t.ring === ring).map((t) => t.r)).size;
  const mark = (role: 'core' | 'edge') => ({ role, colour: own.colours[role], emission: 1, alpha: glass.edge });
  group.userData.probe = () => ({ tiles: tiles.length, rows: { 160: rows(160), 280: rows(280), 360: rows(360) } });
  // the test hook, read back from the drawn instances: rows per ring, each row's strength, and the
  // nearest tile to a spoke along its arc (layout units), against the pitch
  const boundaries = props.wedges.map((w) => w.a0);
  group.userData.state = () => {
    const drawn = placedTiles(set.mesh);
    const ring = (r0: number) => {
      const near = drawn.filter((t) => Math.abs(t.r - r0) < 12);
      return {
        tiles: near.length,
        rows: new Set(near.map((t) => Math.round(t.r))).size,
        size: near.length ? Math.max(...near.map((t) => t.size)) : 0,
        nearestSpoke: near.length ? Math.min(...near.map((t) => fromBoundary(t, boundaries))) : null,
      };
    };
    return { tiles: drawn.length, rings: { 160: ring(160), 280: ring(280), 360: ring(360) }, pitch: valueOf(P.pitch) * 100, calls: 1 };
  };
  look.report.attach(group, (): LookAuthor => ({
    family: own.family,
    theme,
    colours: own.colours,
    peak: mark('core'),
    states: { rest: mark('core'), edge: mark('edge') },
    facts: {
      kit: 'voxel',
      tiles: tiles.length,
      rows160: rows(160), rows280: rows(280), rows360: rows(360),
      size160: tiles.find((t) => t.ring === 160)!.size,
      size280: tiles.find((t) => t.ring === 280)!.size,
      size360: tiles.find((t) => t.ring === 360)!.size,
      spokes: props.wedges.length,
      alpha: glass.body,
      glass: true,
      bloom: true,
      bloomEmission: glow.emission,
      markers: 0,
    },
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
