import * as THREE from 'three';
import type { SharedLook, Theme } from '../contract.ts';
import { polar, RADII, S } from '../layout/index.ts';
import { createRezBipyramid } from '../assets/l3-rez-bipyramid/factory.ts';
import { crystalSize } from '../assets/l4-cluster-cartouche/crystal.ts';
import rez from '../look/assets/l3-rez-bipyramid.ts';
import halo from '../look/assets/l3-orbit-halos.ts';
import type { MetaContext } from './context.ts';

// The crystal's w is its horizontal radius. Allow for the square's corners.
const crystal = crystalSize(true);
const scale = 0.65;
const halfWidth = 2 * crystal.w * scale;
const halfHeight = crystal.h * scale;
// Keep the original marker orbit and halo spacing as the pyramids shrink.
const clearance = 2 * crystal.w / S + 6;
const radius = RADII.sigilRing + clearance;
export const haloScale = (radius + clearance) / (RADII.halos[0] + halo.params.innerPad.value);

export function tierMarkers(ctx: MetaContext) {
  return ctx.wedges.filter(w => !w.notes).map(({ id, mid }) => ({
    id, mid, centre: polar(mid, radius),
    foot: polar(mid, radius, -halfHeight),
    tip: polar(mid, radius, halfHeight),
  }));
}

/** Reuse the standalone particle buffer, shader, clock and disposal for the whole rim. */
export function tierPyramids(ctx: MetaContext, look: SharedLook, theme: Theme) {
  const handle = createRezBipyramid({ theme }, look);
  const source = handle.group.getObjectByName('rez-bipyramid:particles');
  if (!(source instanceof THREE.Points)) throw new Error('Missing REZ particle batch');
  handle.group.clear(); // the centre mount belongs only to the sphere
  handle.group.name = 'tier-pyramids';
  const sx = halfWidth / rez.params.halfWidth.value;
  // The seeded surface samples stop just short of the ideal apexes.
  source.geometry.computeBoundingBox();
  const bounds = source.geometry.boundingBox!;
  const sy = 2 * halfHeight / (bounds.max.y - bounds.min.y);
  for (const { id, mid, centre } of tierMarkers(ctx)) {
    const points = source.clone();
    points.onBeforeRender = source.onBeforeRender;
    points.name = `tier-pyramid:${id}`;
    points.userData.id = id;
    points.position.set(...centre);
    points.rotation.y = -mid;
    points.scale.set(sx, sy, sx);
    handle.group.add(points);
  }
  return handle;
}
