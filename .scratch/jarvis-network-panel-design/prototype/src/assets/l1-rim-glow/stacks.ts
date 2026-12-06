/**
 * L1.4 tier stacks (spec revision 3, D9): where each implemented tool's cube goes. Pure, no
 * three.js; the S0 drawing's placement (`tierStacks` in src/direction-s0/drawings.ts at 34c04d6, removed by ticket 40), as data. The
 * spacing factors are in src/look/assets/l1-rim-glow.ts (`stack`).
 */
import { polar, RADII, S } from '../../layout/index.ts';
import own from '../../look/assets/l1-rim-glow.ts';
import { valueOf } from '../../look/param.ts';

const STACK = own.params.stack;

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
  const step = (size * valueOf(STACK.columnGap)) / (RADII.halos[0] * S + valueOf(STACK.columnPad));
  for (let k = 0; k < count; k += 1) {
    const column = Math.floor(k / STACK_HEIGHT), row = k % STACK_HEIGHT;
    const a = mid + (column - 0.5) * step;
    const [x, , z] = polar(a, STACK_R, 0);
    out.push({ column, row, a, at: [x, size * (row + 0.5) * valueOf(STACK.rowGap), z], yaw: -a });
  }
  return out;
}
