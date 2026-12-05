/** L5.2 need-glyph, as the registry and its asset prototype see it: the mock dataset's 33 needs, every state. */
import { defineAsset } from '../../asset-meta.ts';
import { createNeedGlyph } from './factory.ts';
import type { NeedGlyphProps } from './factory.ts';
import { MOCK_NEEDS, NEED_VIEWS, SAMPLE, needNodes } from './demo.ts';

export const meta = defineAsset<NeedGlyphProps>({
  id: 'l5-need-glyph',
  version: 'v2',
  status: 'in review',
  approvedVersion: 'v1',
  factory: createNeedGlyph,
  props: { theme: 'dark', needs: MOCK_NEEDS },
  states: [
    { name: 'served', label: 'Mock data: a need is filled exactly when an implemented tool serves it', state: { nodes: needNodes() } },
    { name: 'hollow', label: 'Hollow: no tool implemented yet (day one)', state: { nodes: needNodes(0) } },
    { name: 'filling', label: 'Filling: every served need drains and refills every 2.4 s', state: { nodes: needNodes() }, props: { replayFill: 2.4 } },
    { name: 'filled', label: 'Filled: every need served', state: { nodes: needNodes(1) } },
    { name: 'hover', label: 'Hover on a served need, focus on a hollow one', state: { nodes: needNodes(), hover: SAMPLE.served, focus: SAMPLE.hollow } },
    { name: 'dimmed', label: 'Dimmed: another kind isolated', state: { nodes: needNodes(), isolate: 'tool' } },
  ],
  views: NEED_VIEWS,
  // One instanced call for every need; its edges and core are in the same shader.
  budget: { calls: 1 },
  animated: true,
});
