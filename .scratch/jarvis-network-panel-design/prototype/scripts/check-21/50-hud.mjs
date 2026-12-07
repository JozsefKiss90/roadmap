/**
 * The HUD (redesign spec D11, D6 row M07, D14 rows L2.4, L2.5 and L8.3 to L8.8; "Redesign-specific
 * assertions": HUD, and the DOM half of Themes). Measured facts only: DOM queries, computed styles,
 * screen boxes and the hook, never pixels.
 *
 * Since ticket 40 only what must not change is held here; the HUD's look (versions, roles, rims, swatches, faces,
 * brackets, glass, glow, hot rim, focus ring) is 39-hud.mjs's (spec revision 3, D12).
 *
 *   1. look data   every HUD number comes from a look file, inside its range; both builds draw all eight overlays
 *   2. themes      every in-panel overlay resolves the DARK roles in both page themes, and draws the same
 *                  text colours in both; the panel header (L8.8) follows the page
 *   4. type        nothing below 11 px; the layout carries both faces
 *   5. frames      no radius anywhere; the clipped corner on chips and keys only, inside its range, drawn by a
 *                  pseudo-element; blur on the card only; no skew, rotation, scale or perspective on anything
 *                  that bears text; no transition under reduced motion
 *   6. contrast    every HUD text against its glass (over the void) holds WCAG AA, 4.5:1, in both themes
 *   7. unchanged   what check-meta-15 and 16 do not hold: each chip at its anchor (r 482, notes r 545),
 *                  roles and aria attributes, the tab order by real Tab presses, the focus ring, the keys
 *
 * The look is read on the test build (in layout mode the layout's own test build, made from these
 * sources) and on the shipped page; in layout mode the shipped page is the newest RELEASED layout,
 * which predates the redesign unless META_LAYOUT_FILE names a build of these sources, so it is skipped.
 */
import mock from '../../src/data/mock.json' with { type: 'json' };
import { galaxyLayout, polar, RADII } from '../../src/layout/index.ts';
import { hexToSrgb, inRange, MATERIALS, PALETTE, valueOf } from '../../src/look/index.ts';
import { HUD_LOOKS, HUD_ROLES, hudNumbers } from '../../src/meta/theme.ts';
import { LAYOUT_WIDTH } from '../page.mjs';

export const title = 'HUD (D11, M07): dark roles in both themes, type floor, frames, contrast, and what must not change';

const OVERLAYS = { 'L2.4': '.g-label[data-focus]', 'L2.5': '.g-label[data-wedge="notes"]', 'L8.3': '.g-hover', 'L8.4': '.g-legend', 'L8.5': '.g-ctl', 'L8.6': '.g-word', 'L8.7': '.g-hint' };
const AA = 4.5;
const TAB_ORDER = ['T0', 'T1', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'Dim', 'Titles', 'Legend', 'Reset',
  'li:tool', 'li:need', 'li:cluster', 'li:tier', 'li:note', 'li:implemented', 'li:catalogued', 'li:retired', 'li:attention', 'li:active', 'li:idle'];

const dark = PALETTE.dark;
const near = (/** @type {{r:number,g:number,b:number}} */ c, /** @type {string} */ hex) => { const [r, g, b] = hexToSrgb(hex); return Math.abs(c.r - r) < 0.006 && Math.abs(c.g - g) < 0.006 && Math.abs(c.b - b) < 0.006; };
const sameHex = (/** @type {string} */ a, /** @type {string} */ b) => a.trim().toLowerCase() === b.toLowerCase();

/** The label anchors, as src/meta/panel.ts places them: each wedge's middle at the label radius. */
const layout = galaxyLayout(mock);
const ANCHORS = layout.wedges.map((w) => ({ id: w.id, world: polar((w.a0 + w.a1) / 2, w.notes ? RADII.notesLabel : RADII.tierLabel, 0) }));

