/** What the meta prototype builds the real L4.1 and L4.2 with: the data their factories need, from the meta context. */
import type { MetaContext } from '../../meta/context.ts';
import { constellations } from '../../layout/index.ts';
import { bandSectors } from '../l4-constellation-arc/bands.ts';
import { litClusters } from './lit.ts';

const CODE = { catalogued: 0, implemented: 1, retired: 2 } as const;

/** Star or need id → its cluster. */
const clusterOf = (ctx: MetaContext) => Object.fromEntries([...ctx.data.tools, ...ctx.data.needs].map((m) => [m.id, m.cluster]));

/** L4.1: the tiles, the clusters lit in the mock data (a frame's scene nodes override it), and each member's cluster. */
export const cartoucheProps = (ctx: MetaContext) => ({
  cartouches: ctx.cartouches,
  lit: litClusters(ctx.data, (id) => CODE[ctx.status(id, 'mock')]),
  clusterOf: clusterOf(ctx),
});

/** L4.2: each cluster's band, and each member's cluster. */
export const arcProps = (ctx: MetaContext) => ({
  bands: bandSectors(ctx.layout.arcs, constellations(ctx.data, ctx.layout)),
  clusterOf: clusterOf(ctx),
});
