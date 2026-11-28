/**
 * store: what the prototype shows, in step with the URL fragment. The fragment uses the production
 * map's names for the place (`tier=T6`, `cluster=1A`, `select=tool:…`) and adds its own: `only=` and
 * `zoom=`, and for the page with the obelisk `stack=`, `holo=`, `legend=`, `lens=`, `theme=` and one key for each filter.
 * The mode last chosen there is also kept by the browser, for a visit that names none.
 */
import { useSyncExternalStore } from 'react';
import data from 'virtual:obelisk-data';
import { DECISION_STEPS } from '../../../src/display';
import type { DecisionStep } from '../../../src/display';
import { FILTER_NAMES, NO_FILTERS, passes } from '../../../src/state';
import type { FilterName, Filters } from '../../../src/state';
import { THEMES } from './theme';
import type { Theme } from './theme';

/** What the obelisk can project from its slots. */
export const PANELS = ['search', 'lens', 'filters', 'outline'] as const;
export type Panel = (typeof PANELS)[number];

/** A lens: the tools one role uses, the tools that serve one need, or the tools of one phase. With no value it is on and leaves every tool in reach. */
export interface Lens {
  type: 'role' | 'need' | 'phase';
  value: string | null;
}
const LENS_TYPES: Lens['type'][] = ['role', 'need', 'phase'];

export interface View {
  distance: 'stack' | 'tier' | 'cluster';
  tier: string | null;
  cluster: string | null;
  /** The selected tool's id. */
  selected: string | null;
  /** The steps left at full strength; every other mark fades. Empty for none faded. */
  only: DecisionStep[];
  /** The camera's range as a multiple of the fitted one, for a closer look than a click gives. */
  zoom: number;
  /** Whether the stack is called up, on the page that has the obelisk: off, the obelisk stands alone. */
  power: boolean;
  /** The hologram the obelisk projects, on the page that has the obelisk. */
  holo: Panel | null;
  /** Whether the legend of the decision classes is on the page with the obelisk. Null leaves it to the page layout. */
  legend: boolean | null;
  lens: Lens | null;
  filters: Filters;
  /** The mode of the page with the obelisk. */
  theme: Theme;
}

export interface Hover {
  tool: string;
  /** Where the mark is drawn, in pixels of the window. */
  x: number;
  y: number;
  /** Shown by a finger held in place. */
  held: boolean;
}

const THEME_KEY = 'obelisk-theme';
/** The mode the browser keeps from the last visit. It may keep none, or not be asked. */
function keptTheme(): string | null {
  try {
    return window.localStorage.getItem(THEME_KEY);
  } catch {
    return null;
  }
}

const toolOf = (id: string): string | null => (Object.hasOwn(data.tools, id) ? id : null);
const markOf = (tool: string) => data.flat.marks.find((mark) => mark.tool === tool);

