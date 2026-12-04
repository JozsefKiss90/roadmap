/**
 * What the L2 ground assets (tier plates, meander borders, sigil ring) share: how one wedge looks in
 * a frame's state. Pure, no three.js. The panel passes hover and focus as node or tier ids; only a
 * wedge's own id lights or dims a wedge, and a focused tier dims every other wedge.
 */
export type WedgeLook = 'idle' | 'hover' | 'focused' | 'dimmed';

export function wedgeLook(id: string, state: { hover?: string | null; focus?: string | null }, wedgeIds: readonly string[]): WedgeLook {
  const focus = state.focus && wedgeIds.includes(state.focus) ? state.focus : null;
  if (focus === id) return 'focused';
  if (state.hover === id) return 'hover';
  return focus ? 'dimmed' : 'idle';
}

/** Eases `from` toward `to` over about `seconds` (exponential); instant when `instant`. */
export function approach(from: number, to: number, dt: number, seconds: number, instant: boolean): number {
  if (instant || seconds <= 0) return to;
  const next = from + (to - from) * (1 - Math.exp(-dt / (seconds / 4)));
  return Math.abs(next - to) < 1e-4 ? to : next;
}
