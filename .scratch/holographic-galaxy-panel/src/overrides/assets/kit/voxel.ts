/**
 * HOLOGRAPHIC GALAXY PANEL MOCK-UP: today's voxel kit (src/assets/kit/voxel.ts), with one change. A
 * voxel set named in GRAIN_TILES (src/tile-grains.ts: the L3.1 authority rings, the L2.2 spokes and the
 * L2.3 dial blocks) is drawn as light grains, its mesh's own material no longer drawn
 * (src/grain-mirror.ts). The mesh, its instances, colours, bloom swap and pick ids are today's, so the
 * factories that build these sets are unchanged.
 */
import { voxels as today, type GlassFinish, type Voxel, type VoxelSet } from '@proto/assets/kit/voxel.ts';
import { mirrorTiles } from '@holo/grain-mirror.ts';
import { GRAIN_TILES } from '@holo/tile-grains.ts';

export * from '@proto/assets/kit/voxel.ts';

export function voxels(name: string, list: readonly Voxel[], opacity = 1, glass?: GlassFinish): VoxelSet {
  const set = today(name, list, opacity, glass);
  const spec = GRAIN_TILES[name as keyof typeof GRAIN_TILES];
  if (!spec) return set;
  const mirror = mirrorTiles(set.mesh, spec.grains);
  return { ...set, dispose() { mirror.dispose(); set.dispose(); } };
}
