/**
 * A tiny stroke rasteriser in plain code, so the look's textures need no canvas, no font and no
 * network, and Node can test them. A path is a polyline; a stroke is every pixel within half the
 * line width of a segment, antialiased over one pixel, with round caps and joins.
 */

/** RGBA, 8 bits a channel, rows top-down (as an image is read). */
export interface Raster {
  width: number;
  height: number;
  data: Uint8Array;
}

export type Point = readonly [number, number];
export type Path = readonly Point[];

export function blank(width: number, height: number): Raster {
  return { width, height, data: new Uint8Array(width * height * 4) };
}

function segmentDistance(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const dx = bx - ax;
  const dy = by - ay;
  const len = dx * dx + dy * dy;
  const t = len === 0 ? 0 : Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

/**
 * Strokes paths (in pixel coordinates) into a white raster, coverage in alpha, inside the box
 * [x0, x1) × [y0, y1). With `wrapX`, the box tiles horizontally with that period, so a stroke that
 * crosses one edge comes back in at the other.
 */
export function stroke(
  raster: Raster,
  paths: readonly Path[],
  lineWidth: number,
  box: { x0: number; y0: number; x1: number; y1: number } = { x0: 0, y0: 0, x1: raster.width, y1: raster.height },
  wrapX = 0,
): Raster {
  const half = lineWidth / 2;
  const segments: number[][] = [];
  for (const path of paths) {
    for (let i = 0; i + 1 < path.length; i += 1) {
      const [ax, ay] = path[i]!;
      const [bx, by] = path[i + 1]!;
      for (const shift of wrapX ? [-wrapX, 0, wrapX] : [0]) segments.push([ax + shift, ay, bx + shift, by]);
    }
  }
  for (let y = box.y0; y < box.y1; y += 1) {
    for (let x = box.x0; x < box.x1; x += 1) {
      const cx = x + 0.5;
      const cy = y + 0.5;
      let d = Infinity;
      for (const [ax, ay, bx, by] of segments) {
        // Cheap reject before the exact distance.
        if (Math.min(ax!, bx!) - half - 1 > cx || Math.max(ax!, bx!) + half + 1 < cx || Math.min(ay!, by!) - half - 1 > cy || Math.max(ay!, by!) + half + 1 < cy) continue;
        d = Math.min(d, segmentDistance(cx, cy, ax!, ay!, bx!, by!));
      }
      const coverage = Math.max(0, Math.min(1, half - d + 0.5));
      if (coverage <= 0) continue;
      const at = (y * raster.width + x) * 4;
      const a = Math.round(coverage * 255);
      raster.data[at] = 255;
      raster.data[at + 1] = 255;
      raster.data[at + 2] = 255;
      raster.data[at + 3] = Math.max(raster.data[at + 3]!, a);
    }
  }
  return raster;
}

/** Points along a circular arc, angles in degrees, counter-clockwise on screen (y down). */
export function arc(cx: number, cy: number, r: number, fromDeg: number, toDeg: number, steps = 24): Point[] {
  const out: Point[] = [];
  for (let i = 0; i <= steps; i += 1) {
    const a = ((fromDeg + ((toDeg - fromDeg) * i) / steps) * Math.PI) / 180;
    out.push([cx + r * Math.cos(a), cy - r * Math.sin(a)]);
  }
  return out;
}

/** Points along a quadratic Bézier. */
export function quad(from: Point, control: Point, to: Point, steps = 16): Point[] {
  const out: Point[] = [];
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    const u = 1 - t;
    out.push([u * u * from[0] + 2 * u * t * control[0] + t * t * to[0], u * u * from[1] + 2 * u * t * control[1] + t * t * to[1]]);
  }
  return out;
}
