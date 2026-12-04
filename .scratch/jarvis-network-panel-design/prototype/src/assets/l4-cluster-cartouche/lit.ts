/**
 * L4.1's pure seams: which clusters are lit (status 1: any implemented tool), and how one tile reads a
 * frame's state (lit, hover, focus, dimmed). No three.js, so Node tests them on the mock data.
 */
import type { AssetState, NodeState } from '../../contract.ts';
import { isLegendKey, legendLook, legendMatches } from '../../legend-match.ts';

type Status = 0 | 1 | 2;

/** The ids of the clusters that hold an implemented tool (status 1), in data order. */
export function litClusters(
  data: { clusters: readonly { id: string }[]; tools: readonly { id: string; cluster: string }[] },
  statusOf: (toolId: string) => Status,
): string[] {
  const lit = new Set(data.tools.filter((t) => statusOf(t.id) === 1).map((t) => t.cluster));
  return data.clusters.filter((c) => lit.has(c.id)).map((c) => c.id);
}

/** A tool's status code as the mock dataset's `mock.status` names it (absent means catalogued). */
export function mockStatusOf(data: { mock: { status: Record<string, string> } }): (toolId: string) => Status {
  const CODE: Record<string, Status> = { catalogued: 0, implemented: 1, retired: 2 };
  return (id) => CODE[data.mock.status[id] ?? 'catalogued'] ?? 0;
}

export interface TileFlags { lit: boolean; hover: boolean; focus: boolean; dim: boolean }

/**
 * How one cluster tile reads a frame. Lit comes from the scene's nodes when the frame carries them,
 * else from `lit` (the data-derived default). Focus on another cluster, on another tier, or on a star
 * or need of another cluster dims the tile; `isolate` dims the same way. The live legend (ticket 16,
 * legend-match.ts): hovering the Cluster entry hovers every tile; another entry hovered or isolated dims it.
 */
export function cartoucheFlags(
  tile: { id: string; tier: string },
  state: Pick<AssetState, 'hover' | 'focus' | 'isolate'> & { nodes?: Record<string, NodeState> },
  lit: ReadonlySet<string>,
  clusterOf: Readonly<Record<string, string>> = {},
): TileFlags {
  const nodes = state.nodes && Object.keys(state.nodes).length > 0 ? state.nodes : null;
  const isLit = nodes ? nodes[tile.id]?.status === 1 : lit.has(tile.id);
  const keeps = (id: string | null | undefined) => {
    if (!id) return true;
    if (id === tile.id || id === tile.tier) return true;
    return clusterOf[id] === tile.id;
  };
  const subject = cartoucheSubject(tile.id);
  const legend = legendLook(state, subject);
  const isolateAway = !!state.isolate && !keeps(state.isolate) && !legendMatches(state.isolate, subject);
  const hoverAway = isLegendKey(state.hover) && !legend.lit;
  return {
    lit: isLit,
    hover: state.hover === tile.id || legend.lit,
    focus: state.focus === tile.id,
    dim: !keeps(state.focus) || (!legend.lit && (isolateAway || hoverAway)),
  };
}

/** A cluster tile as the live legend sees it. */
export const cartoucheSubject = (id: string) => ({ id, kind: 'cluster', code: 'L4.1' });
