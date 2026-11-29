/**
 * Page 7, "The visible exposure is a fifth of the whole": Project Iceberg's two exposure shares as one iceberg.
 * This module is the one description of the iceberg that both of the page's drawings read: the still
 * (scripts/drawings/07-visible-is-a-fifth.ts writes it to diagrams/) and the 3D drawing (Iceberg3D.tsx).
 * Because both draw these solids with these words and these claim ids, the still and the moving version carry
 * the same claims (spec.md, "Motion and 3D").
 *
 * The iceberg is two faceted solids that meet at the surface: the part above it is the visible exposure, the
 * part below it the hidden exposure. Their volumes are in the ratio of the ledger's two shares
 * (ice-surface-share to ice-hidden-share): the depth of the part below is fixed, and the height of the part
 * above is solved from the volumes of the two meshes, so the proportion holds for the shapes as drawn.
 *
 * Imported by node (the draw script) as well as by the build, so it holds plain data and arithmetic only.
 */
import type { Ledger } from '../../ledger.ts';
import { claimIn } from '../../ledger.ts';

export type Vec = [number, number, number];
export type PartKey = 'visible' | 'hidden';

/** A triangle of a solid, in model units (x right and down, y left and down, z up; the surface is z = 0), wound outwards. */
export type Face = {
  part: PartKey;
  points: [Vec, Vec, Vec];
  /** False for the two caps at the surface, where the solids meet: they close the volumes and are never seen. */
  drawn: boolean;
};

/** A line of a label: words, the claim that carries them, and the run that shows the claim's value. */
export type Line = { role: 'big' | 'unit' | 'body'; text: string; claim: string; value?: { shown: string; value: number } };

export type Part = {
  key: PartKey;
  /** The glossary's name for the part. */
  name: string;
  lines: Line[];
  /** The one part in the accent. */
  focal: boolean;
  /** The ledger's share, which the volume is in proportion to. */
  share: number;
  faces: Face[];
  volume: number;
  /** Where the part's leader starts: its right extreme on one of its rings, in model units. */
  anchor: Vec;
};

/**
 * The drawing's frame, in drawing units, shared by the still and the 3D drawing: the 3D camera is set so that
 * model (0, 0, 0) lands on (ox, oy) and one model unit on one drawing unit, as iso() places it. The labels sit
 * in a column at `column`; the two shares as lengths sit in a bar at `bar`.
 */
export const VIEW = { width: 1440, height: 544, ox: 680, oy: 160, column: 1060, bar: 56 } as const;

/** The 2:1 dimetric projection of the diagram-design skill's axonometric types: model (x, y, z) to drawing (x, y). */
export const iso = ([x, y, z]: Vec): [number, number] => [VIEW.ox + x - y, VIEW.oy + (x + y) / 2 - z];

/** The projection draws a unit of height as tall as a unit along x; a camera 30° above the ground sees it √(3/2) taller. */
export const HEIGHT = Math.sqrt(2 / 3);
/** A model point in the 3D drawing's world: y is up, and heights are drawn √(2/3) as tall (see HEIGHT). */
export const world = ([x, y, z]: Vec): Vec => [x, z * HEIGHT, y];

/** The depth of the part below the surface, in model units. The height of the part above follows from the shares. */
export const DEPTH = 256;
/** Half the side of the square of water surface drawn round the iceberg. */
export const SHEET = 140;
/** The length of one percentage point of wage value in the bar of the two shares. */
export const BAR_UNIT = 20;

const SIDES = 8;
/** The rings below are written for a surface ring 100 across its radius; this brings them to the drawing's size. */
const SCALE = 0.76;
/** A cross-section: `at` is its place along its part (0 at the surface, 1 at the far end); `wobble` makes it irregular. */
type Ring = { at: number; radius: number; centre: [number, number]; wobble: number[] };
const SURFACE: Ring = { at: 0, radius: 100, centre: [0, 0], wobble: [1, 0.92, 1.05, 0.9, 1, 0.95, 1.08, 0.93] };
const ABOVE: Ring[] = [
  SURFACE,
  { at: 0.55, radius: 78, centre: [6, -4], wobble: [0.95, 1.06, 0.9, 1, 1.08, 0.92, 1, 0.96] },
  { at: 1, radius: 40, centre: [10, -8], wobble: [1, 0.9, 1.1, 0.95, 1, 1.05, 0.9, 1] },
];
const BELOW: Ring[] = [
  SURFACE,
  { at: 0.22, radius: 128, centre: [0, 0], wobble: [1, 0.94, 1.06, 0.92, 1.02, 0.96, 1.05, 0.95] },
  { at: 0.62, radius: 112, centre: [-6, 6], wobble: [0.96, 1.05, 0.93, 1.02, 1.06, 0.94, 1, 0.97] },
  { at: 1, radius: 52, centre: [-10, 8], wobble: [1, 0.92, 1.08, 0.96, 1, 1.04, 0.9, 1] },
];
/** The ring a part's leader starts from. */
const ANCHOR_RING = { visible: 1, hidden: 2 } as const;

