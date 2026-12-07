/** L5.1 tool-star, as the registry and its asset prototype see it: all 850 mock tools, every status. */
import { defineAsset } from '../../asset-meta.ts';
import { createToolStar } from './factory.ts';
import type { ToolStarProps } from './factory.ts';
import { MOCK_STARS, SAMPLE, STAR_VIEWS, mockNodes } from './demo.ts';
import { DEMO, SAMPLE_TOOL } from '../l7-serve-arcs/demo.ts';
import { relatedOf } from '../l7-focus-beams/hood.ts';

export const meta = defineAsset<ToolStarProps>({
  id: 'l5-tool-star',
  // v5 (the owner's request, 2026-12-07, approved in advance): its faint (catalogued under Dim) cubes rest as bright as a highlighted one
  version: 'v5',
  status: 'approved',
  approvedVersion: 'v5',
  factory: createToolStar,
  props: { theme: 'dark', stars: MOCK_STARS },
  states: [
    { name: 'mock', label: 'Mock statuses, Catalogued Dim', state: { nodes: mockNodes('dim') } },
    { name: 'hide', label: 'Catalogued Hide: one focused catalogued star stays', state: { nodes: mockNodes('hide', SAMPLE.catalogued), focus: SAMPLE.catalogued } },
    { name: 'hover', label: 'Hover on an implemented star, focus on a retired one', state: { nodes: mockNodes('dim'), hover: SAMPLE.implemented, focus: SAMPLE.retired } },
    { name: 'neighbourhood', label: `${SAMPLE_TOOL} focused: stars outside its neighbourhood dim and sink`, state: { nodes: mockNodes('dim'), focus: SAMPLE_TOOL }, props: { related: relatedOf(DEMO) } },
  ],
  views: STAR_VIEWS,
  // One instanced call for every voxel, two for the implemented outline (cores, halo), one for the stems, one for the retired outlines.
  budget: { calls: 5 },
  // still at rest: the frame's cubes do not turn (v1's spin is gone); the reveal and ignite are events
  animated: false,
});
