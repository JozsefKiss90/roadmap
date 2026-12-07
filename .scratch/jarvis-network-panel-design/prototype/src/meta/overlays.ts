/**
 * The network panel's HTML overlays, carried over from the Jarvis prototype's app.js in its current
 * look: the glyphs, the hover card, the controls, the two-column legend, the galaxy word, the hint,
 * the header counts and the SVG fallback. They return HTML strings; colours are CSS roles only.
 * Ticket 15 restyled them to the HUD (meta.css); since ticket 39 a tier chip leads with its digit
 * (spec D12). The galaxy word crossfades on a focus change and the hint fades after the first interaction (paintChrome).
 * The cyberspace redesign (spec D11) restyles them again, in meta.css alone, as instruments on dark
 * glass: here only the galaxy word and the hint join the `.hud` elements, which take the dark roles in
 * both page themes (theme.ts), and the swatches take the scene's colours.
 */
import { CENTRE_RADIUS, RADII } from '../layout/index.ts';
import type { Catalogued, DataState, MetaContext } from './context.ts';
import { ICON_CELL, LEGEND_ICONS } from './legend-icons.ts';

export interface PanelView {
  state: DataState;
  cat: Catalogued;
  focus: string;
  legend: 'on' | 'off';
  theme: 'light' | 'dark';
  tags: 'on' | 'off';
  /** L8.5 v4: the tier titles (L2.4, L2.5) shown in the galaxy, or hidden (the default: the owner, 2026-12-07). */
  titles: 'on' | 'off';
}

const esc = (s: unknown) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const short = (s: string, n = 34) => (s.length > n ? s.slice(0, n - 1) + '…' : s);
const fmt = (n: number) => n.toLocaleString('en-GB');
const KIND_NAME: Record<string, string> = { tool: 'Tool', need: 'Need', cluster: 'Cluster', tier: 'Tier', note: 'Note' };
const liveName = (lv: string) => (lv === 'attention' ? 'in attention' : lv);

/**
 * The swatch roles (redesign spec D11): each resolves to the colour the scene draws that kind or
 * status in (src/meta/theme.ts SWATCH_ROLES), so a swatch matches the mark it names.
 */
const KC = {
  tier: 'var(--k-tier)', cluster: 'var(--k-cluster)', need: 'var(--k-need)', tool: 'var(--k-tool)', note: 'var(--k-note)',
  attention: 'var(--k-attention)', active: 'var(--k-active)', idle: 'var(--k-idle)', retired: 'var(--k-retired)',
};
export function glyph(name: string, size = 12): string {
  const v = (body: string) => `<svg class="glyph" width="${size}" height="${size}" viewBox="-7 -7 14 14" aria-hidden="true">${body}</svg>`;
  const icon = (d: string) => `<svg class="glyph" width="11" height="11" viewBox="0 0 12 12" aria-hidden="true"><path d="${d}" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>`;
  switch (name) {
    case 'tier': return v(`<path d="M-5,4.5 L-2,-5.5 A6,6 0 0 1 2,-5.5 L5,4.5 Z" fill="${KC.tier}"/>`);
    // [designed: 39] the 2D swatches (hover card, and the legend without WebGL) quote the new forms: a crystal, a wire octahedron, a voxel, a folded tile
    case 'cluster': return v(`<path d="M0,-5.6L3,-1.6L2,4.6L-2,4.6L-3,-1.6Z" fill="${KC.cluster}"/>`);
    case 'need': return v(`<path d="M0,-4.6L4.6,0L0,4.6L-4.6,0Z" fill="${KC.need}"/>`);
    case 'need-open': return v(`<path d="M0,-4.2L4.2,0L0,4.2L-4.2,0Z" fill="none" stroke="${KC.need}" stroke-width="1.5"/>`);
    case 'tool': return v(`<rect x="-3.4" y="-3.4" width="6.8" height="6.8" fill="${KC.tool}"/>`);
    case 'note': return v(`<path d="M-4,-4L1.6,-4L4,-1.6L4,4L-4,4Z" fill="none" stroke="${KC.note}" stroke-width="1.3"/>`);
    case 'catalogued': return v(`<rect x="-2.2" y="-2.2" width="4.4" height="4.4" fill="${KC.tool}" opacity=".45"/>`);
    case 'implemented': return v(`<rect x="-2.8" y="-2.8" width="5.6" height="5.6" fill="${KC.tool}"/><rect x="-5.2" y="-5.2" width="10.4" height="10.4" fill="none" stroke="${KC.tool}" stroke-width="1.2"/>`);
    case 'retired': return v(`<rect x="-3" y="-3" width="6" height="6" fill="none" stroke="${KC.retired}" stroke-width="1.3"/>`);
    case 'attention': return v(`<path d="M-4.6,-4.6h2.6v2.6h-2.6ZM2,-4.6h2.6v2.6h-2.6ZM-4.6,2h2.6v2.6h-2.6ZM2,2h2.6v2.6h-2.6Z" fill="${KC.attention}"/>`);
    case 'active': return v(`<circle r="4.4" fill="none" stroke="${KC.active}" stroke-width="1.6" stroke-dasharray="2 1.45"/>`);
    case 'idle': return v(`<rect x="-2.4" y="-1" width="4.8" height="2" fill="${KC.idle}"/>`);
    case 'reset': return icon('M2.5 6a3.5 3.5 0 1 0 1-2.5M2.5 1.8v2h2');
  }
  return '';
}

