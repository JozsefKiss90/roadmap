/**
 * HOLOGRAPHIC GALAXY PANEL MOCK-UP: L4.2 constellation-arc removed from view (the owner's request,
 * 2026-12-15: "remove the decorative 2d pink rectangles with the missing sides"). Today's factory
 * (src/assets/l4-constellation-arc/factory.ts) still builds the bracket arcs, so its hooks and states
 * answer as before, but its group is never drawn: no bracket, tick or halo reaches the screen.
 */
import type { AssetFactory } from '../../contract.ts';
import { createConstellationArc as today, type ConstellationArcProps } from '@proto/assets/l4-constellation-arc/factory.ts';

export type { ConstellationArcProps };

export const createConstellationArc: AssetFactory<ConstellationArcProps> = (props, look) => {
  const handle = today(props, look);
  handle.group.visible = false;
  return handle;
};
