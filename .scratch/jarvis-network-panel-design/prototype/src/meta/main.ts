/**
 * The meta prototype page: the Galaxy Centre and Network Panel alone, at the size the network panel
 * region has in the Jarvis layout (the centre column at a 1440 px viewport: 808 × 640). Vanilla
 * three.js, no React. Every state is in the fragment:
 *
 *   #state=mock|day1&cat=dim|hide&focus=<id>&legend=on&theme=light|dark&tags=off
 *
 * The page carries over the Jarvis prototype's network panel behaviour (app.js and galaxy.js) and
 * composes the registry's assets (compose.ts). Test hook: window.metaPanel (hook.ts); ready signal:
 * html[data-ready="true"].
 */
import mock from '../data/mock.json';
import { metaContext, type MetaData } from './context.ts';
import { DEMO_NOTE_IDS } from '../assets/l5-free-note/demo.ts';
import { installHook } from './hook.ts';
import { chrome, fallbackNetwork, headerMeta, hoverHtml, model, paintChrome, wedgeLabel, type PanelView } from './overlays.ts';
import { createPanel } from './panel.ts';
import { look } from '../look/index.ts';
import { createLegendIcons } from './legend-icons.ts';
import { installLegend } from './legend.ts';
import { paletteCss } from './theme.ts';
import './meta.css';
import { DIRECTION_S0 } from '../direction-s0/drawings.ts';
import { S0_HUD_CSS } from '../look/direction-s0.ts';

/** THROWAWAY, test-only (spec revision 2, S0): `#direction=s0` draws the direction frame on the same map. */
const DIRECTION = new URLSearchParams(location.hash.slice(1)).get('direction') === 's0';
if (DIRECTION) {
  const style = document.createElement('style');
  style.textContent = S0_HUD_CSS;
  document.head.appendChild(style);
  document.documentElement.classList.add('direction-s0');
}
/** S0: the tier chip leads with the dial's digit, not a Roman numeral. */
const s0Label = (id: string) => id === 'notes' ? wedgeLabel(ctx, id) : wedgeLabel(ctx, id).replace(/<i class="num"[^>]*>[^<]*<\/i><b>[^<]*<\/b>/, `<i class="num" aria-hidden="true">${id.replace(/^T/, '')}</i>`);

/** Test-only: ids or codes treated as approved. Only a test build sets it (scripts/build-meta.mjs --approve). */
const APPROVE: string[] = String((import.meta as unknown as { env?: Record<string, string | undefined> }).env?.VITE_META_APPROVE ?? '')
  .split(',').map((s) => s.trim()).filter(Boolean);

// The mock dataset has no free notes; `#notes=demo` places demo ones in the notes wedge (ticket 12).
const DEMO_NOTES = new URLSearchParams(location.hash.slice(1)).get('notes') === 'demo';
const ctx = metaContext(mock as unknown as MetaData, { notes: DEMO_NOTES ? DEMO_NOTE_IDS : [] });

// ---------- state, all in the fragment ----------
function readView(): PanelView {
  const p = new URLSearchParams(location.hash.slice(1));
  const focus = p.get('focus') ?? '';
  return {
    state: p.get('state') === 'day1' ? 'day1' : 'mock',
    cat: p.get('cat') === 'hide' ? 'hide' : 'dim',
    focus: ctx.kindOf(focus) ? focus : '',
    legend: p.get('legend') === 'on' ? 'on' : 'off',
    theme: p.get('theme') === 'light' ? 'light' : 'dark',
    tags: p.get('tags') === 'off' ? 'off' : 'on',
  };
}
let S = readView();
function setS(patch: Partial<PanelView>) {
  S = { ...S, ...patch };
  const q = new URLSearchParams();
  if (S.state !== 'mock') q.set('state', S.state);
  if (S.cat !== 'dim') q.set('cat', S.cat);
  if (S.focus) q.set('focus', S.focus);
  if (S.legend === 'on') q.set('legend', 'on');
  if (S.theme !== 'dark') q.set('theme', S.theme);
  if (S.tags === 'off') q.set('tags', 'off');
  if (DEMO_NOTES) q.set('notes', 'demo');
  const tier = new URLSearchParams(location.hash.slice(1)).get('tier'); // the effects tier (ticket 17) stays in the fragment
  if (tier) q.set('tier', tier);
  history.replaceState(null, '', q.toString() ? '#' + q : location.pathname + location.search);
  render();
}

// ---------- the frame ----------
const palette = document.createElement('style');
palette.id = 'palette';
palette.textContent = paletteCss();
document.head.appendChild(palette);

const region = document.querySelector<HTMLElement>('[data-region=centre]')!;
const metaEl = region.querySelector<HTMLElement>('.rh .meta')!;
const stage = region.querySelector<HTMLElement>('.stagebody')!;
const host = document.createElement('div');
host.className = 'galaxy';
stage.appendChild(host);
const chromeEl = document.createElement('div');
chromeEl.className = 'chrome';
stage.appendChild(chromeEl);
const proto = document.getElementById('proto')!;
if (APPROVE.length) {
  const note = document.createElement('p');
  note.className = 'test-build';
  note.textContent = `Test build: treats ${APPROVE.join(', ')} as approved. Never ship this file.`;
  document.querySelector('.meta-page')!.prepend(note);
}

