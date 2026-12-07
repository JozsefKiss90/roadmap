/**
 * The Jarvis layout's galaxy module, from v1 on (ticket 20): the meta prototype's network panel
 * (src/meta/) mounted in the original layout's centre region, in place of the original galaxy.js.
 *
 * layout/build.mjs bundles this file with Rolldown to one IIFE, `JarvisGalaxyModule`, and puts it
 * where the original build put galaxy.js. It keeps galaxy.js's contract with the original app.js:
 *
 *   window.JarvisGalaxy.create(host, data, cb) -> { update, setTheme, reset, attach }
 *
 * and adds what the layout build's small app.js seams call (see SEAMS in layout/build.mjs):
 *
 *   - `chrome(el, view)`: paints the meta prototype's chrome (controls, live legend, galaxy word, hint)
 *     where app.js painted its own;
 *   - `url(q)`: writes the app's state to the fragment, as the meta prototype does, keeping the
 *     fragment keys only the panel reads (`tier`, `notes`, `tags`, `titles`).
 *
 * The app's data argument is not used: the panel builds its own layout (src/layout/) from the same
 * mock dataset, which the page carries once in `<script id="mock">`. Clicks, Escape and R stay with
 * app.js, which calls back into this module. The read-only test hook is `window.metaPanel` and the
 * ready signal `html[data-ready="true"]`, as on the meta prototype's own page.
 */
import { metaContext, type MetaData } from '../src/meta/context.ts';
import { DEMO_NOTE_IDS } from '../src/assets/l5-free-note/demo.ts';
import { installHook } from '../src/meta/hook.ts';
import { chrome, fallbackNetwork, hoverHtml, model, paintChrome, wedgeLabel, type PanelView } from '../src/meta/overlays.ts';
import { createPanel } from '../src/meta/panel.ts';
import { look } from '../src/look/index.ts';
import { createLegendIcons } from '../src/meta/legend-icons.ts';
import { installLegend } from '../src/meta/legend.ts';

/** Test-only: ids or codes treated as approved. Only a test build sets it (layout/build.mjs --approve). */
declare const __LAYOUT_APPROVE__: string;
const APPROVE: string[] = __LAYOUT_APPROVE__.split(',').map((s) => s.trim()).filter(Boolean);

/** Fragment keys that only the panel reads; app.js's setS keeps them when it rewrites the fragment. */
const PANEL_KEYS = ['tier', 'notes', 'tags', 'titles'];

/** The URL's state: the fragment first, then the query string the original layout used. */
const params = () => new URLSearchParams(`${location.hash.slice(1)}&${location.search.slice(1)}`);

/** What app.js passes to `chrome`: its state, less the section and the note. */
type AppView = Pick<PanelView, 'state' | 'cat' | 'focus' | 'legend' | 'theme'>;

interface Adapter {
  update(): void;
  setTheme(theme: PanelView['theme']): void;
  reset(): void;
  attach(host: HTMLElement): void;
  chrome(el: HTMLElement, view: AppView): void;
}

