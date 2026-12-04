/**
 * What the L2 ground assets (tier plates, meander borders, sigil ring) share: how one wedge looks in
 * a frame's state. Pure, no three.js. The panel passes hover and focus as node or tier ids; only a
 * wedge's own id lights or dims a wedge, and a focused tier dims every other wedge.
 */
import { legendLook } from '../../legend-match.ts';

export type WedgeLook = 'idle' | 'hover' | 'focused' | 'dimmed';

/**
 * The live legend (ticket 16, legend-match.ts) reads through the same four looks: hovering the Tier
 * entry hovers every tier wedge, and another entry hovered or isolated dims them (the notes wedge is
 * no tier, so it dims under every entry).
 */
export function wedgeLook(id: string, state: { hover?: string | null; focus?: string | null; isolate?: string | null }, wedgeIds: readonly string[]): WedgeLook {
  const focus = state.focus && wedgeIds.includes(state.focus) ? state.focus : null;
  if (focus === id) return 'focused';
  if (state.hover === id) return 'hover';
  const legend = legendLook(state, wedgeSubject(id));
  if (legend.lit) return 'hover';
  if (legend.level > 0) return 'dimmed';
  return focus ? 'dimmed' : 'idle';
}

/** A wedge as the legend sees it: a tier, except the notes wedge. */
export const wedgeSubject = (id: string) => ({ id, kind: id === 'notes' ? null : 'tier' });

/** Eases `from` toward `to` over about `seconds` (exponential); instant when `instant`. */
export function approach(from: number, to: number, dt: number, seconds: number, instant: boolean): number {
  if (instant || seconds <= 0) return to;
  const next = from + (to - from) * (1 - Math.exp(-dt / (seconds / 4)));
  return Math.abs(next - to) < 1e-4 ? to : next;
}
