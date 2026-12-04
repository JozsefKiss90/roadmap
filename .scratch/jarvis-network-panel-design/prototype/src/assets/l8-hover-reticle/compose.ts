/** What the meta prototype builds the real L8.1 and L8.2 with: where any hovered or focused id is, from the meta context. */
import type { NodeState } from '../../contract.ts';
import type { MetaContext } from '../../meta/context.ts';
import type { Locate } from './factory.ts';

/** Stars, needs, notes, cartouches and tier anchors, placed exactly where the picking places them. */
export const overlayProps = (ctx: MetaContext): { locate: Locate } => {
  const none: Record<string, NodeState> = {}; // one object, so the context's per-state memo holds
  return {
    locate: (id, nodes) => {
      const kind = ctx.kindOf(id), at = kind ? ctx.worldOf(id, nodes ?? none) : null;
      return kind && at ? { at, kind } : null;
    },
  };
};
