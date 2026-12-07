/** L5.2 need-glyph, as the registry and its asset prototype see it: the mock dataset's 33 needs, every state. */
import { defineAsset } from '../../asset-meta.ts';
import { createNeedGlyph } from './factory.ts';
import type { NeedGlyphProps } from './factory.ts';
import { MOCK_NEEDS, NEED_VIEWS, SAMPLE, needNodes } from './demo.ts';

export const meta = defineAsset<NeedGlyphProps>({
  id: 'l5-need-glyph',
  // v4 (the owner's recolour, 2026-12-07): need.vivid, about 1.5× larger, brighter, the wire on the bloom layer
  version: 'v4',
  status: 'in review',
  approvedVersion: 'v3',
  factory: createNeedGlyph,
  props: { theme: 'dark', needs: MOCK_NEEDS },
  states: [
    { name: 'served', label: 'Mock data: a need is served (brighter, with a core) exactly when an implemented tool serves it', state: { nodes: needNodes() } },
    { name: 'hollow', label: 'Unserved: no tool implemented yet (day one); the hollow wire alone', state: { nodes: needNodes(0) } },
    { name: 'filling', label: 'Filling: every served need dims and brightens again every 2.4 s', state: { nodes: needNodes() }, props: { replayFill: 2.4 } },
    { name: 'filled', label: 'Served: every need', state: { nodes: needNodes(1) } },
    { name: 'hover', label: 'Hover on a served need, focus on a hollow one', state: { nodes: needNodes(), hover: SAMPLE.served, focus: SAMPLE.hollow } },
    { name: 'dimmed', label: 'Dimmed: another kind isolated', state: { nodes: needNodes(), isolate: 'tool' } },
  ],
  views: NEED_VIEWS,
  // One line object for every need: two calls (the cores and the halo). The pick target draws nothing.
  budget: { calls: 2 },
  animated: false,
});
