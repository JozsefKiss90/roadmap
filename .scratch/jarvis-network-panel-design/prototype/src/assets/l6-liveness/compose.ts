/** What the meta prototype builds the real L6.6 to L6.8 with: one overlay each, over every tool with its presence. */
import type { MetaContext } from '../../meta/context.ts';
import type { LiveKind, LivenessProps } from './factory.ts';
import { relatedOf } from '../l7-focus-beams/hood.ts';

/** The overlay of one liveness, on every mock tool placed as the star is; the frame's scene nodes give status and liveness. */
export const livenessProps = (kind: LiveKind) => (ctx: MetaContext): Omit<LivenessProps, 'theme'> => {
  const standing = new Set(ctx.data.tools.filter((t) => t.presence === 'standing').map((t) => t.id));
  return {
    kinds: [kind],
    withStars: false, // the star is L5.1's own line
    related: relatedOf(ctx), // sink with an unrelated star under focus, as L5.1, L6.2 and L6.5 do
    stars: ctx.elements(ctx.sceneNodes('mock', 'dim', '')).filter((e) => e.kind === 'tool').map(({ id, a, r, spread }) => ({ id, a, r, spread, standing: standing.has(id) })),
  };
};
