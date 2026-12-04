/** L5.5 free-note, as the registry and its asset prototype see it: seven demo notes in the notes wedge, every state. */
import { defineAsset } from '../../asset-meta.ts';
import { createFreeNote } from './factory.ts';
import type { FreeNoteProps } from './factory.ts';
import { DEMO_NOTES, NOTE_VIEWS, SAMPLE } from './demo.ts';

export const meta = defineAsset<FreeNoteProps>({
  id: 'l5-free-note',
  version: 'v1',
  status: 'in review',
  approvedVersion: null,
  factory: createFreeNote,
  props: { theme: 'dark', notes: DEMO_NOTES },
  states: [
    { name: 'idle', label: 'Idle: seven demo notes in the notes wedge, bobbing gently' },
    { name: 'hover', label: 'Hover on one note', state: { hover: SAMPLE.hover } },
    { name: 'focused', label: 'Focus on one note', state: { focus: SAMPLE.focus } },
    { name: 'dimmed', label: 'Dimmed: another kind isolated', state: { isolate: 'tool' } },
  ],
  views: NOTE_VIEWS,
  // One instanced call for every note; its edges are in the same shader.
  budget: { calls: 1 },
  animated: true,
});
