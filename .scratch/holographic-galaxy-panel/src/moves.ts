/**
 * The REZ moves that are not a number in today's look: what the copied line shader
 * (overrides/look/lines.ts) and the frame patch (patch.ts) do to a drawn object, by its name.
 *
 * Every field is named in L3.5's vocabulary (look/assets/l3-rez-bipyramid.ts), the terms PROMPT.md
 * asks every asset's change to be expressed in:
 *
 *   shimmer     face.shimmer's role: the depth of the brightness beat (on the shared pulse, pulse.ts)
 *   shimmerPx   the same beat as extra core width, CSS px (a few px at most)
 *   hot         hotThreshold's role: the share of the core pushed to white-hot
 *   band        band.*: a brighter stretch travelling outward (emission gain, speed in periods per
 *               second, period in world units, width as a share of the period)
 *   additive    fixed.blending 'additive' (L3.5's own), with no depth write
 *
 * changes.md lists each row with the look param it would become in src/look/assets/<asset>.ts.
 */
export interface Band { emission: number; speed: number; period: number; width: number }
export interface LineMove { shimmer: number; shimmerPx: number; hot: number; band: Band }

const NO_BAND: Band = Object.freeze({ emission: 0, speed: 0, period: 1, width: 0.25 });
const STILL: LineMove = Object.freeze({ shimmer: 0, shimmerPx: 0, hot: 0, band: NO_BAND });

/** A row: the asset's code, and its move. */
export interface Row { code: string; move: Partial<LineMove> }

/** Vector lines (look.lines), by the line's name. A name ending in ':' matches every name it starts. */
export const LINE_MOVES: Readonly<Record<string, Row>> = Object.freeze({
  // the hero: laser edges with a hot white core and a narrow coloured bloom, beating on the pulse
  'crystals:edges': { code: 'L4.1', move: { shimmer: 0.3, shimmerPx: 0.5, hot: 0.4 } },
  // unlit: the same beat, no hot core (its luminance stays under a third of the lit edge's)
  'crystals:edges-unlit': { code: 'L4.1', move: { shimmer: 0.3, shimmerPx: 0.25 } },
  // the glint becomes a laser pulse running along its edge
  'crystals:glint': { code: 'L4.1', move: { hot: 1 } },
  'crystals:pulse': { code: 'L4.1', move: { hot: 0.5 } },
  'sigil-ring:outline': { code: 'L2.3', move: { shimmer: 0.35, shimmerPx: 0.5 } },
  'constellation-arcs': { code: 'L4.2', move: { shimmer: 0.4, shimmerPx: 0.5 } },
  'tool-star:outline': { code: 'L5.1', move: { hot: 0.6 } },
  'need-glyph': { code: 'L5.2', move: { hot: 0.35 } },
  'free-note': { code: 'L5.5', move: { hot: 0.7 } },
  'serve-arcs': { code: 'L7.1', move: { hot: 0.5, band: { emission: 1.5, speed: 0.6, period: 1.6, width: 0.25 } } },
  'one-hop beams': { code: 'L7.2', move: { hot: 0.6 } },
  'two-hop beams': { code: 'L7.2', move: { hot: 0.4 } },
  'focus-halo:': { code: 'L8.2', move: { shimmer: 0.4, shimmerPx: 0.75 } },
});

export function lineRow(name: string): Row | null {
  if (LINE_MOVES[name]) return LINE_MOVES[name]!;
  const prefix = Object.keys(LINE_MOVES).find((key) => key.endsWith(':') && name.startsWith(key));
  return prefix ? LINE_MOVES[prefix]! : null;
}

/** The move a line of this name makes: STILL (today's line) for a name with no row. */
export function lineMove(name: string): LineMove {
  const move = lineRow(name)?.move ?? {};
  return { ...STILL, ...move, band: { ...NO_BAND, ...(move.band ?? {}) } };
}

/** Moves on other materials, by object name: applied once, by the frame patch. */
export interface MaterialMove { code: string; additive?: boolean; shimmer?: number; hot?: number; band?: Band }

export const MATERIAL_MOVES: Readonly<Record<string, MaterialMove>> = Object.freeze({
  'orbit-halos:specks': { code: 'L3.2', additive: true },
  'shooting-star:packet': { code: 'L0.4', additive: true },
  'hover-reticle:brackets': { code: 'L8.1', shimmer: 0.4 },
  'meander-border:spoke-tiles': { code: 'L2.2', hot: 0.2 },
  // the authority tiles: a band travelling round each ring, as the pyramid band travels its faces
  // (period in radians here: one band per ring, a seventh of a turn wide)
  'authority-rings:tiles': { code: 'L3.1', band: { emission: 1.6, speed: 0.08, period: Math.PI * 2, width: 0.14 } },
});

/**
 * The hero crystal's glass (L4.1, L5.3), in L3.5's terms: `chroma` is the depth of the view-angle
 * colour shift (face.fresnel's role: it lives at the rim), `scan` is L3.5's band as one scanline
 * drifting up (emission gain, speed in periods per second, period in world units, width share),
 * `additiveFront` is fixed.blending 'additive' on the front pass. The colours are existing palette roles.
 */
export const CRYSTAL_GLASS = Object.freeze({
  chroma: 0.35,
  scan: Object.freeze({ emission: 0.9, speed: 0.12, period: 0.9, width: 0.06 }),
  additiveFront: true,
  colours: Object.freeze({ cyan: 'rimGlowCyan', magenta: 'rimGlowMagenta' }),
});
