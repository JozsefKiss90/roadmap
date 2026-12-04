/**
 * L1.4 rim, the pure half: where the arch lies, its carved cross-section, and which arc a hover
 * tints. No three.js. Radii in layout units, heights in world units, angles in radians as the layout
 * maths (0 at world −z, clockwise from above).
 *
 * v2 (changed by the owner, 2026-12-04, ticket 19): "a carved obsidian circular arch". The rim is a
 * full ring whose cross-section is a carved, arched moulding: a stepped plinth on each side, a cove
 * up to a half-round bead, and a narrow channel cut along the bead's crest (where a tier hover's
 * gold runs). It stands between the two dotted orbits, clear of the sigil bezel and the cluster gems.
 */
import { RADII } from '../../layout/index.ts';

/** The arch's ring: from just outside the inner orbit to just inside the outer one (layout units). */
export const RIM_BAND = { inner: RADII.halos[0] + 6, peak: (RADII.halos[0] + RADII.halos[1]) / 2 - 2, outer: RADII.halos[1] - 6 } as const;

/** The crest's height above the plane, world units: low enough to hide neither orbit from the panel's camera. */
export const ARCH_HEIGHT = 0.11;

/**
 * One run of the profile: points (r in layout units, y in world units) from the inner foot outward,
 * smooth inside a run, a hard carved edge where two runs meet. `part` names what the run is, for the
 * shader: 0 plinth and outer ledge, 1 cove and bead, 2 the crest channel, 3 the inner ledge, where the
 * edge line runs.
 */
export interface ProfileRun { part: 0 | 1 | 2 | 3; pts: readonly (readonly [number, number])[] }

/** The bead: a half ellipse over [r0, r1], rising from y0 to the crest, sampled in `steps`. */
function bead(r0: number, r1: number, y0: number, top: number, steps: number, from = 0, to = 1): [number, number][] {
  const out: [number, number][] = [];
  for (let i = 0; i <= steps; i++) {
    const t = from + ((to - from) * i) / steps;
    const angle = Math.PI * (1 - t);
    out.push([(r0 + r1) / 2 + ((r1 - r0) / 2) * Math.cos(angle), y0 + (top - y0) * Math.sin(angle)]);
  }
  return out;
}

/**
 * The carved cross-section, inner foot to outer foot: plinth step, ledge (the edge line sits on it),
 * cove, bead to the crest channel, the channel, the bead's outer half, ledge, plinth step.
 */
export function archProfile(): ProfileRun[] {
  const { inner: a, outer: b } = RIM_BAND;
  const H = ARCH_HEIGHT;
  const plinth = 0.016, ledge = 0.026;
  const beadIn = a + 7, beadOut = b - 7;
  const mid = (beadIn + beadOut) / 2, channel = 2.2; // the channel's half width, layout units
  const span = (beadOut - beadIn) / 2;
  const tIn = 0.5 - channel / (2 * span), tOut = 0.5 + channel / (2 * span);
  const crest = bead(beadIn, beadOut, ledge, H, 24, tIn, tIn)[0]!;
  const crestOut = bead(beadIn, beadOut, ledge, H, 24, tOut, tOut)[0]!;
  const floor = H - 0.014;
  return [
    { part: 0, pts: [[a, 0], [a, plinth]] },
    { part: 0, pts: [[a, plinth], [a + 2.5, plinth]] },
    { part: 0, pts: [[a + 2.5, plinth], [a + 3, ledge]] },
    { part: 3, pts: [[a + 3, ledge], [a + 5, ledge]] },
    { part: 1, pts: [[a + 5, ledge], [a + 6, ledge - 0.006], [beadIn, ledge]] },
    { part: 1, pts: bead(beadIn, beadOut, ledge, H, 12, 0, tIn) },
    { part: 2, pts: [crest, [mid - channel * 0.5, floor], [mid + channel * 0.5, floor], crestOut] },
    { part: 1, pts: bead(beadIn, beadOut, ledge, H, 12, tOut, 1) },
    { part: 1, pts: [[beadOut, ledge], [b - 6, ledge - 0.006], [b - 5, ledge]] },
    { part: 0, pts: [[b - 5, ledge], [b - 3, ledge]] },
    { part: 0, pts: [[b - 3, ledge], [b - 2.5, plinth]] },
    { part: 0, pts: [[b - 2.5, plinth], [b, plinth]] },
    { part: 0, pts: [[b, plinth], [b, 0]] },
  ];
}

export interface RimArc { id: string; a0: number; a1: number }

/** The arc a hover tints: the hovered tier's wedge, or null (no hover, a node, or the notes wedge). */
export function hoveredArc(wedges: readonly { id: string; a0: number; a1: number; notes?: boolean }[], hover: string | null | undefined): RimArc | null {
  if (!hover) return null;
  const w = wedges.find((each) => each.id === hover && !each.notes);
  return w ? { id: w.id, a0: w.a0, a1: w.a1 } : null;
}
