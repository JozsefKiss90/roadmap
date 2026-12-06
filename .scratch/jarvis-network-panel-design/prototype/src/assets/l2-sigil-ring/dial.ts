/**
 * L2.3 block dial and L1.4 tier stacks (spec revision 3, D9): the pure count and placement maths,
 * no three.js. Node tests it (dial.test.ts).
 */

/**
 * The angles of a tier bar's blocks (D9 [S0]): blocks `pitch` = `pitchFactor` × `size` apart along
 * the arc at radius `r` (layout units), one pitch of margin and a half at each end of the wedge.
 */
export function dialAngles(a0: number, a1: number, r: number, size: number, pitchFactor: number): number[] {
  const pitch = (size * pitchFactor) / (r * 0.01);
  const n = Math.max(0, Math.floor((a1 - a0 - 2 * pitch) / pitch));
  return Array.from({ length: n }, (_, k) => a0 + pitch * (k + 1.5));
}

/** One tier's tools and how many of them are implemented. */
export interface TierCount { total: number; done: number }

/** Each tier's tools and implemented tools, in the order the tiers first appear among the tools. */
export function tierTally(tools: readonly { id: string; tier: string }[], implemented: (id: string) => boolean): Map<string, TierCount> {
  const out = new Map<string, TierCount>();
  for (const t of tools) {
    const each = out.get(t.tier) ?? { total: 0, done: 0 };
    each.total += 1;
    if (implemented(t.id)) each.done += 1;
    out.set(t.tier, each);
  }
  return out;
}

/**
 * Which tools are implemented in a frame: the scene state's nodes when they hold any of the tools
 * (the panel's data state, mock or day 1), else `fallback` (the mock data's implemented ids: an
 * asset page or a test, which pass no nodes).
 */
export function implementedOf(nodes: Readonly<Record<string, { status: number }>> | undefined, tools: readonly { id: string }[], fallback: ReadonlySet<string>): (id: string) => boolean {
  if (nodes && tools.some((t) => nodes[t.id] !== undefined)) return (id) => nodes[id]?.status === 1;
  return (id) => fallback.has(id);
}

/**
 * Ruling R1 (accepted 2026-12-06): how many of a bar's `n` blocks are lit, on the log lit-share
 * scale, `max(1 if any implemented, round(n × log(1 + 99·share) / log 100))`, share = done / total.
 */
export function litCount(n: number, done: number, total: number): number {
  if (n <= 0 || total <= 0 || done <= 0) return 0;
  const share = Math.min(1, done / total);
  return Math.min(n, Math.max(1, Math.round((n * Math.log(1 + 99 * share)) / Math.log(100))));
}