function parse(fragment: string): View {
  const params = new URLSearchParams(fragment.replace(/^#/, ''));
  const select = params.get('select');
  const selected = select ? toolOf(select) : null;
  const clusterId = params.get('cluster') ?? (selected ? (markOf(selected)?.cluster ?? null) : null);
  const cluster = clusterId && Object.hasOwn(data.clusters, clusterId) ? clusterId : null;
  const tierId = cluster ? data.clusters[cluster]!.tier : params.get('tier');
  const tier = tierId && data.tiers.some((each) => each.id === tierId) ? tierId : null;
  const zoom = Number(params.get('zoom'));
  const holo = params.get('holo');
  const [lensType, lensValue] = (params.get('lens') ?? '').split(/:(.*)/s);
  const lens = LENS_TYPES.find((type) => type === lensType);
  const asked = params.get('theme') ?? keptTheme();
  return {
    distance: cluster ? 'cluster' : tier ? 'tier' : 'stack',
    tier,
    cluster,
    selected: cluster ? selected : null,
    only: (params.get('only') ?? '').split(',').filter((step): step is DecisionStep => DECISION_STEPS.includes(step as DecisionStep)),
    zoom: Number.isFinite(zoom) && zoom > 0 ? Math.min(1.3, Math.max(0.4, zoom)) : 1,
    power: params.get('stack') === 'on',
    holo: PANELS.find((panel) => panel === holo) ?? null,
    legend: params.get('legend') === 'on' ? true : params.get('legend') === 'off' ? false : null,
    lens: lens ? { type: lens, value: lensValue || null } : null,
    filters: Object.fromEntries(FILTER_NAMES.map((name) => [name, (params.get(name) ?? '').split('|').filter(Boolean)])) as unknown as Filters,
    theme: THEMES.find((theme) => theme === asked) ?? 'dark',
  };
}

function fragmentOf(view: View): string {
  const params = new URLSearchParams();
  if (view.cluster) params.set('cluster', view.cluster);
  else if (view.tier) params.set('tier', view.tier);
  if (view.selected) params.set('select', view.selected);
  if (view.only.length > 0) params.set('only', view.only.join(','));
  if (view.zoom !== 1) params.set('zoom', String(view.zoom));
  if (view.power) params.set('stack', 'on');
  if (view.holo) params.set('holo', view.holo);
  if (view.legend !== null) params.set('legend', view.legend ? 'on' : 'off');
  if (view.lens) params.set('lens', view.lens.value ? `${view.lens.type}:${view.lens.value}` : view.lens.type);
  if (view.theme !== 'dark') params.set('theme', view.theme);
  for (const name of FILTER_NAMES) if (view.filters[name].length > 0) params.set(name, view.filters[name].join('|'));
  return params.toString().replaceAll('%3A', ':').replaceAll('%2C', ',').replaceAll('%7C', '|');
}

let view = parse(window.location.hash);
let hover: Hover | null = null;
const listeners = new Set<() => void>();
const tell = (): void => listeners.forEach((listener) => listener());
const subscribe = (listener: () => void): (() => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

window.addEventListener('hashchange', () => {
  const next = parse(window.location.hash);
  if (fragmentOf(next) === fragmentOf(view)) return;
  view = next;
  hover = null;
  tell();
});

export const getView = (): View => view;
export const getHover = (): Hover | null => hover;
export const useView = (): View => useSyncExternalStore(subscribe, getView);
export const useHover = (): Hover | null => useSyncExternalStore(subscribe, getHover);

export function setView(change: Partial<View>): void {
  view = { ...view, ...change };
  if (change.theme) {
    try {
      window.localStorage.setItem(THEME_KEY, change.theme);
    } catch {
      // The mode then lasts for this visit only.
    }
  }
  const fragment = fragmentOf(view);
  history.replaceState(null, '', fragment ? `#${fragment}` : window.location.pathname + window.location.search);
  tell();
}

export function setHover(next: Hover | null): void {
  if (hover === next || (hover && next && hover.tool === next.tool && hover.x === next.x && hover.y === next.y)) return;
  hover = next;
  tell();
}

export const goStack = (): void => setView({ distance: 'stack', tier: null, cluster: null, selected: null, zoom: 1 });
export const goTier = (tier: string): void => setView({ distance: 'tier', tier, cluster: null, selected: null, zoom: 1 });
export const goCluster = (cluster: string, selected: string | null = null): void =>
  setView({ distance: 'cluster', tier: data.clusters[cluster]!.tier, cluster, selected, zoom: 1 });

/** Escape: closes the detail card first, then steps out one distance. */
export function stepOut(): void {
  if (view.selected) setView({ selected: null });
  else if (view.distance === 'cluster' && view.tier) goTier(view.tier);
  else if (view.distance === 'tier') goStack();
}

/** A click on a step of the legend: that step alone at full strength, or with the others, or all again. */
export function toggleOnly(step: DecisionStep): void {
  const only = view.only.includes(step) ? view.only.filter((each) => each !== step) : [...view.only, step];
  setView({ only: only.length === DECISION_STEPS.length ? [] : only });
}

/** Whether a tool is in reach under a lens. */
function inReach(lens: Lens | null, tool: string): boolean {
  if (!lens || lens.value === null) return true;
  const facts = data.tools[tool]!;
  if (lens.type === 'role') return facts.facets.used.includes(lens.value);
  return (lens.type === 'need' ? facts.needs : facts.phases).includes(lens.value);
}

/** Whether a tool is drawn at full strength: its step is left on by the legend, it is in reach under the lens, and it passes the filters. */
export function emphasised(shown: Pick<View, 'only' | 'lens' | 'filters'>, tool: string): boolean {
  const facts = data.tools[tool]!;
  return (shown.only.length === 0 || shown.only.includes(facts.step)) && inReach(shown.lens, tool) && passes(shown.filters, facts.facets);
}

/** How many tools are drawn at full strength. */
export const emphasisedCount = (shown: Pick<View, 'only' | 'lens' | 'filters'>): number => Object.keys(data.tools).filter((tool) => emphasised(shown, tool)).length;

export function toggleFilter(name: FilterName, value: string): void {
  const chosen = view.filters[name];
  setView({ filters: { ...view.filters, [name]: chosen.includes(value) ? chosen.filter((each) => each !== value) : [...chosen, value] } });
}

export const clearFilters = (): void => setView({ filters: NO_FILTERS });

export const reducedMotion = (): boolean => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
