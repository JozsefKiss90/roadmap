/**
 * L4.1 v4's crystal (ticket 35, spec revision 3 D7), the pure part: one cluster's holographic
 * obsidian crystal as the kit makes it (src/assets/kit/crystal.ts), seeded by the cluster id, at its
 * lit or unlit size; its hull edges; and the edge its glint travels. Three.js maths only, no WebGL,
 * so Node tests it. Sizes come from src/look/assets/l4-cluster-cartouche.ts.
 */
import * as THREE from 'three';
import own from '../../look/assets/l4-cluster-cartouche.ts';
import { crystalHull, crystalPointList, crystalSpecks } from '../kit/crystal.ts';

type P3 = [number, number, number];
const P = own.params;

/** A crystal's height and width in world units: D7's lit or unlit size. */
export function crystalSize(lit: boolean): { h: number; w: number } {
  const s = lit ? P.size.lit : P.size.unlit;
  return { h: s.h.value, w: s.w.value };
}

/** How high a crystal's foot stands on its gem slot (world units). */
export const CRYSTAL_BASE = P.size.base.value;
/** The tallest a crystal stands above the plane (world units): its base plus the lit height. */
export const GEM_TOP = CRYSTAL_BASE + P.size.lit.h.value;

export interface CrystalShape {
  /** The 13 points, relative to the foot (y up), world units. */
  points: P3[];
  /** The hull edges (facets meeting at more than the look's threshold), as end-point pairs. */
  edges: [P3, P3][];
}

/** One cluster's crystal at its lit or unlit size: the kit's 13 points seeded by the id, and its hull edges. */
export function crystalShape(id: string, lit: boolean): CrystalShape {
  const { h, w } = crystalSize(lit);
  const points = crystalPointList(id, h, w);
  const hull = crystalHull(points.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
  const lines = new THREE.EdgesGeometry(hull, P.edgeThresholdDeg.value);
  const at = lines.getAttribute('position');
  const edges: [P3, P3][] = [];
  for (let i = 0; i < at.count; i += 2) edges.push([[at.getX(i), at.getY(i), at.getZ(i)], [at.getX(i + 1), at.getY(i + 1), at.getZ(i + 1)]]);
  hull.dispose();
  lines.dispose();
  return { points, edges };
}

/** The hull geometry of one crystal (positions only), relative to its foot. */
export function crystalGeometry(id: string, lit: boolean): THREE.BufferGeometry {
  const { h, w } = crystalSize(lit);
  const hull = crystalHull(crystalPointList(id, h, w).map(([x, y, z]) => new THREE.Vector3(x, y, z)));
  hull.deleteAttribute('normal');
  hull.deleteAttribute('uv');
  return hull;
}

/** A lit crystal's interior specks, relative to its foot (the kit's, seeded by the id). */
export function specksOf(id: string): P3[] {
  const { h, w } = crystalSize(true);
  return crystalSpecks(id, h, w, P.speck.count.value);
}

/** The edge a crystal's glint slides up: the hull edge that rises most, from its low end to its high end. */
export function glintEdge(edges: readonly (readonly [P3, P3])[]): [P3, P3] {
  let best = edges[0]!, rise = -1;
  for (const e of edges) {
    const r = Math.abs(e[1][1] - e[0][1]);
    if (r > rise) { rise = r; best = e; }
  }
  return best[0][1] <= best[1][1] ? [best[0], best[1]] : [best[1], best[0]];
}
