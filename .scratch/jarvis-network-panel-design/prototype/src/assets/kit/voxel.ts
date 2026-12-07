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

/**
 * The glass finish (the owner's request of 2026-12-07: "glass-like and slightly transparent"): a voxel
 * whose faces are see-through and whose 12 edges are crisp and bright, about `edgePx` CSS px wide at any
 * size (screen-space derivatives of the unit cube's coordinates), with a diagonal glint on its top face.
 * The face shades still apply, so it still reads lit from above.
 */
export interface GlassFinish {
  /** The faces' alpha: see-through. */
  body: number;
  /** The edges' alpha. */
  edge: number;
  /** The edges' width, CSS px (device px × the pixel ratio is close enough at the panel's DPRs). */
  edgePx: number;
  /** How much brighter an edge is than the face, in the voxel's own hue (the edge is × (1 + 2 × edgeLift)). */
  edgeLift: number;
  /** The top face's glint: added brightness on its diagonal. */
  sheen: number;
}

const glassVertex = /* glsl */ `
  varying vec3 vGlassLocal;
  varying float vGlassTop;
`;
const glassFragment = /* glsl */ `
  uniform float uGlassBody;
  uniform float uGlassEdge;
  uniform float uGlassEdgePx;
  uniform float uGlassLift;
  uniform float uGlassSheen;
  varying vec3 vGlassLocal;
  varying float vGlassTop;
`;
/** The finish applied to a material: its faces see-through, its edges bright. */
function applyGlass(material: THREE.MeshBasicMaterial, finish: GlassFinish): void {
  material.transparent = true;
  material.depthWrite = false;
  material.userData.glass = { ...finish };
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {
      uGlassBody: { value: finish.body }, uGlassEdge: { value: finish.edge }, uGlassEdgePx: { value: finish.edgePx },
      uGlassLift: { value: finish.edgeLift }, uGlassSheen: { value: finish.sheen },
    });
    shader.vertexShader = glassVertex + shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vGlassLocal = position;
      vGlassTop = step(0.5, normal.y);`);
    shader.fragmentShader = glassFragment + shader.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      {
        vec3 a = abs(vGlassLocal);
        vec3 px = (0.5 - a) / max(fwidth(vGlassLocal), vec3(1e-6));
        float d = (a.x >= a.y && a.x >= a.z) ? min(px.y, px.z) : (a.y >= a.z ? min(px.x, px.z) : min(px.x, px.y));
        float edge = 1.0 - smoothstep(uGlassEdgePx * 0.5, uGlassEdgePx, d);
        float glint = vGlassTop * (1.0 - smoothstep(0.0, 0.22, abs(vGlassLocal.x - vGlassLocal.z + 0.1)));
        vec3 body = diffuseColor.rgb * (1.0 + glint * uGlassSheen);
        // brighter, in the voxel's own hue: a glass edge catching the light, not a white outline
        vec3 rim = diffuseColor.rgb * (1.0 + 2.0 * uGlassLift);
        diffuseColor.rgb = mix(body, rim, edge);
        diffuseColor.a = mix(uGlassBody + glint * uGlassSheen * 0.2, uGlassEdge, edge);
      }`);
  };
  material.customProgramCacheKey = () => `glass-voxel:${finish.body}:${finish.edge}:${finish.edgePx}:${finish.edgeLift}:${finish.sheen}`;
}

/**
 * One instanced mesh of shaded cubes; opacity below 1 makes it translucent and stops it writing depth.
 * With a glass finish the faces are see-through and the edges bright (`opacity` is then ignored).
 */
export function voxels(name: string, list: readonly Voxel[], opacity = 1, glass?: GlassFinish): VoxelSet {
  const geometry = shadedCube();
  const material = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, transparent: opacity < 1, opacity, depthWrite: opacity >= 1 });
  if (glass) applyGlass(material, glass);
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

/** A glass finish from a look's `glass` params ({ body, edge, edgePx, edgeLift, sheen }, each a param). */
export function glassOf(params: Readonly<Record<keyof GlassFinish, { value: number }>>): GlassFinish {
  return { body: params.body.value, edge: params.edge.value, edgePx: params.edgePx.value, edgeLift: params.edgeLift.value, sheen: params.sheen.value };
}

/**
 * Makes a voxel set glow as the lit dial does (L2.3): on the bloom layer as a partial member, whose
 * bloom source pass draws each voxel in its own colour times `emission` (the screen draws it at 1).
 * Call `refresh()` after changing the instance colours (a theme change).
 */
export function glowingVoxels(set: VoxelSet, bloomLayer: number, emission: number): { refresh(): void; emission: number } {
  const mesh = set.mesh;
  const screen = mesh.instanceColor!;
  const source = new THREE.InstancedBufferAttribute(new Float32Array(screen.array.length), 3);
  const refresh = () => {
    for (let i = 0; i < screen.array.length; i += 1) source.array[i] = screen.array[i]! * emission;
    source.needsUpdate = true;
  };
  refresh();
  mesh.layers.enable(bloomLayer);
  mesh.userData.bloomSource = (on: boolean) => { mesh.instanceColor = on ? source : screen; };
  return { refresh, emission };
}
