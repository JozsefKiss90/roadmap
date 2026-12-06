/**
 * L1.4 tier stacks (spec revision 3, D9): where each implemented tool's cube goes. Pure, no
 * three.js; the S0 drawing's placement (`tierStacks` in src/direction-s0/drawings.ts), as data.
 */
import { polar, RADII } from '../../layout/index.ts';

/** Six cubes high, then the next column (D9). */
export const STACK_HEIGHT = 6;
/** The stacks' radius, layout units: just outside the inner halo (D9: halos[0] + 10). */
export const STACK_R = RADII.halos[0] + 10;

export interface StackCube {
  column: number;
  row: number;
  /** Its angle, radians. */
  a: number;
  /** Its centre, world units. */
  at: [number, number, number];
  /** Its turn about y: the faces yawed to the radius. */
  yaw: number;
}

/** The `count` cubes of one tier's stack, round the tier's mid angle `mid`, each `size` world units. */
export function stackCubes(count: number, mid: number, size: number): StackCube[] {
  const out: StackCube[] = [];
  // the S0 column spacing: a little over a cube's width along the arc
  const step = (size * 1.08) / (RADII.halos[0] * 0.01 + 0.2);
  for (let k = 0; k < count; k += 1) {
    const column = Math.floor(k / STACK_HEIGHT), row = k % STACK_HEIGHT;
    const a = mid + (column - 0.5) * step;
    const [x, , z] = polar(a, STACK_R, 0);
    out.push({ column, row, a, at: [x, size * (row + 0.5) * 1.04, z], yaw: -a });
  }
  return out;
}
