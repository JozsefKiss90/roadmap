/**
 * The kit's voxels (spec revision 3, D3; promoted from the S0 drawings by ticket 32): instanced
 * shaded cubes, the 3D pixel-art unit. One draw call per voxel set.
 *
 * - Face shades [S0], baked into vertex colours: top 1, ±x 0.72, ±z 0.5, bottom 0.3. The instance
 *   colour multiplies them, so a voxel reads as lit from above whatever its colour.
 * - Per instance: position, size, yaw (about y), a y-scale for flat tiles, and a colour, passed in
 *   (a palette value; the kit names none).
 * - Picking by instance id: a voxel with an `id` answers for it; `idAt(instanceId)` and the mesh's
 *   `userData.ids` (the hook's convention for instanced pick targets) give it back.
 * - An optional outline: `cubeEdges` writes a voxel's 12 edges into an ink (look.lines).
 *
 * The pure parts (the face shades and the instance matrix) need no WebGL, so Node tests them.
 */
import * as THREE from 'three';
import type { Ink } from './ink.ts';

/** One voxel. `at` is its centre, world units; `size` its edge; `yScale` its height over its edge (1 a cube, below 1 a flat tile). */
export interface Voxel {
  at: readonly number[];
  size: number;
  /** A palette value, passed in. */
  colour: THREE.ColorRepresentation;
  /** Turn about y, radians. */
  yaw?: number;
  /** Height over edge: 1 a cube, 0.3 the S0 flat tile. */
  yScale?: number;
  /** The element this voxel stands for, when it is a pick target. */
  id?: string;
}

/** The S0 face shades: the light from above, in the order three.js builds a box's faces (+x, −x, +y, −y, +z, −z). */
export const FACE_SHADES = Object.freeze({ top: 1, x: 0.72, z: 0.5, bottom: 0.3 });
const SHADE_ORDER = [FACE_SHADES.x, FACE_SHADES.x, FACE_SHADES.top, FACE_SHADES.bottom, FACE_SHADES.z, FACE_SHADES.z] as const;

/** The shade of each face of a box, in three.js's face order: +x, −x, +y, −y, +z, −z. */
export function faceShades(): readonly number[] {
  return SHADE_ORDER;
}

/** Unit cube with the face shades baked in vertex colours (four vertices a face). */
export function shadedCube(): THREE.BoxGeometry {
  const g = new THREE.BoxGeometry(1, 1, 1);
  const colours: number[] = [];
  for (let face = 0; face < 6; face += 1) for (let v = 0; v < 4; v += 1) colours.push(SHADE_ORDER[face]!, SHADE_ORDER[face]!, SHADE_ORDER[face]!);
  g.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
  return g;
}

const UP = new THREE.Vector3(0, 1, 0);

/** A voxel's instance matrix: translate to `at`, turn by `yaw` about y, scale by size (× yScale in y). */
export function voxelMatrix(v: Voxel, out = new THREE.Matrix4()): THREE.Matrix4 {
  const q = new THREE.Quaternion().setFromAxisAngle(UP, v.yaw ?? 0);
  return out.compose(new THREE.Vector3(v.at[0], v.at[1], v.at[2]), q, new THREE.Vector3(v.size, v.size * (v.yScale ?? 1), v.size));
}

export interface VoxelSet {
  mesh: THREE.InstancedMesh;
  /** The element id instance `i` stands for, or undefined when it is not a pick target. */
  idAt(instanceId: number): string | undefined;
  /** The instance that stands for an element id, or -1. */
  instanceOf(id: string): number;
  dispose(): void;
}

/** One instanced mesh of shaded cubes; opacity below 1 makes it translucent and stops it writing depth. */
export function voxels(name: string, list: readonly Voxel[], opacity = 1): VoxelSet {
  const geometry = shadedCube();
  const material = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, transparent: opacity < 1, opacity, depthWrite: opacity >= 1 });
  const mesh = new THREE.InstancedMesh(geometry, material, Math.max(1, list.length));
  mesh.name = name;
  mesh.count = list.length;
  const m = new THREE.Matrix4(), c = new THREE.Color();
  list.forEach((v, i) => {
    mesh.setMatrixAt(i, voxelMatrix(v, m));
    mesh.setColorAt(i, c.set(v.colour));
  });
  mesh.frustumCulled = false;
  mesh.userData.kit = 'voxel';
  const ids = list.map((v) => v.id);
  if (ids.some((id) => id !== undefined)) mesh.userData.ids = ids.map((id) => id ?? '');
  return {
    mesh,
    idAt: (instanceId) => ids[instanceId],
    instanceOf: (id) => ids.indexOf(id),
    dispose() { geometry.dispose(); material.dispose(); },
  };
}

/** The 12 edges of a voxel as segment end points, world units (honours yaw and yScale). */
export function cubeEdgePoints(v: Voxel): [number[], number[]][] {
  const h = v.size / 2, hy = h * (v.yScale ?? 1), c = Math.cos(v.yaw ?? 0), s = Math.sin(v.yaw ?? 0);
  const p = (x: number, y: number, z: number) => [v.at[0]! + x * c + z * s, v.at[1]! + y, v.at[2]! - x * s + z * c];
  const out: [number[], number[]][] = [];
  for (const a of [-1, 1]) for (const b of [-1, 1]) {
    out.push([p(-h, a * hy, b * h), p(h, a * hy, b * h)]);
    out.push([p(a * h, -hy, b * h), p(a * h, hy, b * h)]);
    out.push([p(a * h, b * hy, -h), p(a * h, b * hy, h)]);
  }
  return out;
}

/** A voxel's 12 edges into an ink: the outline that reads as a voxel at any size. */
export function cubeEdges(ink: Ink, v: Voxel, widthPx: number, alpha: number, haloAlpha = 0.12) {
  for (const [a, b] of cubeEdgePoints(v)) ink.seg(a, b, widthPx, alpha, haloAlpha);
}
