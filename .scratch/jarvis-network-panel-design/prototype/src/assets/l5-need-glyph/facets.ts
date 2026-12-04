/**
 * Faceted crystal geometry for the free-placed kinds (L5.2 need-glyph, L5.5 free-note), in the craft
 * of the tool star (L5.1): flat-shaded facets whose laser edges are drawn in the shader from
 * per-vertex barycentrics. Unlike the star's triangles, these facets are polygons (quads, hexagons),
 * so the diagonals a fan triangulation adds are hidden: a barycentric component is raised by 1 on
 * every vertex of a triangle whose opposite edge is internal, so it never reaches the edge line.
 *
 * Pure three.js, no React, no DOM. Also: the billboard vertex snippet both kinds share (each glyph
 * turns about y to face the camera, so its silhouette always reads face-on), and a silhouette
 * measure used by the Node test that holds the three kinds apart by shape alone.
 */
import * as THREE from 'three';

export type P3 = readonly [number, number, number];
/** One flat facet: a convex polygon, the part it belongs to (a shader attribute), and a point inside its solid. */
export interface Facet { pts: readonly P3[]; part?: number; inside: P3 }

const sub = (a: P3, b: P3): P3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: P3, b: P3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** A polygon's normal by Newell's method (any winding, any convex n-gon). */
function newell(pts: readonly P3[]): P3 {
  let x = 0, y = 0, z = 0;
  pts.forEach((p, i) => {
    const q = pts[(i + 1) % pts.length]!;
    x += (p[1] - q[1]) * (p[2] + q[2]);
    y += (p[2] - q[2]) * (p[0] + q[0]);
    z += (p[0] - q[0]) * (p[1] + q[1]);
  });
  const l = Math.hypot(x, y, z) || 1;
  return [x / l, y / l, z / l];
}

