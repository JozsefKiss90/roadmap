/**
 * L1.4 rim-glow, the pure half: where the band lies and which arc a hover tints. No three.js.
 * Radii in layout units, angles in radians as the layout maths (0 at world −z, clockwise from above).
 */
import { RADII } from '../../layout/index.ts';

/** The band: from just beyond the plates (and so the cluster cartouches) out toward the inner orbit. */
export const RIM_BAND = { inner: RADII.plateOuter + 4, peak: RADII.plateOuter + 14, outer: 520 } as const;

export interface RimArc { id: string; a0: number; a1: number }

/** The arc a hover tints: the hovered tier's wedge, or null (no hover, a node, or the notes wedge). */
export function hoveredArc(wedges: readonly { id: string; a0: number; a1: number; notes?: boolean }[], hover: string | null | undefined): RimArc | null {
  if (!hover) return null;
  const w = wedges.find((each) => each.id === hover && !each.notes);
  return w ? { id: w.id, a0: w.a0, a1: w.a1 } : null;
}