/** Counts and lookups for one data state (app.js model()). */
export function model(ctx: MetaContext, state: DataState) {
  const d = ctx.data;
  const servesByNeed: Record<string, string[]> = {};
  d.edges.filter((e) => e.k === 'serves').forEach((e) => (servesByNeed[e.t] ||= []).push(e.s));
  const status = (id: string) => ctx.status(id, state);
  const live = (id: string) => ctx.live(id, state);
  const implServing = (n: string) => (servesByNeed[n] || []).filter((t) => status(t) === 'implemented');
  const counts = (pred: (t: MetaContext['data']['tools'][number]) => boolean) => {
    const c = { catalogued: 0, implemented: 0, retired: 0, attention: 0, total: 0 };
    d.tools.forEach((t) => { if (!pred(t)) return; c.total++; c[status(t.id)]++; if (live(t.id) === 'attention') c.attention++; });
    return c;
  };
  const label = (id: string) =>
    d.tools.find((t) => t.id === id)?.label ?? d.needs.find((n) => n.id === id)?.label ?? d.clusters.find((c) => c.id === id)?.label ?? d.tiers.find((t) => t.id === id)?.label ?? id;
  return { status, live, implServing, counts, all: counts(() => true), label };
}
type Model = ReturnType<typeof model>;

function kindGlyph(ctx: MetaContext, m: Model, id: string, size?: number): string {
  const kind = ctx.kindOf(id);
  if (kind === 'need') return glyph(m.implServing(id).length ? 'need' : 'need-open', size);
  if (kind === 'tool') { const st = m.status(id); return glyph(st, size); }
  return kind ? glyph(kind, size) : '';
}

export function hoverHtml(ctx: MetaContext, m: Model, id: string): string {
  const kind = ctx.kindOf(id)!;
  const lv = m.live(id);
  const cluster = ctx.data.clusters.find((c) => c.id === id);
  const st = kind === 'tool' ? `${m.status(id)}${lv ? ' · ' + liveName(lv) : ''}`
    : kind === 'need' ? (m.implServing(id).length ? `served by ${m.implServing(id).length}` : 'uncovered')
    : cluster ? `${m.counts((t) => t.cluster === id).implemented} implemented of ${m.counts((t) => t.cluster === id).total}` : '';
  return `<div class="t">${esc(m.label(id))}</div><div class="s">${kindGlyph(ctx, m, id, 11)}<span>${KIND_NAME[kind]} · ${esc(id.replace(/^tool:/, ''))}</span></div><div class="s">${lv ? glyph(lv, 11) : ''}${st}</div>`;
}

/** The big word at the lower left (app.js galaxyWord). */
export function galaxyWord(ctx: MetaContext, m: Model, view: PanelView): string {
  const kind = ctx.kindOf(view.focus);
  if (!kind) return `<div class="cap"><b>${m.all.implemented} / ${fmt(ctx.data.tools.length)}</b><span>tools implemented</span></div><div class="w">Galaxy</div>`;
  const tiers = [...ctx.data.tiers].sort((a, b) => a.id.localeCompare(b.id));
  const code = kind === 'tier' ? `${view.focus} / ${tiers[tiers.length - 1]!.id}` : kind === 'tool' ? m.status(view.focus) : view.focus;
  return `<div class="cap"><b>${esc(code)}</b><span>${esc(short(m.label(view.focus), 44))}</span></div><div class="w">${KIND_NAME[kind]}</div>`;
}