/** Non-indexed geometry with flat normals, edge barycentrics (`bary`) and a per-vertex `part`. */
export function facetedGeometry(facets: readonly Facet[]): THREE.BufferGeometry {
  const position: number[] = [], normal: number[] = [], bary: number[] = [], part: number[] = [];
  for (const f of facets) {
    let pts = [...f.pts];
    let n = newell(pts);
    if (dot(n, sub(pts[0]!, f.inside)) < 0) { pts = pts.reverse(); n = [-n[0], -n[1], -n[2]]; }
    const k = pts.length;
    for (let i = 1; i < k - 1; i++) {
      const tri = [pts[0]!, pts[i]!, pts[i + 1]!];
      // the edge opposite each vertex: (i, i+1) is always the polygon's; (i+1, 0) only for the last fan
      // triangle; (0, i) only for the first. Hidden edges lift their barycentric by 1.
      const hide: P3 = [0, i + 1 === k - 1 ? 0 : 1, i === 1 ? 0 : 1];
      const b: P3[] = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
      tri.forEach((p, j) => {
        position.push(p[0], p[1], p[2]);
        normal.push(n[0], n[1], n[2]);
        bary.push(b[j]![0] + hide[0], b[j]![1] + hide[1], b[j]![2] + hide[2]);
        part.push(f.part ?? 0);
      });
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  g.setAttribute('bary', new THREE.Float32BufferAttribute(bary, 3));
  g.setAttribute('aPart', new THREE.Float32BufferAttribute(part, 1));
  g.computeBoundingSphere();
  return g;
}

/** An axis-aligned box as six facets. */
export function box(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, part = 0): Facet[] {
  const c: P3 = [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2];
  const q = (...pts: P3[]): Facet => ({ pts, part, inside: c });
  return [
    q([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]), q([x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [x1, y0, z0]),
    q([x0, y1, z0], [x0, y1, z1], [x1, y1, z1], [x1, y1, z0]), q([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]),
    q([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]), q([x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1]),
  ];
}

/** A prism between two parallel convex sections (same vertex count, matching order): sides and caps. */
export function prism(bottom: readonly P3[], top: readonly P3[], part = 0): Facet[] {
  const all = [...bottom, ...top];
  const inside: P3 = [0, 1, 2].map((k) => all.reduce((s, p) => s + p[k]!, 0) / all.length) as unknown as P3;
  const n = bottom.length;
  const out: Facet[] = [{ pts: bottom, part, inside }, { pts: top, part, inside }];
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    out.push({ pts: [bottom[i]!, bottom[j]!, top[j]!, top[i]!], part, inside });
  }
  return out;
}

/**
 * The vertex shader's billboard: turns the glyph about its own y axis to face the camera, from the
 * instance's world centre. Declares `mat3 face` for the caller to apply to position and normal.
 */
export const billboardGlsl = /* glsl */ `
  vec4 centre = modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
  vec2 toEye = cameraPosition.xz - centre.xz;
  float yaw = length(toEye) > 1e-5 ? atan(toEye.x, toEye.y) : 0.0;
  float cy = cos(yaw), sy = sin(yaw);
  mat3 face = mat3(cy, 0.0, -sy, 0.0, 1.0, 0.0, sy, 0.0, cy);
`;

/** The facet edge line in the fragment shader, 1 on an edge, from the varying `vBary`. */
export const edgeGlsl = /* glsl */ `
  float edgeLine(vec3 b, float width) {
    float e = min(min(b.x, b.y), b.z);
    float w = fwidth(e);
    return 1.0 - smoothstep(width, width + w * 1.5, e);
  }
`;

/**
 * A geometry's silhouette seen face-on (looking down −z, the way the billboard shows it), as a
 * `size × size` occupancy grid over its own bounding square, plus its aspect (height over width) and
 * how many enclosed holes it has. For the Node test that tells the kinds apart by shape alone.
 */
export function silhouette(geometry: THREE.BufferGeometry, size = 64, only?: (part: number) => boolean) {
  const pos = geometry.getAttribute('position'), part = geometry.getAttribute('aPart');
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  const keep = (i: number) => !only || !part || only(part.getX(i));
  for (let i = 0; i < pos.count; i++) {
    if (!keep(i)) continue;
    x0 = Math.min(x0, pos.getX(i)); x1 = Math.max(x1, pos.getX(i)); y0 = Math.min(y0, pos.getY(i)); y1 = Math.max(y1, pos.getY(i));
  }
  const w = x1 - x0, h = y1 - y0, side = Math.max(w, h);
  const ox = x0 - (side - w) / 2, oy = y0 - (side - h) / 2;
  const grid = new Uint8Array(size * size);
  const px = (x: number) => ((x - ox) / side) * size, py = (y: number) => ((y - oy) / side) * size;
  for (let t = 0; t < pos.count; t += 3) {
    if (!keep(t)) continue;
    const a = [px(pos.getX(t)), py(pos.getY(t))], b = [px(pos.getX(t + 1)), py(pos.getY(t + 1))], c = [px(pos.getX(t + 2)), py(pos.getY(t + 2))];
    const area = (b[0]! - a[0]!) * (c[1]! - a[1]!) - (c[0]! - a[0]!) * (b[1]! - a[1]!);
    if (Math.abs(area) < 1e-9) continue;
    const gx0 = Math.max(0, Math.floor(Math.min(a[0]!, b[0]!, c[0]!))), gx1 = Math.min(size - 1, Math.ceil(Math.max(a[0]!, b[0]!, c[0]!)));
    const gy0 = Math.max(0, Math.floor(Math.min(a[1]!, b[1]!, c[1]!))), gy1 = Math.min(size - 1, Math.ceil(Math.max(a[1]!, b[1]!, c[1]!)));
    for (let gy = gy0; gy <= gy1; gy++) for (let gx = gx0; gx <= gx1; gx++) {
      const x = gx + 0.5, y = gy + 0.5;
      const w0 = (b[0]! - x) * (c[1]! - y) - (c[0]! - x) * (b[1]! - y);
      const w1 = (c[0]! - x) * (a[1]! - y) - (a[0]! - x) * (c[1]! - y);
      const w2 = (a[0]! - x) * (b[1]! - y) - (b[0]! - x) * (a[1]! - y);
      if ((w0 >= 0 && w1 >= 0 && w2 >= 0) || (w0 <= 0 && w1 <= 0 && w2 <= 0)) grid[gy * size + gx] = 1;
    }
  }
  // holes: empty regions not reachable from the border
  const seen = new Uint8Array(size * size);
  const flood = (start: number) => {
    const stack = [start];
    seen[start] = 1;
    while (stack.length) {
      const k = stack.pop()!, x = k % size, y = (k - x) / size;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= size || ny >= size) continue;
        const j = ny * size + nx;
        if (!seen[j] && !grid[j]) { seen[j] = 1; stack.push(j); }
      }
    }
  };
  for (let i = 0; i < size; i++) for (const k of [i, (size - 1) * size + i, i * size, i * size + size - 1]) if (!grid[k] && !seen[k]) flood(k);
  let holes = 0;
  for (let k = 0; k < size * size; k++) if (!grid[k] && !seen[k]) { holes++; flood(k); }
  return { grid, size, aspect: h / w, holes, fill: grid.reduce((s, v) => s + v, 0) / (size * size) };
}

/** Intersection over union of two silhouettes' grids. */
export function overlap(a: { grid: Uint8Array }, b: { grid: Uint8Array }): number {
  let both = 0, either = 0;
  for (let k = 0; k < a.grid.length; k++) { both += a.grid[k]! & b.grid[k]!; either += a.grid[k]! | b.grid[k]!; }
  return either ? both / either : 0;
}
