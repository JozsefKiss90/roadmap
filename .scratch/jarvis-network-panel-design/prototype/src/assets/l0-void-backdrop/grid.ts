/**
 * L0.1 v3's ground grid (spec revision 3, D8; ticket 33): the lattice the void's fragment shader
 * draws, and `gridAt`, its CPU twin for Node tests and for the L0.4 packet, which glides along the
 * same lines. The two are written side by side so they change together.
 *
 * Per fragment: the view ray from the camera meets the plane y = −depth at distance t; there the
 * lattice of `cell` is a line where the point lies within one pixel's footprint (fwidth) of a cell
 * edge. It is faded by distance (whole at nearT, gone at farT), faded out as the footprint grows from
 * denseFrom to denseTo of a cell (no moiré), and shown only as the ray dips below the horizon.
 */
import own from '../../look/assets/l0-void-backdrop.ts';

const G = own.params.grid;
const smoothstep = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** The grid's numbers as the shader's uniforms: a float each. */
export const GRID_UNIFORMS = Object.freeze({
  uDepth: G.depth.value, uCell: G.cell.value, uNearT: G.nearT.value, uFarT: G.farT.value,
  uDenseFrom: G.denseFrom.value, uDenseTo: G.denseTo.value, uHorizonFrom: G.horizonFrom.value, uHorizonTo: G.horizonTo.value,
});

/** The world height of the ground plane. */
export const GROUND_Y = -G.depth.value;
/** The lattice cell, world units: a line every `GRID_CELL` along x and z. */
export const GRID_CELL = G.cell.value;

/** The fragment shader's lattice: `vec2 grid(vec3 d)` gives (line, strength) for the view direction d. */
export const GRID_GLSL = /* glsl */ `
  uniform float uDepth, uCell, uNearT, uFarT, uDenseFrom, uDenseTo, uHorizonFrom, uHorizonTo;
  vec2 grid(vec3 d) {
    float t = (-uDepth - cameraPosition.y) / min(d.y, -1e-4);
    vec2 p = (cameraPosition.xz + d.xz * t) / uCell;
    vec2 w = fwidth(p);
    vec2 g = abs(fract(p - 0.5) - 0.5) / max(w, vec2(1e-5));
    float line = 1.0 - min(min(g.x, g.y), 1.0);
    float near = 1.0 - smoothstep(uNearT, uFarT, t);
    float dense = 1.0 - smoothstep(uDenseFrom, uDenseTo, max(w.x, w.y));
    float below = smoothstep(uHorizonFrom, uHorizonTo, d.y);
    return vec2(line, near * dense * below);
  }
`;

export interface GridSample {
  /** 1 on a lattice line, falling to 0 one pixel's footprint away. */
  line: number;
  /** The fades: distance, density and horizon (0 to 1). */
  strength: number;
  /** How near the colour is to space.gridNear (1) rather than space.gridFar (0): the distance fade. */
  near: number;
  /** Where the ray meets the ground, world units (null above the horizon). */
  at: [number, number, number] | null;
}

/**
 * The lattice as the shader draws it, for a camera at `camera`, the unit view direction `d`, and a
 * pixel footprint of `cellsPerPx` cells (the shader's fwidth, the same on both axes here).
 */
export function gridAt(camera: readonly number[], d: readonly number[], cellsPerPx: number): GridSample {
  const t = (-G.depth.value - camera[1]!) / Math.min(d[1]!, -1e-4);
  const px = (camera[0]! + d[0]! * t) / G.cell.value, pz = (camera[2]! + d[2]! * t) / G.cell.value;
  const w = Math.max(cellsPerPx, 1e-5);
  const edge = (v: number) => Math.abs(v - 0.5 - Math.floor(v - 0.5) - 0.5) / w;
  const line = 1 - Math.min(edge(px), edge(pz), 1);
  const near = 1 - smoothstep(G.nearT.value, G.farT.value, t);
  const dense = 1 - smoothstep(G.denseFrom.value, G.denseTo.value, cellsPerPx);
  const below = smoothstep(G.horizonFrom.value, G.horizonTo.value, d[1]!);
  const strength = near * dense * below;
  return { line, strength: strength > 0 ? strength : 0, near, at: d[1]! < 0 ? [camera[0]! + d[0]! * t, -G.depth.value, camera[2]! + d[2]! * t] : null };
}
