/**
 * The page plan as built so far (spec.md, "The arc"): the acts of the arc, and each page's act, headline,
 * words and central drawing. The researcher agent's page plan (../../page-plan.json, ticket 02) is the record;
 * this is its build, and the check fails a built page whose number, id or act the plan does not give.
 */
import type { Grade } from './ledger.ts';
import tasksHaveMoved from '../../diagrams/12-tasks-have-moved.html?raw';
import type { Scene3D } from './three/Drawing3D.tsx';
import { fewInputsUnderEverything } from './pages/few-inputs-under-everything/page.ts';
import { SHIFT_PAGES } from './pages/shift.ts';
import { EXPOSURE_PAGES } from './exposure.ts';
import { visibleIsAFifth } from './pages/visible-is-a-fifth/page.ts';
import { INSIDE_WORK_PAGES } from './inside-work.ts';
import { MARKETS_PAGES } from './pages/markets.ts';
import sustainableZoneMoves from '../../diagrams/19-sustainable-zone-moves.html?raw';
import { PLAN_ACT_PAGES } from './plan-act.ts';
import { whatKeepsItInBalance } from './pages/what-keeps-it-in-balance/page.ts';

export const ACTS = [
  { id: 'frame', name: 'Frame' },
  { id: 'shift', name: 'Shift' },
  { id: 'exposure', name: 'Exposure' },
  { id: 'inside-work', name: 'Inside work' },
  { id: 'markets', name: 'Markets' },
  { id: 'balance', name: 'Balance' },
  { id: 'plan', name: 'Plan' },
  { id: 'record', name: 'Record' },
] as const;
export type ActId = (typeof ACTS)[number]['id'];

/** A run of words, a run carried by a claim (a number, or a finding drawn from one), or a run of the set's own furniture (a count of its acts). */
export type Words = (string | { claim: string; text: string } | { chrome: string })[];

export type PageSpec = {
  /** The page's address: the set opens at #<id>. */
  id: string;
  /** Its place in the page plan. */
  number: number;
  act: ActId;
  /** States the finding, not the topic. */
  headline: Words;
  /** At most a few sentences; with the headline and marks, at most 60 words outside the drawing. */
  lede: Words;
  grade: Grade;
  /** The ids of the sources the page draws on, and where in each, for its source marks. */
  sources: { id: string; label: string; places: string }[];
  /** The central drawing's <svg>, taken from its standalone source in diagrams/. */
  drawing: string;
  /** For a 3D page, its scene; `drawing` is then its still (src/three/Drawing3D.tsx). */
  three?: Scene3D;
};

/** Words as plain text. */
export const plainText = (words: Words): string => words.map((run) => (typeof run === 'string' ? run : 'chrome' in run ? run.chrome : run.text)).join('');

/** The <svg> of a standalone drawing. */
function svgOf(html: string): string {
  const svg = /<svg[\s\S]*<\/svg>/.exec(html)?.[0];
  if (!svg) throw new Error('A drawing source holds no <svg>.');
  return svg;
}

export const PAGES: PageSpec[] = [
  fewInputsUnderEverything,
  ...SHIFT_PAGES,
  {
    id: 'tasks-have-moved',
    number: 12,
    act: 'inside-work',
    headline: ['Tasks have already moved: ', { claim: 'wo-trend', text: 'less physical work, more repetition, reading and problem solving' }],
    lede: [
      'How the share of workers doing each task changed over ',
      { claim: 'wo-period', text: 'about ten years, in two worker surveys' },
      ' across OECD and EU countries. ',
      { claim: 'wo-no-attribution', text: 'The study does not attribute these changes to AI.' },
    ],
    grade: 'measured',
    sources: [{ id: 'oecd-work-organisation', label: 'OECD and Eurofound 2026', places: 'figures 1 to 4' }],
    drawing: svgOf(tasksHaveMoved),
  },
  ...EXPOSURE_PAGES,
  visibleIsAFifth,
  ...INSIDE_WORK_PAGES,
  ...MARKETS_PAGES,
  whatKeepsItInBalance,
  {
    id: 'sustainable-zone-moves',
    number: 19,
    act: 'balance',
    headline: ['The sustainable zone holds only while ', { claim: 'brief-zone-condition', text: 'adjustment keeps pace with displacement' }],
    lede: [
      { claim: 'zone-moves', text: 'The zone moves with the economy.' },
      ' A response in time stays inside it; delay lets the economy fall out. A companion to the balance drawing.',
    ],
    grade: 'conceptual',
    sources: [
      { id: 'sustainable-zone', label: 'Sustainable zone fragment', places: 'map and scenarios' },
      { id: 'owner-brief', label: 'Owner’s brief', places: 'first paragraph' },
    ],
    drawing: svgOf(sustainableZoneMoves),
  },
  ...PLAN_ACT_PAGES,
];
