/**
 * Ticket 34: reads a tile set back from what it draws (its instance matrices), for the factories'
 * test hooks (`userData.state()`) and check-21/34-structure: where each tile is, in layout units and
 * radians (the inverse of layout `polar`), and how far each sits from the nearest wedge boundary.
 * Measured from the drawn instances, not from the list the factory placed, so a check holds what is drawn.
 */
import * as THREE from 'three';

/** One drawn tile: its radius (layout units), angle (radians, as layout angles), height and edge (world units). */
export interface PlacedTile { r: number; a: number; y: number; size: number }

const S = 0.01; // layout to world (layout polar)

export function placedTiles(mesh: THREE.InstancedMesh): PlacedTile[] {
  const m = new THREE.Matrix4(), p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3();
  const out: PlacedTile[] = [];
  for (let i = 0; i < mesh.count; i += 1) {
    mesh.getMatrixAt(i, m);
    m.decompose(p, q, s);
    if (s.x === 0) continue; // a hidden slot
    out.push({ r: Math.hypot(p.x, p.z) / S, a: Math.atan2(p.x, -p.z), y: p.y, size: s.x });
  }
  return out;
}

/** The angle between two angles, in [0, π]. */
export const angleBetween = (a: number, b: number): number => {
  const d = Math.abs((((a - b) % (2 * Math.PI)) + 3 * Math.PI) % (2 * Math.PI) - Math.PI);
  return d;
};

/** A tile's distance along its arc to the nearest boundary, layout units. */
export const fromBoundary = (tile: PlacedTile, boundaries: readonly number[]): number =>
  Math.min(...boundaries.map((b) => angleBetween(tile.a, b))) * tile.r;
