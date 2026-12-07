/**
 * L6.4 faint, as the registry and its asset prototype see it. The status is an instance state of the
 * L5.1 tool star (src/assets/l5-tool-star/), so this page builds that factory on one demo
 * constellation and steps through every standing status, this one first.
 */
import { defineAsset } from '../../asset-meta.ts';
import { createToolStar } from '../l5-tool-star/factory.ts';
import type { ToolStarProps } from '../l5-tool-star/factory.ts';
import { DEMO_STARS, DEMO_VIEWS, statusStates } from '../l5-tool-star/demo.ts';

export const meta = defineAsset<ToolStarProps>({
  id: 'l6-faint',
  // v5 (the owner's request, 2026-12-07, approved in advance): the faint cube rests as bright as a highlighted one
  version: 'v5',
  status: 'approved',
  approvedVersion: 'v5',
  factory: createToolStar,
  // `entry` names this registry entry for the look report (its family, its D12 mark); it changes nothing drawn.
  props: { theme: 'dark', stars: DEMO_STARS, entry: 'L6.4' },
  states: statusStates('faint', 'hidden'),
  views: DEMO_VIEWS,
  // The page draws the voxels (1 instanced call), their outline (2), the stems (1) and the retired outlines (1).
  budget: { calls: 5 },
  // still at rest: the frame's cubes do not turn (v1's spin is gone); the reveal and ignite are events
  animated: false,
});
