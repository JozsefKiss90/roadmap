/**
 * L4.1's crystal (ticket 35, spec revision 3 D7), the pure part: one cluster's holographic
 * obsidian crystal at its lit or unlit size. Since v6 (the owner's request, 2026-12-07: "All cluster
 * gems should be homogenous in shape. Create one master asset, then replace them all.") every
 * cluster is the kit's master crystal (MASTER_CRYSTAL, src/assets/kit/crystal.ts), not a hull seeded
 * by its id; the id is kept in the signatures so callers name the gem they draw; its hull edges; and the edge its glint travels. Three.js maths only, no WebGL,
 * so Node tests it. Sizes come from src/look/assets/l4-cluster-cartouche.ts.
 */
import * as THREE from 'three';
import own from '../../look/assets/l4-cluster-cartouche.ts';
import { crystalHull, masterCrystalPointList } from '../kit/crystal.ts';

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
  /** The master crystal's points, relative to the foot (y up), world units. */
  points: P3[];
  /** The hull edges (facets meeting at more than the look's threshold), as end-point pairs. */
  edges: [P3, P3][];
  /**
   * v6: the outward normals of the two facets that meet at each edge, in the order of `edges`. An
   * edge whose two facets both face away from the camera is on the far side of the crystal (seen
   * through the glass); one with a facet each way is on its outline.
   */
  normals: [P3, P3][];
}

/** One cluster's crystal at its lit or unlit size: the master crystal's points, and its hull edges. Every id, the same shape. */
export function crystalShape(_id: string, lit: boolean): CrystalShape {
  const { h, w } = crystalSize(lit);
  const points = masterCrystalPointList(h, w);
  const hull = crystalHull(points.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
  const lines = new THREE.EdgesGeometry(hull, P.edgeThresholdDeg.value);
  const at = lines.getAttribute('position');
  const edges: [P3, P3][] = [];
  for (let i = 0; i < at.count; i += 2) edges.push([[at.getX(i), at.getY(i), at.getZ(i)], [at.getX(i + 1), at.getY(i + 1), at.getZ(i + 1)]]);
  // each hull triangle's outward normal, filed under its three edges (end points keyed in either order)
  const key = (p: readonly number[]) => p.map((v) => v.toFixed(6)).join(',');
  const edgeKey = (a: readonly number[], b: readonly number[]) => [key(a), key(b)].sort().join('|');
  const byEdge = new Map<string, P3[]>();
  const pos = hull.getAttribute('position');
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3();
  for (let t = 0; t < pos.count; t += 3) {
    a.fromBufferAttribute(pos, t); b.fromBufferAttribute(pos, t + 1); c.fromBufferAttribute(pos, t + 2);
    n.subVectors(c, b).cross(new THREE.Vector3().subVectors(a, b)).normalize();
    const normal: P3 = [n.x, n.y, n.z];
    for (const [p, q] of [[a, b], [b, c], [c, a]] as const) {
      const k = edgeKey([p.x, p.y, p.z], [q.x, q.y, q.z]);
      byEdge.set(k, [...(byEdge.get(k) ?? []), normal]);
    }
  }
  const normals = edges.map(([p, q]) => {
    const found = byEdge.get(edgeKey(p, q)) ?? [];
    return [found[0] ?? [0, 0, 0], found[1] ?? found[0] ?? [0, 0, 0]] as [P3, P3];
  });
  hull.dispose();
  lines.dispose();
  return { points, edges, normals };
}

/** The hull geometry of one crystal (positions only), relative to its foot. */
export function crystalGeometry(_id: string, lit: boolean): THREE.BufferGeometry {
  const { h, w } = crystalSize(lit);
  const hull = crystalHull(masterCrystalPointList(h, w).map(([x, y, z]) => new THREE.Vector3(x, y, z)));
  hull.deleteAttribute('normal');
  hull.deleteAttribute('uv');
  return hull;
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
