/**
 * The free notes the asset page (and the meta prototype's `#notes=demo`) shows. The mock dataset has
 * no free notes (the original panel's notes wedge reads "notes 0"), so these demo ids stand in for
 * them; the layout maths places them in the notes wedge (freeNotePositions) with their y-spread.
 */
import type { CameraView } from '../../asset-meta.ts';
import mock from '../../data/mock.json' with { type: 'json' };
import { freeElements, freeNotePositions, galaxyLayout, polar, type MockData } from '../../layout/index.ts';
import type { NotePlace } from './factory.ts';

/** Demo free-note ids: never in the mock data, only shown when asked for. */
export const DEMO_NOTE_IDS: readonly string[] = [
  'note:inbox-triage', 'note:weekly-review', 'note:vendor-questions', 'note:pricing-sketch',
  'note:open-loops', 'note:reading-list', 'note:meeting-ideas',
];

const data = mock as unknown as MockData;
const layout = galaxyLayout(data);

/** The demo notes at their places in the notes wedge, with their y-spread. */
export const DEMO_NOTES: NotePlace[] = freeElements(data, layout, () => 0, freeNotePositions(DEMO_NOTE_IDS, layout))
  .filter((e) => e.kind === 'note')
  .map(({ id, a, r, spread }) => ({ id, a, r, spread }));

/** The close views look at the demo note nearest the middle of the notes band, from outside the disc. */
const sorted = [...DEMO_NOTES].sort((x, y) => x.r - y.r);
const pivot = sorted[Math.floor(sorted.length / 2)]!;
const c = polar(pivot.a, pivot.r);
const l = Math.hypot(c[0], c[2]);
const out = [c[0] / l, c[2] / l] as const;

/** The panel's home camera, then close and level on the notes wedge. */
export const NOTE_VIEWS: readonly CameraView[] = [
  { name: 'panel', position: [0, 10.32, 13.0], target: [0, 0, 0] },
  { name: 'close', position: [c[0] + out[0] * 0.9, 0.6, c[2] + out[1] * 0.9], target: [c[0], 0.02, c[2]] },
  { name: 'level', position: [c[0] + out[0] * 0.8, 0.1, c[2] + out[1] * 0.8], target: [c[0], 0.04, c[2]] },
];

export const SAMPLE = { hover: DEMO_NOTES[0]!.id, focus: DEMO_NOTES[1]!.id };
