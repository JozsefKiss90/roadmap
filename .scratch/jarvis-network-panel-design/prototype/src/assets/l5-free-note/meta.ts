/** L5.5 free-note, as the registry and its asset prototype see it: seven demo notes in the notes wedge, every state. */
import { defineAsset } from '../../asset-meta.ts';
import { createFreeNote } from './factory.ts';
import type { FreeNoteProps } from './factory.ts';
import { DEMO_NOTES, NOTE_VIEWS, SAMPLE } from './demo.ts';

export const meta = defineAsset<FreeNoteProps>({
  id: 'l5-free-note',
  version: 'v3',
  status: 'in review',
  approvedVersion: 'v1',
  factory: createFreeNote,
  props: { theme: 'dark', notes: DEMO_NOTES },
  states: [
    { name: 'idle', label: 'Idle: seven demo notes, flat wire tiles with a folded corner, in the notes wedge, bobbing gently' },
    { name: 'hover', label: 'Hover on one note', state: { hover: SAMPLE.hover } },
    { name: 'focused', label: 'Focus on one note', state: { focus: SAMPLE.focus } },
    { name: 'dimmed', label: 'Dimmed: another kind isolated', state: { isolate: 'tool' } },
  ],
  views: NOTE_VIEWS,
  // One line object for every note: two calls (the cores and the halo). The pick target draws nothing.
  budget: { calls: 2 },
  animated: true,
});
