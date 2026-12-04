/**
 * The live legend's behaviour (L8.4, ticket 16): hover highlights, click isolates. The legend's HTML
 * is written by overlays.ts (chrome) on every render; this module keeps what lives across renders,
 * with listeners on the chrome element (event delegation), and hands the scene its state through
 * `panel.setLegend`:
 *
 *   - pointer over an entry, or keyboard focus on it: `hover` is the entry's key (legend-match.ts), so
 *     every matching element is drawn highlighted and the rest recede;
 *   - a click, Enter or Space on an entry: `isolate` is its key, until the same entry is clicked again
 *     or Escape is pressed (another entry's click moves the isolation to it);
 *   - closing the legend clears both, so nothing stays filtered by a legend that is not shown.
 *
 * The entries are `.li[data-legend]` with role="button" and aria-pressed; the hovered one carries the
 * `hot` class and the legend the `data-isolate` attribute.
 */
import type { LegendIcons } from './legend-icons.ts';

export interface LegendSelection { hover: string | null; isolate: string | null }

export function installLegend(root: HTMLElement, options: { icons: LegendIcons; apply(selection: LegendSelection): void }) {
  let hover: string | null = null, isolate: string | null = null;
  const entryOf = (target: EventTarget | null) => (target instanceof Element ? target.closest<HTMLElement>('.g-legend .li[data-legend]') : null);

  function paint() {
    const legend = root.querySelector<HTMLElement>('.g-legend');
    if (!legend || legend.hidden) { hover = null; isolate = null; }
    root.querySelectorAll<HTMLElement>('.g-legend .li[data-legend]').forEach((li) => {
      li.classList.toggle('hot', li.dataset.legend === hover);
      li.setAttribute('aria-pressed', String(li.dataset.legend === isolate));
    });
    if (legend) {
      if (isolate) legend.dataset.isolate = isolate;
      else delete legend.dataset.isolate;
    }
  }
  function set(next: Partial<LegendSelection>) {
    const h = next.hover !== undefined ? next.hover : hover, i = next.isolate !== undefined ? next.isolate : isolate;
    if (h === hover && i === isolate) return;
    hover = h;
    isolate = i;
    paint();
    options.apply({ hover, isolate });
  }
  const toggle = (key: string) => set({ isolate: isolate === key ? null : key });

  root.addEventListener('pointerover', (e) => { const li = entryOf(e.target); if (li) set({ hover: li.dataset.legend! }); });
  root.addEventListener('pointerout', (e) => {
    const li = entryOf(e.target);
    if (li && !li.contains(e.relatedTarget as Node | null)) set({ hover: null });
  });
  root.addEventListener('focusin', (e) => { const li = entryOf(e.target); if (li) set({ hover: li.dataset.legend! }); });
  root.addEventListener('focusout', (e) => { if (entryOf(e.target) && !entryOf(e.relatedTarget)) set({ hover: null }); });
  root.addEventListener('click', (e) => { const li = entryOf(e.target); if (li) toggle(li.dataset.legend!); });
  root.addEventListener('keydown', (e) => {
    const li = entryOf(e.target);
    if (li && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); toggle(li.dataset.legend!); }
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && isolate) set({ isolate: null }); });

  return {
    /** After every chrome render: re-mark the entries, clear the state if the legend closed, and redraw the icons. */
    afterRender() {
      const before = `${hover}|${isolate}`;
      paint();
      if (`${hover}|${isolate}` !== before) options.apply({ hover, isolate });
      options.icons.attach(root);
    },
    state: (): LegendSelection => ({ hover, isolate }),
  };
}