let M = model(ctx, S.state);
const panel = createPanel(host, ctx, {
  onFocus: (id) => setS({ focus: id === S.focus ? '' : id }),
  labelOf: (id) => { const l = M.label(id); return l.length > 40 ? l.slice(0, 39) + '…' : l; },
  hoverHtml: (id) => hoverHtml(ctx, M, id),
  labelHtml: (id) => (DIRECTION ? s0Label(id) : wedgeLabel(ctx, id)),
  theme: S.theme,
  approve: APPROVE,
  direction: DIRECTION ? { drawings: DIRECTION_S0 } : undefined,
});
if (!panel) host.innerHTML = fallbackNetwork(ctx, M, S);
// ticket 16: the live legend, its icons from one shared offscreen render (never without WebGL)
const legendIcons = createLegendIcons({ look, approve: APPROVE, reduced: () => matchMedia('(prefers-reduced-motion: reduce)').matches, tier: () => panel?.inner.effects.tier ?? 'high' }); // follows the scene's tier, live and after the auto fallback
const legend = installLegend(chromeEl, { icons: panel ? legendIcons : { attach() {}, info: legendIcons.info, dispose() {} }, apply: (selection) => panel?.setLegend(selection) });
host.classList.toggle('no-tags', S.tags === 'off');

let rendered = false;
function render() {
  M = model(ctx, S.state);
  document.documentElement.dataset.theme = S.theme;
  metaEl.textContent = headerMeta(ctx, M);
  // keep keyboard focus on the control that was pressed across the re-render
  const active = document.activeElement as HTMLElement | null;
  const key = active && chromeEl.contains(active)
    ? active.dataset.key ? `[data-key="${active.dataset.key}"]` : active.dataset.set ? `[data-set="${active.dataset.set}"]` : active.hasAttribute('data-reset') ? '[data-reset]' : null
    : null;
  paintChrome(chromeEl, chrome(ctx, M, S, !rendered));
  legend.afterRender();
  if (key) chromeEl.querySelector<HTMLElement>(key)?.focus();
  host.classList.toggle('no-tags', S.tags === 'off');
  if (panel) {
    panel.setTheme(S.theme);
    panel.update({ nodes: ctx.sceneNodes(S.state, S.cat, S.focus), focus: S.focus });
  } else if (rendered) host.querySelector('.g-fallback')!.outerHTML = fallbackNetwork(ctx, M, S);
  renderBar();
  rendered = true;
}
function renderBar() {
  const b = (on: boolean, set: string, l: string) => `<button type="button" aria-pressed="${on}" data-set="${set}">${l}</button>`;
  proto.innerHTML = `<span class="lbl">Meta prototype</span>
    <div class="seg">${b(S.state === 'mock', 'state=mock', 'Mock later')}${b(S.state === 'day1', 'state=day1', 'Day one')}</div>
    <div class="seg">${b(S.theme === 'light', 'theme=light', 'Light')}${b(S.theme === 'dark', 'theme=dark', 'Dark')}</div>
    <div class="seg">${b(S.tags === 'on', S.tags === 'on' ? 'tags=off' : 'tags=on', 'Stand-in tags')}</div>`;
}

// ---------- input ----------
document.addEventListener('click', (ev) => {
  const el = (ev.target as Element).closest<HTMLElement>('[data-focus],[data-set],[data-reset]');
  if (!el) return;
  const d = el.dataset;
  if (d.set) { const [k, v] = d.set.split('=') as [keyof PanelView, string]; setS({ [k]: v } as Partial<PanelView>); }
  else if (d.reset !== undefined) { setS({ focus: '' }); panel?.reset(); }
  else if (d.focus !== undefined) setS({ focus: d.focus });
});
document.addEventListener('keydown', (ev) => {
  if ((ev.target as Element).closest('input,textarea,[contenteditable]') || ev.metaKey || ev.ctrlKey || ev.altKey) return;
  if (ev.key === 'Escape') { setS({ focus: '' }); return; }
  if ((ev.key === 'r' || ev.key === 'R') && panel) { setS({ focus: '' }); panel.reset(); }
});
window.addEventListener('hashchange', () => { const next = readView(); if (JSON.stringify(next) !== JSON.stringify(S)) { S = next; render(); } });

render();
const hook = installHook({ ctx, panel, view: () => S, approve: APPROVE, legend: () => ({ ...legend.state(), icons: legendIcons.info() }) });
// ready only once the load reveal has ended at rest (ticket 18), and two frames later
const markReady = () => requestAnimationFrame(() => requestAnimationFrame(() => {
  hook.ready = true;
  document.documentElement.dataset.ready = 'true';
}));
if (panel) panel.whenAtRest(markReady); else markReady();

