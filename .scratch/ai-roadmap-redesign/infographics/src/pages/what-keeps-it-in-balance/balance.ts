/**
 * Page 19, "What keeps AI disruption in balance": the balance drawing of the owner's image, as parts and
 * relations. This module is the one description both of the page's drawings read: the still
 * (scripts/drawings/19-what-keeps-it-in-balance.ts writes it to diagrams/) and the 3D scale (Scale3D.tsx).
 * Because both draw these parts with these words and these claim ids, the still and the moving version carry the
 * same claims (spec.md, "Motion and 3D").
 *
 * Imported by node (the draw script) as well as by the build, so it holds plain data and arithmetic only.
 */

/** A run of words carried by a claim. */
export type Line = { text: string; claim: string };

/** The drawing's frame, in drawing units: one unit is one panel pixel when the drawing fills its place. */
export const VIEW = { width: 1728, height: 688 } as const;

// ---------------------------------------------------------------------------------------------------------
// The scale: the one 3D part. Model units, origin at the pivot, x right, y up, z towards the viewer.
// ---------------------------------------------------------------------------------------------------------

/** The camera looks at the scale from the front, this far above the horizontal: enough to show the pans as discs. */
export const ELEVATION = (14 * Math.PI) / 180;
const SIN = Math.sin(ELEVATION);
const COS = Math.cos(ELEVATION);

/** Where the pivot is drawn. */
export const PIVOT = { x: 864, y: 240 } as const;

/**
 * Model (x, y, z) to drawing (x, y): the orthographic view from ELEVATION. The 3D camera is set so that it sees
 * exactly this, with the pivot on PIVOT and one model unit across as one drawing unit.
 */
export const project = (x: number, y: number, z: number): [number, number] => [PIVOT.x + x, PIVOT.y - y * COS + z * SIN];

export const SCALE = {
  /** Half the beam: the pivot to either end. */
  arm: 196,
  beamThickness: 8,
  /** The beam's ends to the pans' upper faces: drawn 112 units tall. */
  hang: 112 / COS,
  panRadius: 80,
  panThickness: 6,
  /** The pivot down to the base's upper face: drawn 160 units tall. */
  column: 160 / COS,
  columnRadius: 6,
  baseRadius: 80,
  baseThickness: 16,
  finialRadius: 10,
  /** How far the beam tips for a chosen residual, in radians. */
  tilt: (8 * Math.PI) / 180,
} as const;

/** The two conditional pathways: which residual, and the pan it adds to. */
export const PATHWAYS = ['thin', 'thick'] as const;
export type Pathway = (typeof PATHWAYS)[number];
export type Choice = Pathway | null;
export const SIDE: Record<Pathway, -1 | 1> = { thin: -1, thick: 1 };

/**
 * The beam's angle for a choice: positive lowers the left pan. A thin human residual adds to displacement
 * pressure (the left pan), a thick one to the employment anchors (the right pan); no choice is level.
 */
export const tiltFor = (choice: Choice): number => (choice === 'thin' ? SCALE.tilt : choice === 'thick' ? -SCALE.tilt : 0);

/** The beam's end on a side, in model units, at a beam angle. */
export const beamEnd = (side: -1 | 1, angle: number): [number, number, number] => [side * SCALE.arm * Math.cos(angle), side * SCALE.arm * Math.sin(angle), 0];

/** The centre of a pan's upper face, in model units: it hangs straight down from the beam's end. */
export function panCentre(side: -1 | 1, angle: number): [number, number, number] {
  const [x, y] = beamEnd(side, angle);
  return [x, y - SCALE.hang, 0];
}

// ---------------------------------------------------------------------------------------------------------
// The words, each with its ledger row.
// ---------------------------------------------------------------------------------------------------------

export const BUNDLE = {
  claim: 'bal-task-bundle',
  name: 'AI changes the task bundle',
  /** The three ways, each with its icon. Workflow redesign is what the OECD work-organisation study measures. */
  ways: [
    { icon: 'automation', text: 'automation' },
    { icon: 'augmentation', text: 'augmentation' },
    { icon: 'redesign', text: 'workflow redesign', evidence: [15] },
  ],
} as const;

