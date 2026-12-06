/**
 * What the L2 ground assets (tier plates, meander borders, sigil ring) share: how one wedge looks in
 * a frame's state. Pure, no three.js. The panel passes hover and focus as node or tier ids; only a
 * wedge's own id lights or dims a wedge, and a focused tier dims every other wedge.
 */
import { legendLook } from '../../legend-match.ts';
import plate from '../../look/assets/l2-tier-plate.ts';
import { valueOf } from '../../look/param.ts';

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

const PLATE = plate.params;

/**
 * The most a hovered or focused wedge's gold wash covers. v3 (the owner, 2026-12-04, ticket 19) cut
 * it to 0.03; v4 (the cyberspace redesign, owner decision O3, taken provisionally) removes it: 0.
 */
export const WASH_MAX = valueOf(PLATE.wash);

/**
 * How visible a tier plate's gold is: `outline` 0..1 scales the gold outline of the top face. A wedge
 * at rest, or dimmed, draws nothing (outline 0), though it stays a pick target. Hover and focus show
 * the outline. `rest: 'active'` (the legend's tier icon, L5.4) draws the hover look at rest, so the
 * icon never vanishes; dimmed, it fades but stays. `wash`, the gold wash's alpha over the face, is 0
 * in every state since v4 (O3): the face carries no colour.
 */
export function plateLook(levels: { hover: number; focus: number; dim: number }, rest: 'hidden' | 'active' = 'hidden'): { outline: number; wash: number } {
  let outline = Math.max(levels.hover * PLATE.hoverOutline.value, levels.focus);
  if (rest === 'active') outline = Math.max(outline, PLATE.hoverOutline.value * (1 - PLATE.activeDim.value * levels.dim));
  return { outline, wash: 0 };
}
