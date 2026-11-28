/**
 * Plate: one tier's plate as a slab of black glass, with its cells cut into it. The top face lies at
 * y = 0 and the plate is centred on the origin, so a tier's plate and cells from the layout go in as
 * they are.
 */
import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { Faces, floorMaterial, GLASS, PLATE, stoneMaterial } from './glass';

/** A cell's rectangle on the plate: its centre and its size. */
export interface CellRect {
  id: string;
  x: number;
  z: number;
  width: number;
  depth: number;
}

interface Box {
  x0: number;
  x1: number;
  z0: number;
  z1: number;
}

const boxOf = (cell: CellRect): Box => ({ x0: cell.x - cell.width / 2, x1: cell.x + cell.width / 2, z0: cell.z - cell.depth / 2, z1: cell.z + cell.depth / 2 });

/** The slab: top face with the cells left open, chamfers, side faces, and each cell's inner bevel. */
export function plateGeometry(width: number, depth: number, cells: CellRect[]): THREE.BufferGeometry {
  const { thickness, chamfer, recess, bevel } = PLATE;
  const top = new THREE.Color(GLASS.topFace);
  const side = new THREE.Color(GLASS.sideFace);
  const faces = new Faces();
  const holes = cells.map(boxOf);
  const X = width / 2;
  const Z = depth / 2;
  const x = X - chamfer;
  const z = Z - chamfer;

  // The top face, in the pieces the cells' edges cut it into.
  const cuts = (ends: number[]): number[] => [...new Set(ends)].sort((a, b) => a - b);
  const xs = cuts([-x, x, ...holes.flatMap((hole) => [hole.x0, hole.x1])]);
  const zs = cuts([-z, z, ...holes.flatMap((hole) => [hole.z0, hole.z1])]);
  for (let i = 0; i + 1 < xs.length; i += 1) {
    for (let j = 0; j + 1 < zs.length; j += 1) {
      const [xa, xb, za, zb] = [xs[i]!, xs[i + 1]!, zs[j]!, zs[j + 1]!];
      const [cx, cz] = [(xa + xb) / 2, (za + zb) / 2];
      if (holes.some((hole) => cx > hole.x0 && cx < hole.x1 && cz > hole.z0 && cz < hole.z1)) continue;
      faces.quad([xa, 0, za], [xa, 0, zb], [xb, 0, zb], [xb, 0, za], [0, 1, 0], top);
    }
  }

  // Round the slab: the top chamfer, the side face and the bottom chamfer, on each of its four sides.
  const low = -thickness + chamfer;
  const rounds: [number, number, number, number, THREE.Vector3Tuple][] = [
    [-1, 1, 1, 1, [0, 0, 1]],
    [1, 1, 1, -1, [1, 0, 0]],
    [1, -1, -1, -1, [0, 0, -1]],
    [-1, -1, -1, 1, [-1, 0, 0]],
  ];
  for (const [ax, az, bx, bz, out] of rounds) {
    faces.quad([ax * x, 0, az * z], [bx * x, 0, bz * z], [bx * X, -chamfer, bz * Z], [ax * X, -chamfer, az * Z], [out[0], 1, out[2]], side);
    faces.quad([ax * X, -chamfer, az * Z], [bx * X, -chamfer, bz * Z], [bx * X, low, bz * Z], [ax * X, low, az * Z], out, side);
    faces.quad([ax * X, low, az * Z], [bx * X, low, bz * Z], [bx * x, -thickness, bz * z], [ax * x, -thickness, az * z], [out[0], -1, out[2]], side);
  }
  faces.quad([-x, -thickness, -z], [x, -thickness, -z], [x, -thickness, z], [-x, -thickness, z], [0, -1, 0], side);

  // Each cell: a square inner bevel from the top face down to the floor.
  for (const hole of holes) {
    const inner = { x0: hole.x0 + bevel, x1: hole.x1 - bevel, z0: hole.z0 + bevel, z1: hole.z1 - bevel };
    faces.quad([hole.x0, 0, hole.z0], [hole.x1, 0, hole.z0], [inner.x1, -recess, inner.z0], [inner.x0, -recess, inner.z0], [0, 1, 1], side);
    faces.quad([hole.x0, 0, hole.z1], [hole.x1, 0, hole.z1], [inner.x1, -recess, inner.z1], [inner.x0, -recess, inner.z1], [0, 1, -1], side);
    faces.quad([hole.x0, 0, hole.z0], [hole.x0, 0, hole.z1], [inner.x0, -recess, inner.z1], [inner.x0, -recess, inner.z0], [1, 1, 0], side);
    faces.quad([hole.x1, 0, hole.z0], [hole.x1, 0, hole.z1], [inner.x1, -recess, inner.z1], [inner.x1, -recess, inner.z0], [-1, 1, 0], side);
  }
  return faces.geometry();
}

/** The floors of the cells: the same stone, darker, and reflecting less. */
export function floorGeometry(cells: CellRect[]): THREE.BufferGeometry {
  const { recess, bevel } = PLATE;
  const faces = new Faces();
  const colour = new THREE.Color(GLASS.cellFloor);
  for (const hole of cells.map(boxOf)) {
    faces.quad([hole.x0 + bevel, -recess, hole.z0 + bevel], [hole.x0 + bevel, -recess, hole.z1 - bevel], [hole.x1 - bevel, -recess, hole.z1 - bevel], [hole.x1 - bevel, -recess, hole.z0 + bevel], [0, 1, 0], colour);
  }
  return faces.geometry();
}

export function Plate({ width, depth, cells }: { width: number; depth: number; cells: CellRect[] }) {
  const slab = useMemo(() => plateGeometry(width, depth, cells), [width, depth, cells]);
  const floors = useMemo(() => floorGeometry(cells), [cells]);
  const stone = useMemo(stoneMaterial, []);
  const floor = useMemo(floorMaterial, []);
  useEffect(() => () => (slab.dispose(), floors.dispose()), [slab, floors]);
  return (
    <group>
      <mesh geometry={slab} material={stone} />
      <mesh geometry={floors} material={floor} />
    </group>
  );
}