function create(host: HTMLElement, _data: unknown, cb: { onFocus(id: string): void; theme?: PanelView['theme'] }): Adapter {
  const data = JSON.parse(document.getElementById('mock')!.textContent!) as MetaData;
  const demoNotes = params().get('notes') === 'demo';
  const ctx = metaContext(data, { notes: demoNotes ? DEMO_NOTE_IDS : [] });
  const p = params();
  let view: PanelView = {
    state: p.get('state') === 'day1' ? 'day1' : 'mock',
    cat: p.get('cat') === 'hide' ? 'hide' : 'dim',
    focus: ctx.kindOf(p.get('focus') ?? '') ? p.get('focus')! : '',
    legend: p.get('legend') === 'on' ? 'on' : 'off',
    theme: cb.theme ?? (p.get('theme') === 'light' ? 'light' : 'dark'), // layout v4: dark by default
    tags: p.get('tags') === 'off' ? 'off' : 'on',
    titles: p.get('titles') === 'on' ? 'on' : 'off',
  };
  let M = model(ctx, view.state);

  if (APPROVE.length) {
    const note = document.createElement('p');
    note.className = 'test-build';
    note.textContent = `Test build: treats ${APPROVE.join(', ')} as approved. Never ship this file.`;
    document.body.prepend(note);
  }

  const panel = createPanel(host, ctx, {
    onFocus: cb.onFocus,
    labelOf: (id) => { const l = M.label(id); return l.length > 40 ? l.slice(0, 39) + '…' : l; },
    hoverHtml: (id) => hoverHtml(ctx, M, id),
    labelHtml: (id) => wedgeLabel(ctx, id),
    theme: view.theme,
    approve: APPROVE,
  });
  if (!panel) host.innerHTML = fallbackNetwork(ctx, M, view);

  // The chrome lives across app.js's re-renders: the live legend keeps its listeners on it.
  const chromeEl = document.createElement('div');
  chromeEl.className = 'chrome';
  const legendIcons = createLegendIcons({ look, approve: APPROVE, reduced: () => matchMedia('(prefers-reduced-motion: reduce)').matches, tier: () => panel?.inner.effects.tier ?? 'high' });
  const legend = installLegend(chromeEl, { icons: panel ? legendIcons : { attach() {}, info: legendIcons.info, setTheme() {}, dispose() {} }, apply: (selection) => panel?.setLegend(selection) });
  host.classList.toggle('no-tags', view.tags === 'off');
  let painted = false;
  // L9.7: the HUD over the scene follows the scene's theme (theme.ts's [data-scene=light] rule), as on the
  // meta page. app.js rebuilds the stage body on a section change and moves the host into it, so the
  // attribute is set again on every paint and theme change.
  const syncScene = () => {
    const scene = panel?.sceneTheme() ?? 'dark';
    const stage = host.closest<HTMLElement>('.stagebody');
    if (stage) stage.dataset.scene = scene;
    legendIcons.setTheme(scene);
  };

  // L8.5 v4's Titles key is the panel's own state: app.js's setS keeps only its own keys, so the panel
  // handles the click before it reaches app.js's document listener, and keeps `titles=on` in the fragment.
  const setTitles = (titles: PanelView['titles']) => {
    const q = new URLSearchParams(location.hash.slice(1));
    if (titles === 'on') q.set('titles', 'on'); else q.delete('titles');
    history.replaceState(null, '', location.pathname + (q.toString() ? '#' + q : ''));
    adapter.chrome(chromeEl, view);
  };
  chromeEl.addEventListener('click', (ev) => {
    if (!(ev.target as Element).closest('[data-key="titles"]')) return;
    ev.stopPropagation();
    setTitles(view.titles === 'on' ? 'off' : 'on');
  });
  window.addEventListener('hashchange', () => {
    const titles = params().get('titles') === 'on' ? 'on' : 'off';
    if (titles !== view.titles) adapter.chrome(chromeEl, view);
  });

  const adapter: Adapter = {
    chrome(el, next) {
      view = { ...view, ...next, focus: ctx.kindOf(next.focus) ? next.focus : '', tags: params().get('tags') === 'off' ? 'off' : 'on', titles: params().get('titles') === 'on' ? 'on' : 'off' };
      M = model(ctx, view.state);
      if (el !== chromeEl) el.replaceWith(chromeEl);
      // keep keyboard focus on the control that was pressed across the re-render (as src/meta/main.ts)
      const active = document.activeElement as HTMLElement | null;
      const key = active && chromeEl.contains(active)
        ? active.dataset.key ? `[data-key="${active.dataset.key}"]` : active.dataset.set ? `[data-set="${active.dataset.set}"]` : active.hasAttribute('data-reset') ? '[data-reset]' : null
        : null;
      paintChrome(chromeEl, chrome(ctx, M, view, !painted));
      legend.afterRender();
      if (key) chromeEl.querySelector<HTMLElement>(key)?.focus();
      host.classList.toggle('no-tags', view.tags === 'off');
      host.classList.toggle('no-titles', view.titles === 'off');
      syncScene();
      painted = true;
    },
    update() {
      if (panel) panel.update({ nodes: ctx.sceneNodes(view.state, view.cat, view.focus), focus: view.focus });
      else host.querySelector('.g-fallback')!.outerHTML = fallbackNetwork(ctx, M, view);
    },
    setTheme(theme) {
      view = { ...view, theme };
      panel?.setTheme(theme);
      syncScene();
    },
    reset() {
      panel?.reset();
    },
    // app.js moves the same host between section re-renders; the panel's resize observer follows it
    attach() {},
  };

  const hook = installHook({ ctx, panel, view: () => view, approve: APPROVE, legend: () => ({ ...legend.state(), icons: legendIcons.info() }) });
  // ready only once the load reveal has ended at rest (ticket 18), and two frames later
  const markReady = () => requestAnimationFrame(() => requestAnimationFrame(() => {
    hook.ready = true;
    document.documentElement.dataset.ready = 'true';
  }));
  if (panel) panel.whenAtRest(markReady); else markReady();
  return adapter;
}

/** app.js's setS: the state goes to the fragment, with the panel's own keys kept. */
function url(q: URLSearchParams) {
  const now = new URLSearchParams(location.hash.slice(1));
  for (const k of PANEL_KEYS) { const v = now.get(k); if (v) q.set(k, v); }
  history.replaceState(null, '', location.pathname + (q.toString() ? '#' + q : ''));
}

(window as unknown as { JarvisGalaxy: unknown }).JarvisGalaxy = { create, url };