export const CONDITIONAL: Line & { lines: [string, string] } = { claim: 'bal-pathways-conditional', text: 'Conditional pathway (not a fixed list)', lines: ['Conditional pathway', 'not a fixed list'] };

export const RESIDUALS: Record<Pathway, { claim: string; name: string; sub: string; evidence: number[]; pan: { name: [string, string]; claim: string; note?: Line & { lines: string[] } } }> = {
  thin: {
    claim: 'bal-thin-residual',
    name: 'Thin human residual',
    sub: 'remaining work consolidated into fewer roles',
    evidence: [],
    pan: { name: ['Displacement', 'pressure'], claim: 'bal-scale' },
  },
  thick: {
    claim: 'bal-thick-residual',
    name: 'Thick human residual',
    sub: 'judgment · trust · accountability · physical work',
    // Judgment and physical work: the occupations page and the tasks page.
    evidence: [10, 13],
    pan: { name: ['Employment', 'anchors'], claim: 'bal-scale', note: { claim: 'bal-anchors-demand', text: 'Retention depends on demand', lines: ['retention depends', 'on demand'] } },
  },
};

export const EQUILIBRIUM = { claim: 'bal-equilibrium', name: 'Sustainable dynamic equilibrium', holds: 'employment · purchasing power · accessible opportunities' } as const;

export const BOTTLENECK = {
  claim: 'bal-bottleneck',
  name: 'Reabsorption bottleneck',
  sets: [
    { icon: 'vacancies', text: 'vacancies' },
    { icon: 'skills', text: 'skills' },
    { icon: 'location', text: 'location' },
    { icon: 'wages', text: 'wages' },
    { icon: 'time', text: 'transition time' },
  ],
} as const;

export type Loop = {
  key: 'contraction' | 'response';
  claim: string;
  /** The loop's kind, by its letter in systems drawings: R reinforces, B balances. */
  letter: 'R' | 'B';
  name: [string, string];
  /** The exit of the bottleneck that feeds it. */
  exit: Line;
  /** Clockwise from the top; the exit enters the station marked `entry`. */
  stations: { lines: string[]; entry?: boolean; evidence?: number[] }[];
  /** Words on the arc that closes the loop, if the image has them. */
  closing?: string;
  centre: { x: number; y: number };
};

/** Both rings: one radius, one station size. */
export const RING = { radius: 132, stationWidth: 160, stationHeight: 60 } as const;

export const LOOPS: Loop[] = [
  {
    key: 'contraction',
    claim: 'bal-contraction-loop',
    letter: 'R',
    name: ['Reinforcing', 'contraction'],
    exit: { claim: 'bal-insufficient', text: 'Insufficient absorption' },
    stations: [{ lines: ['Lower household', 'spending'] }, { lines: ['Weaker sales and', 'further job cuts'], entry: true }, { lines: ['Job and income', 'losses'] }],
    centre: { x: 200, y: 320 },
  },
  {
    key: 'response',
    claim: 'bal-response-loop',
    letter: 'B',
    name: ['Balancing', 'response'],
    exit: { claim: 'bal-sufficient', text: 'Sufficient absorption' },
    // Retraining is where the OECD study's education finding meets the drawing.
    stations: [{ lines: ['Employment and', 'income gap'] }, { lines: ['Income support,', 'retraining and', 'accessible jobs'], evidence: [15] }, { lines: ['Re-employment and', 'restored spending'], entry: true }],
    closing: 'reduces the gap',
    centre: { x: 1528, y: 320 },
  },
];

/** The image's two notes and its mark. */
export const NOTES: Line[] = [
  { claim: 'bal-delay', text: 'Response delays let contraction compound before recovery takes effect.' },
  { claim: 'bal-thick-not-enough', text: 'A thick human residual protects tasks; it does not guarantee vacancies or demand.' },
];
export const MARK: Line = { claim: 'bal-not-forecast', text: 'Conceptual framework · not a calibrated forecast' };

/** The centre of a ring's station k of n, clockwise from the top. */
export function stationCentre(loop: Loop, k: number): [number, number] {
  const theta = -Math.PI / 2 + (k * 2 * Math.PI) / loop.stations.length;
  return [loop.centre.x + RING.radius * Math.cos(theta), loop.centre.y + RING.radius * Math.sin(theta)];
}
