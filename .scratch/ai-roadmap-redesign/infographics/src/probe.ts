/**
 * The read-only probe the check and the export read (spec.md, "A probe for checks"), modelled on the
 * obelisk prototype's window.obelisk. It reports; it changes nothing. Pages are reached by their address.
 */
import { SET } from './set.ts';

export type Motion = 'moving' | 'still';

/** built is false for a page of the plan not built yet, shown as an empty panel. */
type PageInfo = Readonly<{ id: string; number: number; act: string; headline: string; built: boolean }>;

export type Probe = Readonly<{
  /** Every page of the page plan, in plan order. */
  pages: readonly PageInfo[];
  /** The page on show. */
  current: () => PageInfo;
  /** The ids of the ledger claims drawn on the page on show, sorted. */
  claims: () => string[];
  /** Whether the page's motion has come to rest (always, under reduced motion). */
  settled: () => boolean;
  /** Whether the page plays its motion or shows its still. */
  motion: () => Motion;
}>;

declare global {
  interface Window {
    infographics: Probe;
  }
}

const state = { current: SET[0]?.id ?? '', settled: false, motion: 'still' as Motion };

/** Set by the page on show; read by the probe. */
export const report = {
  /** A new page on show; its motion has not settled yet. Called again for the same page, it changes nothing. */
  page(id: string) {
    if (id === state.current && state.settled) return;
    state.current = id;
    state.settled = false;
  },
  /** The page's motion has started again (a 3D page, on the owner's action): it is not settled until it says so. */
  moving(id: string) {
    if (id === state.current) state.settled = false;
  },
  motion(motion: Motion) {
    state.motion = motion;
  },
  settled(id: string) {
    if (id === state.current) state.settled = true;
  },
};

const info = (id: string): PageInfo => {
  const page = SET.find((each) => each.id === id) ?? SET[0];
  if (!page) throw new Error('The set has no page.');
  return Object.freeze({ id: page.id, number: page.number, act: page.act, headline: page.headline, built: page.built !== undefined });
};

export function installProbe(): void {
  const probe: Probe = Object.freeze({
    pages: Object.freeze(SET.map((page) => info(page.id))),
    current: () => info(state.current),
    claims: () => {
      const shown = document.querySelector(`[data-page="${CSS.escape(state.current)}"]`);
      const ids = [...(shown?.querySelectorAll<HTMLElement | SVGElement>('[data-claim]') ?? [])].map((element) => element.dataset.claim ?? '');
      return [...new Set(ids)].filter(Boolean).sort();
    },
    settled: () => state.settled,
    motion: () => state.motion,
  });
  Object.defineProperty(window, 'infographics', { value: probe, writable: false, configurable: false });
}