/** The legend's entries and the registry assets that draw each one in the scene. */
export const LEGEND = {
  kinds: [['tool', 'Tool, a voxel', 'L5.1'], ['need', 'Need, filled when served', 'L5.2'], ['cluster', 'Cluster, at the rim', 'L5.3 L4.1'], ['tier', 'Tier, its wedge', 'L5.4 L2.1'], ['note', 'Free note', 'L5.5']],
  status: [['implemented', 'Implemented, raised', 'L6.1 L6.2'], ['catalogued', 'Catalogued, faint', 'L6.3 L6.4'], ['retired', 'Retired', 'L6.5'], ['attention', 'In attention', 'L6.6'], ['active', 'Active', 'L6.7'], ['idle', 'Idle', 'L6.8']],
} as const;

/** Controls, legend, galaxy word and hint (app.js galaxyChrome). */
export function chrome(ctx: MetaContext, m: Model, view: PanelView, late: boolean): string {
  const g = late ? ' g-late' : '';
  // ticket 16: each entry is a button (hover highlights, click isolates: legend.ts) holding its live
  // icon renders (legend-icons.ts); the 2D glyph stays for a page without WebGL
  const icons = (name: string) => `<span class="icons">${(LEGEND_ICONS[name] ?? []).map((code) => `<canvas class="icon" data-icon="${code}" width="${ICON_CELL}" height="${ICON_CELL}" aria-hidden="true"></canvas>`).join('')}</span>`;
  const li = ([name, text, assets]: readonly [string, string, string]) =>
    `<div class="li" data-asset="${assets}" data-legend="${name}" role="button" tabindex="0" aria-pressed="false">${glyph(name, 13)}${icons(name)}<span>${name === 'catalogued' ? `Catalogued, ${view.cat === 'hide' ? 'hidden' : 'faint'}` : text}</span></div>`;
  return `<div class="g-ctl hud${g}">
      <div class="seg"><button type="button" aria-pressed="${view.cat === 'hide'}" data-set="cat=${view.cat === 'hide' ? 'dim' : 'hide'}" data-key="cat" title="Catalogued tools ${view.cat === 'hide' ? 'hidden: show them dimmed' : 'dimmed: hide them'}">${view.cat === 'hide' ? 'Hide' : 'Dim'}</button></div>
      <div class="seg"><button type="button" aria-pressed="${view.titles === 'on'}" data-set="titles=${view.titles === 'on' ? 'off' : 'on'}" data-key="titles" title="Tier titles in the galaxy">Titles</button></div>
      <div class="seg"><button type="button" aria-pressed="${view.legend === 'on'}" data-set="legend=${view.legend === 'on' ? 'off' : 'on'}" data-key="legend">Legend</button></div>
      <button type="button" class="btn" data-reset>${glyph('reset')}Reset</button>
    </div>
    <div class="g-legend hud${g}" aria-label="Legend" ${view.legend === 'off' ? 'hidden' : ''}>
      <div class="col"><span class="h">Kinds</span>${LEGEND.kinds.map(li).join('')}</div>
      <div class="col"><span class="h">Status</span>${LEGEND.status.map(li).join('')}</div>
    </div>
    <div class="g-word hud${g}" data-key="${esc(view.focus)}">${galaxyWord(ctx, m, view)}</div>
    <div class="g-hint hud${g}">drag to turn · scroll to zoom<br>click to focus</div>`;
}

/** The region header's meta: the counts. */
export const headerMeta = (ctx: MetaContext, m: Model) => `${m.all.implemented} implemented of ${fmt(ctx.data.tools.length)} tools`;

/** A tier's digit, as the dial and the direction frame write it (spec D12): T0 is 0, T7 is 7. */
export function tierDigit(id: string): string {
  const m = /^T(\d+)$/.exec(id);
  return m ? String(Number(m[1])) : '';
}

/**
 * A tier or notes label's HTML (app.js ensureGalaxy). The tier chip leads with its digit (hidden from
 * assistive tech), then the code-free short name, as in the direction frame (ticket 39). The code
 * stays in the accessible name as visually hidden text, so the chip is still announced "T7 …".
 */
export const wedgeLabel = (ctx: MetaContext, id: string) =>
  id === 'notes' ? `notes <b>${ctx.notes.length}</b>`
    : `<i class="num" aria-hidden="true">${tierDigit(id)}</i><b class="code">${id}</b><span class="nm">${esc(short(ctx.data.tiers.find((t) => t.id === id)!.label, 24))}</span>`;

const reducedMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Writes the chrome (controls, legend, galaxy word, hint) into `el`, keeping what lives across renders:
 *
 *   - the hint (L8.7) fades for good after the first interaction with the panel: a press or a wheel on
 *     the stage, or a key anywhere on the page;
 *   - the galaxy word (L8.6) crossfades when the focus changes: the old word fades out over the new one.
 *
 * Under reduced motion both are instant: the hint is hidden at once and the word is swapped.
 */
export function paintChrome(el: HTMLElement, html: string): void {
  const old = el.querySelector<HTMLElement>('.g-word:not(.leave)');
  el.innerHTML = html;
  if (!el.dataset.hintWatch) {
    el.dataset.hintWatch = 'on';
    const stage = el.parentElement ?? el;
    const first = () => {
      el.dataset.touched = 'true';
      el.querySelector('.g-hint')?.classList.add('gone');
      stage.removeEventListener('pointerdown', first, true);
      stage.removeEventListener('wheel', first, true);
      document.removeEventListener('keydown', first, true);
    };
    stage.addEventListener('pointerdown', first, true);
    stage.addEventListener('wheel', first, { capture: true, passive: true });
    document.addEventListener('keydown', first, true);
  }
  if (el.dataset.touched) el.querySelector('.g-hint')?.classList.add('gone');
  const word = el.querySelector<HTMLElement>('.g-word');
  if (old && word && old.dataset.key !== word.dataset.key && !reducedMotion()) {
    old.classList.remove('g-late');
    old.classList.add('leave');
    old.setAttribute('aria-hidden', 'true');
    el.appendChild(old);
    old.addEventListener('animationend', () => old.remove(), { once: true });
    word.classList.add('enter');
  }
}

function arcPath(r0: number, r1: number, a0: number, a1: number) {
  const p = (r: number, a: number) => `${(r * Math.sin(a)).toFixed(1)},${(-r * Math.cos(a)).toFixed(1)}`, big = a1 - a0 > Math.PI ? 1 : 0;
  return `M${p(r1, a0)}A${r1},${r1} 0 ${big} 1 ${p(r1, a1)}L${p(r0, a1)}A${r0},${r0} 0 ${big} 0 ${p(r0, a0)}Z`;
}

/** The flat radial shown when the browser has no WebGL, kept as it is (app.js fallbackNetwork). */
export function fallbackNetwork(ctx: MetaContext, m: Model, view: PanelView): string {
  const { pos, wedges } = ctx.layout;
  let s = '';
  const xy = ([a, r]: [number, number]) => [r * Math.sin(a), -r * Math.cos(a)];
  wedges.forEach((w, i) => { s += `<path d="${arcPath(CENTRE_RADIUS, RADII.plateOuter, w.a0, w.a1)}" fill="var(--fb-${i % 2 ? 'plate-alt' : 'plate'})" stroke="var(--fb-line)" ${w.notes ? '' : `data-focus="${w.id}" style="cursor:pointer"`}/>`; });
  ctx.data.tools.forEach((t) => {
    const st = m.status(t.id), [x, y] = xy(pos[t.id]!);
    if (st === 'catalogued' && view.cat === 'hide' && view.focus !== t.id) return;
    s += `<circle cx="${x!.toFixed(1)}" cy="${y!.toFixed(1)}" r="${st === 'implemented' ? 4 : 2}" fill="var(--fb-tool)" opacity="${st === 'implemented' ? 1 : 0.45}" data-focus="${t.id}" style="cursor:pointer"><title>${esc(t.label)}</title></circle>`;
  });
  ctx.data.needs.forEach((n) => {
    const [x, y] = xy(pos[n.id]!), cov = m.implServing(n.id).length;
    s += `<path d="M${x},${y! - 6}L${x! + 6},${y}L${x},${y! + 6}L${x! - 6},${y}Z" fill="${cov ? 'var(--fb-need)' : 'none'}" stroke="var(--fb-need)" data-focus="${n.id}" style="cursor:pointer"><title>${esc(n.label)}</title></path>`;
  });
  return `<svg class="g-fallback" viewBox="-500 -500 1000 1000" preserveAspectRatio="xMidYMid meet" role="img" aria-label="The galaxy, drawn flat: this browser has no WebGL">${s}</svg>`;
}
