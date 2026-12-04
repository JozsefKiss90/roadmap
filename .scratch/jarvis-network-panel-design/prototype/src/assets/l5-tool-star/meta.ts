/** L5.1 tool-star, as the registry and its asset prototype see it: all 850 mock tools, every status. */
import { defineAsset } from '../../asset-meta.ts';
import { createToolStar } from './factory.ts';
import type { ToolStarProps } from './factory.ts';
import { MOCK_STARS, SAMPLE, STAR_VIEWS, mockNodes } from './demo.ts';

export const meta = defineAsset<ToolStarProps>({
  id: 'l5-tool-star',
  version: 'v1',
  status: 'in review',
  approvedVersion: null,
  factory: createToolStar,
  props: { theme: 'dark', stars: MOCK_STARS },
  states: [
    { name: 'mock', label: 'Mock statuses, Catalogued Dim', state: { nodes: mockNodes('dim') } },
    { name: 'hide', label: 'Catalogued Hide: one focused catalogued star stays', state: { nodes: mockNodes('hide', SAMPLE.catalogued), focus: SAMPLE.catalogued } },
    { name: 'hover', label: 'Hover on an implemented star, focus on a retired one', state: { nodes: mockNodes('dim'), hover: SAMPLE.implemented, focus: SAMPLE.retired } },
  ],
  views: STAR_VIEWS,
  // One instanced call for every star (edges in its shader), one for the pillars, one for the strikes.
  budget: { calls: 3 },
  animated: true,
});