/** A ring's corners at height z. Corner 0 points to the drawing's right (model +x, −y). */
function corners(ring: Ring, z: number): Vec[] {
  return Array.from({ length: SIDES }, (_, i) => {
    const angle = -Math.PI / 4 + (i * 2 * Math.PI) / SIDES;
    const radius = ring.radius * (ring.wobble[i] ?? 1);
    return [SCALE * (ring.centre[0] + radius * Math.cos(angle)), SCALE * (ring.centre[1] + radius * Math.sin(angle)), z] as Vec;
  });
}

/** A closed solid through its rings, `extent` tall (negative: it hangs below the surface). */
function solid(part: PartKey, rings: Ring[], extent: number): Face[] {
  const levels = rings.map((ring) => corners(ring, ring.at * extent));
  const up = extent > 0;
  const faces: Face[] = [];
  const add = (a: Vec, b: Vec, c: Vec, drawn = true) => faces.push({ part, points: [a, b, c], drawn });
  const at = (level: Vec[], i: number): Vec => level[i % SIDES] as Vec;
  for (let k = 0; k + 1 < levels.length; k += 1) {
    const [lower, upper] = (up ? [levels[k], levels[k + 1]] : [levels[k + 1], levels[k]]) as [Vec[], Vec[]];
    for (let i = 0; i < SIDES; i += 1) {
      add(at(lower, i), at(lower, i + 1), at(upper, i + 1));
      add(at(lower, i), at(upper, i + 1), at(upper, i));
    }
  }
  const cap = (level: Vec[], facesUp: boolean, drawn: boolean) => {
    const centre = [0, 1, 2].map((axis) => level.reduce((sum, point) => sum + (point[axis] ?? 0), 0) / SIDES) as Vec;
    for (let i = 0; i < SIDES; i += 1) {
      if (facesUp) add(centre, at(level, i), at(level, i + 1), drawn);
      else add(centre, at(level, i + 1), at(level, i), drawn);
    }
  };
  cap(levels[0] as Vec[], !up, false);
  cap(levels[levels.length - 1] as Vec[], up, true);
  return faces;
}

const cross = (a: Vec, b: Vec): Vec => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a: Vec, b: Vec): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const minus = (a: Vec, b: Vec): Vec => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const unit = (a: Vec): Vec => {
  const length = Math.hypot(...a) || 1;
  return [a[0] / length, a[1] / length, a[2] / length];
};

/** The volume of a closed solid wound outwards: the sum of the tetrahedra its faces make with the origin. */
export const volumeOf = (faces: Face[]): number => faces.reduce((sum, { points: [a, b, c] }) => sum + dot(a, cross(b, c)) / 6, 0);

/**
 * The camera's rest in the world: 45° round from x towards y, 30° above the ground (the 2:1 dimetric view).
 * TOWARDS points from the drawing to the camera; RIGHT and UP are the drawing's own axes.
 */
export const AZIMUTH = Math.PI / 4;
export const POLAR = Math.PI / 3;
const TOWARDS: Vec = [Math.sin(POLAR) * Math.sin(AZIMUTH), Math.cos(POLAR), Math.sin(POLAR) * Math.cos(AZIMUTH)];
const RIGHT: Vec = [Math.cos(AZIMUTH), 0, -Math.sin(AZIMUTH)];
const UP: Vec = cross(TOWARDS, RIGHT);
/** Light from the top left, a little towards the viewer, as the skill's axonometric faces are lit. */
const LIGHT: Vec = unit([0, 1, 2].map((i) => -0.5 * (RIGHT[i] ?? 0) + 0.75 * (UP[i] ?? 0) + 0.45 * (TOWARDS[i] ?? 0)) as Vec);

/** A face's outward normal in the world. Model to world swaps two axes, which turns the winding round. */
function normal({ points: [a, b, c] }: Face): Vec {
  const [p, q, r] = [world(a), world(b), world(c)];
  return unit(cross(minus(r, p), minus(q, p)));
}

/** Whether the camera at rest sees a face, and how far the face is from it (larger is nearer). */
export const facesCamera = (face: Face): boolean => dot(normal(face), TOWARDS) > 0;
export const nearness = ({ points }: Face): number => points.reduce((sum, point) => sum + dot(world(point), TOWARDS), 0) / 3;

