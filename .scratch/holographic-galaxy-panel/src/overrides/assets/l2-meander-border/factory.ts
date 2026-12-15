/**
 * HOLOGRAPHIC GALAXY PANEL MOCK-UP: today's L2.2 spoke factory (src/assets/l2-meander-border/factory.ts),
 * unchanged, with one mark added. Its tiles are drawn as grains (overrides/assets/kit/voxel.ts); this
 * marks which of them stand at a ring crossing (spokes.ts: the hot tiles, one in each authority band row)
 * as `userData.grainLit` on the tiles' mesh, in the tiles' own order. The grain mirror keeps those lit and
 * glowing, and draws the plain tiles between them dim and unlit (the revised look's `grains.plain`).
 */
import type { AssetFactory } from '../../contract.ts';
import { createMeanderBorder as today, type MeanderBorderProps } from '@proto/assets/l2-meander-border/factory.ts';
import { spokeTiles } from './spokes.ts';

export type { MeanderBorderProps };

export const createMeanderBorder: AssetFactory<MeanderBorderProps> = (props, look) => {
  const handle = today(props, look);
  const lit = Float32Array.from(spokeTiles(props.wedges.map((w) => w.a0)), (t) => (t.hot ? 1 : 0));
  handle.group.traverse((o) => { if (o.name === 'meander-border:spoke-tiles') o.userData.grainLit = lit; });
  return handle;
};