/** In the page: everything the section reads in one load. */
function survey({ overlays, roles, anchors, backdrop }) {
  const panel = document.querySelector('[data-region=centre]');
  const parse = (text) => {
    const nums = (text.match(/-?[\d.]+(?:e-?\d+)?%?/g) ?? []).map((n) => (n.endsWith('%') ? parseFloat(n) / 100 : parseFloat(n)));
    if (text.startsWith('color(')) return { r: nums[0], g: nums[1], b: nums[2], a: nums[3] ?? 1 };
    return { r: nums[0] / 255, g: nums[1] / 255, b: nums[2] / 255, a: nums[3] ?? 1 };
  };
  const hex = (h) => ({ r: parseInt(h.slice(1, 3), 16) / 255, g: parseInt(h.slice(3, 5), 16) / 255, b: parseInt(h.slice(5, 7), 16) / 255, a: 1 });
  const over = (top, under) => ({ r: top.r * top.a + under.r * (1 - top.a), g: top.g * top.a + under.g * (1 - top.a), b: top.b * top.a + under.b * (1 - top.a), a: 1 });
  const lin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  const lum = (c) => 0.2126 * lin(c.r) + 0.7152 * lin(c.g) + 0.0722 * lin(c.b);
  const ratio = (a, b) => { const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x); return (hi + 0.05) / (lo + 0.05); };
  const drawn = (el, pseudo) => { const cs = getComputedStyle(el, pseudo); return cs.content !== 'none' && cs.content !== 'normal' && cs.display !== 'none'; };
  const fills = (el, root) => {
    const list = [];
    for (let at = el; at; at = at.parentElement) {
      for (const pseudo of [null, '::before']) {
        if (pseudo && !drawn(at, pseudo)) continue;
        const cs = getComputedStyle(at, pseudo);
        const c = parse(cs.backgroundColor);
        if (c.a > 0.01) list.push(c);
      }
      if (at === root) break;
    }
    return list;
  };
  const name = (el, root) => (el === root ? '' : el.className && typeof el.className === 'string' ? `.${el.className.split(' ')[0]}` : el.tagName.toLowerCase());
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const out = { reduced, roles: {}, ink: {}, moving: [], text: [], radius: [], bent: [], blur: [], clipped: [], small: [] };
  for (const [code, selector] of Object.entries(overlays)) {
    const roots = [...panel.querySelectorAll(selector)];
    out.roles[code] = roots.length ? Object.fromEntries(roles.map((role) => [role, getComputedStyle(roots[0]).getPropertyValue(`--${role}`).trim()])) : null;
    // the colour a root hands down to anything in it that draws with currentColor
    out.ink[code] = roots.length ? getComputedStyle(roots[0]).color : null;
    for (const root of roots) {
      for (const el of [root, ...root.querySelectorAll('*')]) {
        if (el.closest('svg')) continue;
        const cs = getComputedStyle(el);
        for (const pseudo of [null, '::before', '::after']) {
          if (pseudo && !drawn(el, pseudo)) continue;
          const ps = pseudo ? getComputedStyle(el, pseudo) : cs;
          if (['borderTopLeftRadius', 'borderTopRightRadius', 'borderBottomLeftRadius', 'borderBottomRightRadius'].some((k) => parseFloat(ps[k]) > 0)) out.radius.push(`${code} ${name(el, root)}${pseudo ?? ''}`);
          if (reduced && ps.transitionDuration.split(',').some((t) => parseFloat(t) > 0)) out.moving.push(`${code} ${name(el, root)}${pseudo ?? ''} ${ps.transitionDuration}`);
          if (ps.backdropFilter && ps.backdropFilter !== 'none') out.blur.push(`${code} ${name(el, root)}${pseudo ?? ''} ${ps.backdropFilter}`);
        }
        if (cs.clipPath !== 'none') out.clipped.push(`${code} ${name(el, root)}`);
        if (![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue;
        // a text-bearing element, and every ancestor up to its overlay: a translation only
        for (let at = el; at; at = at.parentElement) {
          const ts = getComputedStyle(at);
          const m = ts.transform === 'none' ? null : ts.transform;
          const flat = !m || (/^matrix\(/.test(m) && (() => { const [a, b, c, d] = m.slice(7, -1).split(',').map(Number); return a === 1 && b === 0 && c === 0 && d === 1; })());
          if (!flat || ts.rotate !== 'none' || ts.scale !== 'none' || ts.perspective !== 'none') out.bent.push(`${code} ${name(at, root)} ${m ?? ''} ${ts.rotate} ${ts.scale}`);
          if (at === root) break;
        }
        if (cs.display === 'none' || cs.visibility === 'hidden' || root.hidden) continue;
        const px = parseFloat(cs.fontSize);
        if (px < 11) out.small.push(`${code} ${name(el, root)} ${px}`);
        const ink = parse(cs.color);
        let bg = hex(backdrop);
        const stack = fills(el, root);
        for (const fill of [...stack].reverse()) bg = over(fill, bg);
        out.text.push({ code, what: `${code} ${name(el, root)}`.trim(), sample: el.textContent.trim().slice(0, 18), px, face: cs.fontFamily.split(',')[0].replace(/["']/g, '').trim(), stack: cs.fontFamily,
          colour: cs.color, ink, glass: stack.length > 0, ratio: Math.round(ratio(over(ink, bg), bg) * 100) / 100 });
      }
    }
  }
  // frames
  const frame = (el) => {
    if (!el) return null;
    const b = getComputedStyle(el, '::before'), own = getComputedStyle(el);
    const px = (v) => parseFloat(own.getPropertyValue(v)) || 0;
    return { rim: parse(b.borderTopColor), rimPx: parseFloat(b.borderTopWidth), fill: parse(b.backgroundColor), clip: b.clipPath, ownClip: own.clipPath, ownBorder: parse(own.borderTopColor).a, ownFill: parse(own.backgroundColor).a,
      bk: ((v) => (v.startsWith('#') ? hex(v) : parse(v)))(own.getPropertyValue('--f-bk').trim()), cut: px('--f-cut'), arm: px('--f-arm'), bracket: px('--f-bk-w'), brackets: (b.backgroundImage.match(/linear-gradient/g) ?? []).length, hot: drawn(el, '::after') ? parse(getComputedStyle(el, '::after').borderTopColor) : null };
  };
  const corner = (el) => { const b = getComputedStyle(el, '::before'), a = getComputedStyle(el, '::after'), own = getComputedStyle(el); return { top: parseFloat(b.borderTopWidth), left: parseFloat(b.borderLeftWidth), bottom: parseFloat(a.borderBottomWidth), right: parseFloat(a.borderRightWidth), arm: parseFloat(b.width), colour: parse(b.borderTopColor), rim: parse(own.borderTopColor), rimPx: parseFloat(own.borderTopWidth), fill: parse(own.backgroundColor) }; };
  const q = (s) => panel.querySelector(s);
  out.frames = { chip: frame(q('.g-label[data-focus]')), notes: frame(q('.g-label[data-wedge="notes"]')), seg: frame(q('.g-ctl [data-key="cat"]').parentElement), titlesKey: frame(q('.g-ctl [data-key="titles"]').parentElement), legendKey: frame(q('.g-ctl [data-key="legend"]').parentElement), reset: frame(q('.g-ctl .btn')) };
  out.panels = { card: corner(q('.g-hover')), legend: corner(q('.g-legend')) };
  const caption = getComputedStyle(q('.g-word .cap span'));
  out.caption = { fill: parse(caption.backgroundColor), rim: parse(caption.borderTopColor) };
  out.numbers = Object.fromEntries(['hud-t', 'chip-lift', 'card-max-width', 'card-blur'].map((n) => [n, getComputedStyle(q('.g-ctl')).getPropertyValue(`--${n}`).trim()]));
  out.cardMax = getComputedStyle(q('.g-hover')).maxWidth;
  out.numeral = { colour: parse(getComputedStyle(q('.g-label .num')).color), stack: getComputedStyle(q('.g-label .num')).fontFamily, style: getComputedStyle(q('.g-label .num')).fontStyle };
  out.word = { stack: getComputedStyle(q('.g-word .w')).fontFamily, shadow: getComputedStyle(q('.g-word .w')).textShadow };
  out.layers = Object.fromEntries(['.g-labels', '.g-ctl', '.g-ctl .seg', '.g-legend', '.g-hover', '.g-word', '.g-hint'].map((s) => [s, q(s) ? getComputedStyle(q(s)).color : null]));
  out.header = { ink: getComputedStyle(q('.rh h2')).color, panel: getComputedStyle(panel).backgroundColor };
  out.faces = { mono: document.fonts.check('11px "JetBrains Mono"'), display: document.fonts.check('800 40px "Unbounded"') };
  // anchors: where src/meta/panel.ts puts each chip for its anchor's screen point
  const canvas = panel.querySelector('.galaxy canvas').getBoundingClientRect();
  out.anchors = anchors.map(({ id, world }) => {
    const el = q(`.g-label[data-wedge="${id}"]`), at = window.metaPanel.screenOf(world);
    const r = el.getBoundingClientRect(), half = el.offsetWidth / 2, lift = parseFloat((getComputedStyle(el).translate.split(' ')[1]) ?? '0') || 0;
    const cx = Math.max(half + 6, Math.min(canvas.width - half - 6, at.canvasX)), top = Math.max(6, Math.min(canvas.height - 26, at.canvasY - 10));
    return { id, w: +r.width.toFixed(1), h: +r.height.toFixed(1), dx: +(r.left - canvas.left - (cx - half)).toFixed(2), dy: +(r.top - canvas.top - lift - top).toFixed(2), box: { x: r.left, y: r.top, w: r.width, h: r.height } };
  });
  // roles and aria
  const chips = [...panel.querySelectorAll('.g-label')];
  out.aria = {
    chips: chips.map((b) => ({ id: b.dataset.wedge, tag: b.tagName, type: b.type, disabled: b.disabled, tab: b.tabIndex, focus: b.dataset.focus ?? null, numHidden: b.querySelector('.num')?.getAttribute('aria-hidden') ?? null })),
    card: q('.g-hover').getAttribute('role'),
    legend: { label: q('.g-legend').getAttribute('aria-label'), entries: [...panel.querySelectorAll('.g-legend .li')].map((li) => `${li.dataset.legend}|${li.getAttribute('role')}|${li.tabIndex}|${li.getAttribute('aria-pressed')}`) },
    controls: { buttons: [...panel.querySelectorAll('.g-ctl button')].map((b) => `${b.textContent.trim()}|${b.type}|${b.getAttribute('aria-pressed')}|${b.tabIndex}`) },
    icons: [...panel.querySelectorAll('.g-legend canvas.icon')].every((c) => c.getAttribute('aria-hidden') === 'true'),
    positive: [...panel.querySelectorAll('[tabindex]')].filter((el) => el.tabIndex > 0).length,
  };
  // the 2D swatches of the legend (shown where there is no WebGL) and their drawn colour
  out.swatches = Object.fromEntries([...panel.querySelectorAll('.g-legend .li')].map((li) => {
    const shapes = [...li.querySelectorAll(':scope > svg.glyph > *')].map((shape) => { const cs = getComputedStyle(shape); return shape.hasAttribute('stroke') ? parse(cs.stroke) : parse(cs.fill); });
    return [li.dataset.legend, shapes];
  }));
  return out;
}

/** @param {{ visit: Function, verdict: (ok: boolean, what: string) => void, frame: Function }} context */
export default async function hud({ visit, verdict, d11, lightScene, frame }) {
  // Since ticket 39 (spec revision 3, D12) 39-hud.mjs asserts the direction frame's HUD look (versions, roles, rims,
  // brackets, the word, the numeral, the hot rim and focus ring, the swatches); ticket 40 removed this section's old-look
  // rows, which only ran while 39 was pending. What must not change (themes, type floor, radius, clip, blur, motion,
  // contrast, anchors, aria, tab order, keys) still runs here.
  // ---------- 1. look data ----------
  const numbers = hudNumbers();
  const out = Object.entries(HUD_LOOKS).flatMap(([prefix, own]) => Object.entries(own.params).filter(([, param]) => !inRange(param)).map(([key]) => `${prefix}.${key}`));
  verdict(out.length === 0 && Object.keys(numbers).length > 40, `every HUD number comes from a look file, inside its range (${Object.keys(numbers).length} custom properties)${out.length ? `; outside: ${out.join(', ')}` : ''}`);

  const pages = [['meta.approve-test', 'the test build'], ...(!LAYOUT_WIDTH || process.env.META_LAYOUT_FILE ? [['meta', 'the shipped page']] : [])];
  const roleNames = Object.keys(HUD_ROLES);
  const M07 = MATERIALS.M07;
  for (const [id, label] of pages) {
    /** @type {Record<string, any>} */
    const seen = {};
    for (const theme of ['dark', 'light']) {
      const opened = await visit(id, `theme=${theme}&legend=on`, async (/** @type {import('playwright').Page} */ page) => {
        seen[theme] = await page.evaluate(survey, { overlays: OVERLAYS, roles: roleNames, anchors: ANCHORS, backdrop: dark.cyberVoid });
        seen[theme].present = await page.evaluate((codes) => window.metaPanel.assets().filter((a) => codes.includes(a.code)).map((a) => `${a.code}:${a.drawnBy}:${a.present}`), [...Object.keys(OVERLAYS), 'L8.8']);
      });
      seen[theme].clean = opened.clean ? '' : opened.dirt;
    }
    const d = seen.dark, l = seen.light;
    verdict(!d.clean && !l.clean && [d, l].every((s) => s.present.length === 8 && s.present.every((/** @type {string} */ p) => p.endsWith(':dom:true'))),
      `${label}: all eight DOM overlays are drawn, whatever their approval (${d.present.join(' ')})${d.clean || l.clean ? `: ${d.clean || l.clean}` : ''}`);

    // ---------- 2. themes ----------
    const wrong = [];
    for (const [theme, s] of [['dark', d], ['light', l]]) for (const [code, roles] of Object.entries(s.roles)) {
      if (!roles) { wrong.push(`${theme} ${code} missing`); continue; }
      for (const [role, key] of Object.entries(HUD_ROLES)) if (!sameHex(roles[role], dark[key])) wrong.push(`${theme} ${code} --${role} ${roles[role]} (dark ${key} ${dark[key]})`);
    }
    d11(wrong.length === 0, `${label}: L2.4, L2.5 and L8.3 to L8.7 resolve the dark roles in both page themes (${roleNames.length} roles each)${wrong.length ? `: ${wrong.slice(0, 4).join('; ')}` : ''}`);
    const inks = (/** @type {any} */ s) => s.text.map((/** @type {any} */ t) => `${t.what}|${t.colour}|${t.ratio}`).join('\n');
    d11(inks(d) === inks(l) && d.text.length > 30, `${label}: every HUD text has the same colour and the same glass under it in the light page theme as in the dark (${d.text.length} texts)`);
    const inherited = Object.entries({ ...d.ink, ...d.layers }).filter(([k, c]) => !c || c !== ({ ...l.ink, ...l.layers })[k]).map(([k, c]) => `${k} ${c} / ${({ ...l.ink, ...l.layers })[k]}`);
    d11(inherited.length === 0, `${label}: every overlay root and HUD layer hands down the same ink in the light page theme as in the dark (.g-labels ${d.layers['.g-labels']}, .g-ctl ${d.layers['.g-ctl']}), so nothing inherits the page's${inherited.length ? `: ${inherited.join('; ')}` : ''}`);
    verdict(d.header.ink !== l.header.ink && d.header.panel !== l.header.panel, `${label}: the panel header (L8.8) follows the page theme (ink ${d.header.ink} dark, ${l.header.ink} light)`);

    // ---------- 3. swatch roles ----------

    // ---------- 4. type ----------
    verdict(d.small.length === 0 && l.small.length === 0 && Math.min(...d.text.map((/** @type {any} */ t) => t.px)) >= valueOf(M07.params.textFloorPx),
      `${label}: no HUD text is below ${valueOf(M07.params.textFloorPx)} px (smallest ${Math.min(...d.text.map((/** @type {any} */ t) => t.px))} px)${d.small.length ? `: ${d.small.join(', ')}` : ''}`);
    if (LAYOUT_WIDTH) verdict(d.faces.mono && d.faces.display, `${label}: the layout carries both faces (JetBrains Mono ${d.faces.mono}, Unbounded ${d.faces.display})`);

    // ---------- 5. frames ----------
    verdict(d.radius.length === 0 && l.radius.length === 0, `${label}: no rounded corner on any overlay element or pseudo-element${d.radius.length ? `: ${d.radius.slice(0, 5).join(', ')}` : ''}`);
    const f = d.frames, clipRange = M07.params.cornerClipPx;
    // L8.5 v4 (the owner, 2026-12-07): the Catalogued label is gone; the Dim/Hide toggle and Titles are keys like Legend
    // L8.5 v5 (the owner, 2026-12-07): the controls' keys are square, as on the Jarvis page before the panel
    const framed = [f.chip, f.notes];
    const ctlKeys = [f.seg, f.titlesKey, f.legendKey, f.reset];
    verdict(ctlKeys.every((x) => x.ownBorder > 0.99 && x.ownFill > 0.99 && x.ownClip === 'none'), `${label}: the control keys have a solid 1 px line and the panel's fill of their own, square (L8.5 v5)`);
    verdict(framed.every((x) => x.cut > 0 && inRange(clipRange, x.cut) && /^polygon/.test(x.clip)) && d.clipped.length === 0 && l.clipped.length === 0,
      `${label}: chips have a clipped corner of ${f.chip.cut} px (range ${clipRange.min} to ${clipRange.max}), drawn by ::before; no overlay element is clipped itself, so hit areas and focus rings are whole${d.clipped.length ? `: clipped ${d.clipped.join(', ')}` : ''}`);
    verdict(f.chip.ownBorder === 0 && f.chip.ownFill === 0 && f.chip.ownClip === 'none', `${label}: a framed element keeps a transparent border and no fill of its own, so its box is what it was`);
    verdict(d.blur.length === 1 && /^L8\.3 /.test(d.blur[0]) && d.blur[0].includes(`blur(${valueOf(M07.params.blurPx)}px)`), `${label}: backdrop blur on the hover card only (${d.blur.join('; ') || 'none'})`);
    verdict(d.bent.length === 0 && l.bent.length === 0, `${label}: no skew, rotation, scale or perspective on a text-bearing element or its ancestors in the overlay (translations only)${d.bent.length ? `: ${d.bent.slice(0, 3).join('; ')}` : ''}`);
    verdict(d.reduced && l.reduced && d.moving.length === 0 && l.moving.length === 0, `${label}: under reduced motion no overlay element or frame pseudo-element keeps a transition${d.moving.length ? `: ${d.moving.slice(0, 5).join('; ')}` : ''}`);

    // ---------- 6. contrast ----------
    const worst = (/** @type {any} */ s) => [...s.text].sort((a, b) => a.ratio - b.ratio)[0];
    // the survey measures against the dark void; once L9.7 is approved the light theme's HUD sits on paper, which check-meta-22 measures
    const low = [...d.text, ...(lightScene ? [] : l.text)].filter((t) => t.ratio < AA).map((t) => `${t.what} "${t.sample}" ${t.ratio}`);
    const byRole = new Map();
    for (const t of d.text) { const k = `${t.what}|${t.colour}`; if (!byRole.has(k) || byRole.get(k).ratio > t.ratio) byRole.set(k, t); }
    verdict(low.length === 0, `${label}: every HUD text holds WCAG AA (${AA}:1) against its glass over the void, ${lightScene ? 'in the dark theme (the light theme: check-meta-22)' : 'in both themes'}: lowest ${worst(d).ratio}:1 dark (${worst(d).what})${lightScene ? '' : `, ${worst(l).ratio}:1 light`}${low.length ? `; below: ${[...new Set(low)].slice(0, 6).join('; ')}` : ''}`);
    if (id === 'meta.approve-test') console.log(`        contrast by role: ${[...byRole.values()].map((t) => `${t.what} ${t.ratio}`).join(', ')}`);

    // ---------- 7. unchanged: anchors, aria, tab order, focus ring, keys ----------
    const moved = [...d.anchors, ...l.anchors].filter((a) => Math.abs(a.dx) > 0.15 || Math.abs(a.dy) > 0.15).map((a) => `${a.id} ${a.dx},${a.dy}`);
    verdict(d.anchors.length === 9 && moved.length === 0, `${label}: every chip sits at its anchor (tier labels r ${RADII.tierLabel}, notes r ${RADII.notesLabel}), centred on it and 10 px above, clamped to the panel (widths ${d.anchors.map((a) => `${a.id} ${a.w}`).join(', ')})${moved.length ? `: off by ${moved.join('; ')}` : ''}`);
    const hit = (/** @type {any} */ a, /** @type {any} */ b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
    const pairs = d.anchors.flatMap((a, i) => d.anchors.slice(i + 1).filter((b) => hit(a.box, b.box)).map((b) => `${a.id}/${b.id}`));
    verdict(pairs.length === 0 && d.anchors.every((a) => a.h === d.anchors[0].h), `${label}: no chip overlaps another, and all are ${d.anchors[0].h} px tall${pairs.length ? `: ${pairs.join(', ')}` : ''}`);
    const a = d.aria;
    verdict(a.chips.length === 9 && a.chips.every((c) => c.tag === 'BUTTON' && c.type === 'button' && (c.id === 'notes' ? c.disabled && c.focus === null : !c.disabled && c.tab === 0 && c.focus === c.id && c.numHidden === 'true'))
      && a.card === 'tooltip' && a.legend.label === 'Legend' && a.legend.entries.length === 11 && a.legend.entries.every((e) => /\|button\|0\|false$/.test(e)) && a.icons
      && a.controls.buttons.join() === 'Dim|button|false|0,Titles|button|true|0,Legend|button|true|0,Reset|button|null|0' && a.positive === 0
      && JSON.stringify(a) === JSON.stringify(l.aria),
      `${label}: roles and aria are as they were: 8 tier buttons and the disabled notes chip, numerals hidden from assistive tech, the card a tooltip, the legend labelled with 11 pressed-state buttons, the controls four pressed-state keys (Dim/Hide, Titles, Legend) and Reset, no positive tabindex`);

    /** @type {any} */
    let keys = {};
    const opened = await visit(id, 'theme=light&legend=on', async (/** @type {import('playwright').Page} */ page) => {
      const describe = () => page.evaluate(() => {
        const el = document.activeElement;
        if (!el || !el.closest('[data-region=centre] .stagebody')) return null;
        const cs = getComputedStyle(el);
        return { name: el.dataset.legend ? `li:${el.dataset.legend}` : el.dataset.focus ?? el.textContent.trim(), ring: `${cs.outlineStyle} ${cs.outlineWidth} ${cs.outlineColor} ${cs.outlineOffset}`, clip: cs.clipPath, visible: el.matches(':focus-visible') };
      });
      await page.locator('.g-label[data-focus="T0"]').focus();
      await page.keyboard.press('Shift+Tab');
      await page.keyboard.press('Tab');
      const order = [];
      for (let i = 0; i < 40; i += 1) {
        const at = await describe();
        if (!at) break;
        order.push(at);
        await page.keyboard.press('Tab');
      }
      // keys: Enter on a chip focuses its tier; Escape clears it; Space on the Legend key closes the legend
      await page.locator('.g-label[data-focus="T2"]').focus();
      await page.keyboard.press('Enter');
      await page.waitForFunction(() => window.metaPanel.state().focus === 'T2', null, { timeout: 10_000 });
      await frame(page);
      const on = await page.evaluate(() => { const el = document.querySelector('.g-label[data-focus="T2"]'); return { on: el.classList.contains('on'), underline: parseFloat(getComputedStyle(el).getPropertyValue('--f-ul-w')), word: document.querySelector('.g-word .w').textContent }; });
      await page.keyboard.press('Escape');
      await page.waitForFunction(() => window.metaPanel.state().focus === '', null, { timeout: 10_000 });
      await page.locator('.g-ctl [data-key="legend"]').focus();
      await page.keyboard.press('Space');
      await frame(page);
      const legendShown = await page.evaluate(() => window.metaPanel.boxes().legend.shown);
      const kept = await page.evaluate(() => document.activeElement?.textContent.trim());
      keys = { order, on, legendShown, kept };
    });
    const names = keys.order.map((/** @type {any} */ o) => o.name);
    verdict(opened.clean && names.join(' ') === TAB_ORDER.join(' '), `${label}: Tab walks the panel in the order it always did: ${names.join(' > ')}${opened.clean ? '' : `: ${opened.dirt}`}`);
    verdict(keys.on.on && keys.on.underline === 2 && keys.on.word === 'Tier' && keys.legendShown === false && keys.kept === 'Legend',
      `${label}: Enter on a chip focuses its tier (the chip takes its ${keys.on.underline} px underline, the word reads "${keys.on.word}"), Escape clears it, Space on the Legend key closes the legend and the key keeps the focus`);
  }

  // ---------- 3, drawn: the hover card's swatch for a tool ----------
  /** @type {any} */
  let card = null;
  const opened = await visit('meta.approve-test', 'theme=light', async (/** @type {import('playwright').Page} */ page) => {
    const star = await page.evaluate(() => {
      const h = window.metaPanel;
      return h.free().elements.filter((e) => e.kind === 'tool' && e.base > 0.1).map((e) => ({ id: e.id, at: h.screenOf(e.id) }))
        .find((e) => h.pickAt(e.at.canvasX, e.at.canvasY) === e.id && document.elementFromPoint(e.at.x, e.at.y)?.tagName === 'CANVAS');
    });
    await page.mouse.move(star.at.x, star.at.y);
    await page.waitForSelector('.g-hover.show');
    card = await page.evaluate(() => {
      const nums = (text) => (text.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number);
      const shape = document.querySelector('.g-hover .s svg.glyph > *');
      return { fill: nums(getComputedStyle(shape).fill), text: document.querySelector('.g-hover .s span').textContent };
    });
    card.shown = await page.evaluate(survey, { overlays: { 'L8.3': OVERLAYS['L8.3'] }, roles: [], anchors: [], backdrop: dark.cyberVoid });
  });
  const rows = card?.shown?.text ?? [];
  verdict(rows.length >= 3 && rows.every((/** @type {any} */ t) => t.ratio >= AA && t.face === 'JetBrains Mono' && t.px >= 11),
    `the shown hover card's text holds ${AA}:1 on its glass, in mono, at 11 px or more: ${rows.map((/** @type {any} */ t) => `${t.what} ${t.px} px ${t.ratio}`).join(', ')}`);
  // the frame rules on the SHOWN card: at rest it has no children, so its title and rows are only surveyed here (D11)
  const shown = card?.shown ?? { radius: ['not surveyed'], bent: ['not surveyed'], clipped: ['not surveyed'], blur: [], small: ['not surveyed'] };
  const blurOk = shown.blur.length === 1 && /^L8\.3 +blur\(/.test(shown.blur[0]) && shown.blur[0].includes(`blur(${valueOf(M07.params.blurPx)}px)`);
  const broken = [...shown.radius.map((/** @type {string} */ x) => `radius ${x}`), ...shown.bent.map((/** @type {string} */ x) => `bent ${x}`), ...shown.clipped.map((/** @type {string} */ x) => `clipped ${x}`), ...shown.small.map((/** @type {string} */ x) => `small ${x}`)];
  verdict(rows.length >= 3 && broken.length === 0 && blurOk,
    `the shown hover card's title and rows: no rounded corner, no clip, no skew, rotation, scale or perspective (translations only), and the blur on the card's root alone (${shown.blur.join('; ') || 'none'})${broken.length ? `: ${broken.slice(0, 4).join('; ')}` : ''}`);
}