/** The tones a face may take: the share of the part's tint (ink, or accent on the focal part) over paper. */
export const TONES = { plain: [0.02, 0.05, 0.08, 0.11, 0.14, 0.17, 0.2, 0.23], focal: [0.1, 0.14, 0.18, 0.22, 0.26, 0.3, 0.34, 0.38] } as const;
/** A face's tone, 0 (lit) to 7 (in shade), from the angle between it and the light. */
export function tone(face: Face): number {
  const away = (1 - dot(normal(face), LIGHT)) / 2;
  return Math.max(0, Math.min(TONES.plain.length - 1, Math.round(away * 1.5 * (TONES.plain.length - 1))));
}

function valueOf(ledger: Ledger, id: string): number {
  const value = claimIn(ledger, id).value;
  if (value === undefined || !Number.isFinite(value)) throw new Error(`The ledger row ${id} has no value.`);
  return value;
}

/** The right extreme of a ring as the still sees it. */
const rightmost = (points: Vec[]): Vec => points.reduce((best, point) => (point[0] - point[1] > best[0] - best[1] ? point : best));

/** The iceberg: its two parts, their words from the ledger, and their solids in proportion to the ledger's shares. */
export function iceberg(ledger: Ledger): { visible: Part; hidden: Part; rise: number } {
  const share = { visible: valueOf(ledger, 'ice-surface-share'), hidden: valueOf(ledger, 'ice-hidden-share') };
  const dollars = { visible: valueOf(ledger, 'ice-surface-dollars'), hidden: valueOf(ledger, 'ice-hidden-dollars') };
  const workers = valueOf(ledger, 'ice-surface-workers');
  const times = valueOf(ledger, 'ice-fivefold');

  // Volume grows in step with height, so the height of the part above follows from the two volumes at height 1.
  const below = solid('hidden', BELOW, -DEPTH);
  const rise = (volumeOf(below) * (share.visible / share.hidden)) / volumeOf(solid('visible', ABOVE, 1));
  const above = solid('visible', ABOVE, rise);
  const volume = { visible: volumeOf(above), hidden: volumeOf(below) };
  if (!(volume.visible > 0 && volume.hidden > 0) || Math.abs(volume.visible / volume.hidden - share.visible / share.hidden) > 1e-9) {
    throw new Error('The iceberg’s volumes are not in proportion to the ledger’s shares.');
  }
  const anchor = (rings: Ring[], ring: number, extent: number): Vec => rightmost(corners(rings[ring] as Ring, (rings[ring] as Ring).at * extent));

  return {
    rise,
    visible: {
      key: 'visible',
      name: 'Visible exposure',
      focal: false,
      share: share.visible,
      faces: above,
      volume: volume.visible,
      anchor: anchor(ABOVE, ANCHOR_RING.visible, rise),
      lines: [
        { role: 'big', text: `${share.visible}%`, claim: 'ice-surface-share', value: { shown: `${share.visible}%`, value: share.visible } },
        { role: 'unit', text: 'of US wage value', claim: 'ice-surface-share' },
        { role: 'body', text: `about $${dollars.visible} billion in wages`, claim: 'ice-surface-dollars', value: { shown: `$${dollars.visible} billion`, value: dollars.visible } },
        { role: 'body', text: `${workers} million workers in technology occupations`, claim: 'ice-surface-workers', value: { shown: `${workers} million`, value: workers } },
      ],
    },
    hidden: {
      key: 'hidden',
      name: 'Hidden exposure',
      focal: true,
      share: share.hidden,
      faces: below,
      volume: volume.hidden,
      anchor: anchor(BELOW, ANCHOR_RING.hidden, -DEPTH),
      lines: [
        { role: 'big', text: `${share.hidden}%`, claim: 'ice-hidden-share', value: { shown: `${share.hidden}%`, value: share.hidden } },
        { role: 'unit', text: 'of US wage value', claim: 'ice-hidden-share' },
        { role: 'body', text: `about $${dollars.hidden} trillion in wages`, claim: 'ice-hidden-dollars', value: { shown: `$${dollars.hidden} trillion`, value: dollars.hidden } },
        { role: 'body', text: 'administrative, financial and professional work', claim: 'ice-hidden-share' },
        { role: 'body', text: `about ${times} times the visible exposure`, claim: 'ice-fivefold', value: { shown: `${times} times`, value: times } },
      ],
    },
  };
}

/** What the index is and is not, under the drawing. */
export function notes(ledger: Ledger): Line[] {
  const simulated = valueOf(ledger, 'ice-workers');
  return [
    { role: 'body', text: `A simulation of ${simulated} million US workers.`, claim: 'ice-workers', value: { shown: `${simulated} million`, value: simulated } },
    { role: 'body', text: 'Technical exposure: the wage value of skills that AI tools can perform, not displacement.', claim: 'ice-technical-exposure' },
    { role: 'body', text: 'Like an earthquake risk map, it shows where exposure lies, not when or whether jobs go.', claim: 'ice-not-forecast' },
  ];
}

/** The baseline of a part's name in the label column: level with its leader. */
export const labelY = (part: Part): number => iso(part.anchor)[1];
