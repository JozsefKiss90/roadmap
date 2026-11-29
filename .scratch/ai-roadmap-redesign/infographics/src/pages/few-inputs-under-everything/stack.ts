/**
 * Page 3, "A few inputs sit under every agent": the AI stack of the OECD competition paper's figure 3, as the
 * parts of one object. This module is the one description of the stack that both of the page's drawings read:
 * the still (scripts/drawings/03-few-inputs-under-everything.ts writes it to diagrams/) and the 3D drawing
 * (Stack3D.tsx). Because both draw these parts with these words and these claim ids, the still and the
 * moving version carry the same claims (spec.md, "Motion and 3D").
 *
 * Imported by node (the draw script) as well as by the build, so it holds plain data and arithmetic only.
 */
import type { Ledger } from '../../ledger.ts';
import { claimIn } from '../../ledger.ts';

/** A run of words, carried by a claim when `claim` is set. */
export type Line = { text: string; claim?: string; value?: number };

/** A part of the stack: a slab with a square footprint, at a level counted from the bottom. */
export type Part = {
  key: string;
  /** One or two words: the diagram-design exploded view's label rule. */
  name: string;
  /** The figure's examples for the layer. */
  holds: Line;
  /** Who holds the layer, as far as the ledger says. */
  control: Line;
  /** The footprint in model units: x0 y0 x1 y1 (x runs right and down, y left and down). */
  rect: [number, number, number, number];
  level: number;
  /** The one part in the accent. */
  focal?: boolean;
};

/** Model units: every footprint is inside 160 × 160, every slab 16 thick. */
export const SIZE = 160;
export const THICKNESS = 16;
/**
 * The gap between levels when the stack is pulled apart. type-exploded.md's floor is max(0.5 × 160, 3 × 16) = 80;
 * it is raised to 108 so the three lines of each label clear the next label: the data label sits GAP − 42 = 66
 * units above the compute label (the tooling and data level always puts its own two labels 58 units apart),
 * and the data label's leader clears the compute slab below it.
 */
export const GAP = 108;
/** The gap when the stack is closed: the slabs touch. */
export const CLOSED_GAP = 0;

/** The z of a level's underside for a given gap. */
export const levelZ = (level: number, gap: number): number => level * (THICKNESS + gap);

/** The words each part carries. "Access risk" rows come from comp-key-inputs; "names no supplier" from comp-bottlenecks. */
export function parts(ledger: Ledger): Part[] {
  const share = claimIn(ledger, 'comp-concentration-84');
  if (share.value === undefined) throw new Error('comp-concentration-84 has no value.');
  const risk = (input: string): Line => ({ text: `Access risk: ${input}`, claim: 'comp-key-inputs' });
  const unnamed: Line = { text: 'The paper names no supplier', claim: 'comp-bottlenecks' };
  return [
    { key: 'physical', name: 'Physical inputs', holds: { text: 'energy, land, water, minerals', claim: 'comp-fig3-stack' }, control: unnamed, rect: [0, 0, SIZE, SIZE], level: 0 },
    { key: 'compute', name: 'Compute', holds: { text: 'chips, servers, data centres, cloud', claim: 'comp-fig3-stack' }, control: risk('compute'), rect: [0, 0, SIZE, SIZE], level: 1 },
    // Tooling and data sit side by side in the figure, so they share a level. The 48-unit gap in plan keeps the
    // data label's leader clear of the tooling slab behind it.
    { key: 'tooling', name: 'Tooling', holds: { text: 'frameworks, libraries, APIs', claim: 'comp-fig3-stack' }, control: unnamed, rect: [0, 0, SIZE, 68], level: 2 },
    { key: 'data', name: 'Data', holds: { text: 'training, labelled, synthetic data', claim: 'comp-fig3-stack' }, control: risk('data'), rect: [0, 116, SIZE, SIZE], level: 2 },
    { key: 'model', name: 'Model', holds: { text: 'foundation and fine-tuned models', claim: 'comp-fig3-stack' }, control: unnamed, rect: [0, 0, SIZE, SIZE], level: 3 },
    {
      key: 'application',
      name: 'Application software',
      holds: { text: 'where agentic AI systems sit', claim: 'comp-agentic-layer' },
      control: { text: `OpenAI, Google, Anthropic: over ${share.value}% of measured agent use, May 2026`, claim: share.id, value: share.value },
      rect: [0, 0, SIZE, SIZE],
      level: 4,
      focal: true,
    },
  ];
}

/** The figure's three supports that run across every layer. Talent is the earlier work's access risk. */
export const ACROSS: Line[] = [
  { text: 'Governance and oversight', claim: 'comp-fig3-stack' },
  { text: 'Skills and research (access risk: talent)', claim: 'comp-key-inputs' },
  { text: 'Investments and financing', claim: 'comp-fig3-stack' },
];

/** The CC BY 4.0 adaptation notice the OECD's licence asks of a redraw (ledger, source oecd-competition). */
export const ATTRIBUTION: Line = {
  text: 'Adapted from OECD (2026), Competition and agentic AI, figure 3. This is an adaptation of an original work by the OECD; its views are not the OECD’s.',
  claim: 'comp-fig3-stack',
};

/** The 2:1 dimetric projection of type-exploded.md: model (x, y, z) to drawing (x, y), with (ox, oy) the origin. */
export const iso = (x: number, y: number, z: number, ox: number, oy: number): [number, number] => [ox + x - y, oy + (x + y) / 2 - z];

/**
 * The drawing's frame, in drawing units, shared by the still and the 3D drawing: the 3D camera is set so that
 * model (0, 0, 0) lands on (ox, oy) and one model unit on one drawing unit, as iso() places it. The supports
 * that run across every layer sit in a column at `across`, the labels in a column at `column`.
 */
export const VIEW = { width: 1440, height: 780, ox: 640, oy: 552, across: 40, column: 840 } as const;

/** Where a part's leader starts: 6 units right of its right extreme, at mid-thickness (type-exploded.md, "Labels"). */
export function anchor(part: Part, gap: number): [number, number] {
  const [x, y] = iso(part.rect[2], part.rect[1], levelZ(part.level, gap) + THICKNESS / 2, VIEW.ox, VIEW.oy);
  return [x + 6, y];
}

/** The baseline of a part's name in the label column: level with its leader when the stack is pulled apart. */
export const labelY = (part: Part): number => anchor(part, GAP)[1];
