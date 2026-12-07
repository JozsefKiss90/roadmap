/**
 * Ticket 39 (spec revision 3, D0, D6, D12, D17 R4): the HUD in the direction frame's language, read
 * from the built pages with no direction fragment. Measured facts only: DOM queries, computed styles,
 * screen boxes and the hook, never pixels. It takes over the look rows of 50-hud.mjs (which still
 * holds what must not change: themes, contrast, anchors, aria, tab order, keys).
 *
 *   1. registry   L2.4 and L8.3 to L8.7 approved at v3, L8.8 and L2.5 at v2 (the owner, 2026-12-07): each
 *                 approved there, or in review one version up with the approval kept (a recolour)
 *   2. chips      each tier chip leads with its digit in tier.amber mono bold, then the code-free short
 *                 name; the code is visually hidden but stays in the accessible name; no Roman numeral
 *   3. frames     chips, keys, card and legend: hud.glass inside its range, a 1 px hud.edge rim at 45 %,
 *                 a clipped corner, no bracket arm; the 2 px inset left edge on tier chips; the notes
 *                 chip keeps its papyrus and its bracket; the caption is an ice readout
 *   4. type       the galaxy word in pale mono, tracked 0.12 em, no text shadow; the hint in hud.mute
 *   5. hot        the hot rim and the focus ring are hud.neon (2 px solid, outside the box) at every stop
 *   6. header     L8.8 (R4): hud.glass and the hud.edge line in the dark page theme, its text hud.text and
 *                 hud.mute at 4.5:1 or more; in the light page theme the page's roles; the same strings
 *                 and the same box in both
 *   7. swatches   the legend's swatches and the hover card's (a tool, a crystal) are the new scene's colours
 *   8. themes     every HUD text and frame is identical in both page themes
 */
import { cssRgb, D6_ROLES, PALETTE } from '../../src/look/index.ts';
import { HEADER_ROLES, SWATCH_ROLES, hudNumbers } from '../../src/meta/theme.ts';
import { REGISTRY } from '../../src/registry.ts';
import { approvedOrRestyled } from '../expected.mjs';
import { LAYOUT_WIDTH } from '../page.mjs';

export const title = 'HUD (ticket 39, D12): the direction frame\'s digits, ice glass, mono word and header, and the new swatches';

const dark = PALETTE.dark, light = PALETTE.light;
const AA = 4.5;
const RIM = 0.45;
const ROMAN = /^(N|I|II|III|IV|V|VI|VII)$/;
const STOPS = 23;

/** In the page: everything the section reads in one load. */
function survey() {
  const panel = document.querySelector('[data-region=centre]');
  const q = (s) => panel.querySelector(s);
  const parse = (text) => {
    const nums = (text.match(/-?[\d.]+(?:e-?\d+)?%?/g) ?? []).map((n) => (n.endsWith('%') ? parseFloat(n) / 100 : parseFloat(n)));
    if (text.startsWith('color(')) return { r: nums[0], g: nums[1], b: nums[2], a: nums[3] ?? 1 };
    return { r: nums[0] / 255, g: nums[1] / 255, b: nums[2] / 255, a: nums[3] ?? 1 };
  };
  const before = (el) => {
    const b = getComputedStyle(el, '::before'), own = getComputedStyle(el);
    return { rim: parse(b.borderTopColor), rimPx: parseFloat(b.borderTopWidth), fill: parse(b.backgroundColor), clip: b.clipPath, shadow: b.boxShadow,
      arm: parseFloat(own.getPropertyValue('--f-arm')) || 0, cut: parseFloat(own.getPropertyValue('--f-cut')) || 0, ownFill: parse(own.backgroundColor).a, ownClip: own.clipPath };
  };
  const chips = [...panel.querySelectorAll('.g-label[data-focus]')].map((b) => {
    const num = b.querySelector('.num'), code = b.querySelector('b.code'), cs = num ? getComputedStyle(num) : null;
    const box = code?.getBoundingClientRect();
    return { id: b.dataset.focus, first: b.firstElementChild === num, num: num?.textContent ?? '', numHidden: num?.getAttribute('aria-hidden'),
      colour: cs ? parse(cs.color) : null, weight: cs ? Number(cs.fontWeight) : 0, face: cs?.fontFamily ?? '',
      code: code?.textContent ?? null, codeBox: box ? Math.max(box.width, box.height) : null, text: b.textContent, seen: b.querySelector('.nm')?.textContent ?? '' };
  });
  const word = q('.g-word .w'), wcs = getComputedStyle(word);
  const header = q('.rh'), hcs = getComputedStyle(header);
  return {
    chips,
    frames: { chip: before(q('.g-label[data-focus]')), notes: before(q('.g-label[data-wedge="notes"]')), seg: before(q('.g-ctl [data-key="cat"]').parentElement),
      titlesKey: before(q('.g-ctl [data-key="titles"]').parentElement), legendKey: before(q('.g-ctl [data-key="legend"]').parentElement), reset: before(q('.g-ctl .btn')), card: before(q('.g-hover')), legend: before(q('.g-legend')) },
    hot: { chip: parse(getComputedStyle(q('.g-label[data-focus]'), '::after').borderTopColor), reset: parse(getComputedStyle(q('.g-ctl .btn'), '::after').borderTopColor) },
    caption: { fill: parse(getComputedStyle(q('.g-word .cap span')).backgroundColor), rim: parse(getComputedStyle(q('.g-word .cap span')).borderTopColor) },
    word: { face: wcs.fontFamily, shadow: wcs.textShadow, spacing: parseFloat(wcs.letterSpacing), size: parseFloat(wcs.fontSize), weight: Number(wcs.fontWeight), colour: parse(wcs.color), text: word.textContent },
    hint: parse(getComputedStyle(q('.g-hint')).color),
    header: { fill: parse(hcs.backgroundColor), shadow: hcs.boxShadow, ink: parse(getComputedStyle(q('.rh h2')).color), mute: parse(getComputedStyle(q('.rh .meta')).color),
      panel: parse(getComputedStyle(panel).backgroundColor), h2: q('.rh h2').textContent, meta: q('.rh .meta').textContent, box: (({ width, height }) => ({ width, height }))(header.getBoundingClientRect()) },
    legendText: [...panel.querySelectorAll('.g-legend .li span:last-child')].map((s) => s.textContent),
    swatches: Object.fromEntries([...panel.querySelectorAll('.g-legend .li')].map((li) => [li.dataset.legend,
      [...li.querySelectorAll(':scope > svg.glyph > *')].map((shape) => { const cs = getComputedStyle(shape); return shape.hasAttribute('stroke') ? parse(cs.stroke) : parse(cs.fill); })])),
  };
}

/** @param {{ visit: Function, verdict: (ok: boolean, what: string) => void, frame: Function }} context */
export default async function hud39({ visit, verdict, d11, lightScene, frame }) {
  const hexOf = (/** @type {string} */ h) => ({ r: parseInt(h.slice(1, 3), 16) / 255, g: parseInt(h.slice(3, 5), 16) / 255, b: parseInt(h.slice(5, 7), 16) / 255 });
  const near = (/** @type {any} */ c, /** @type {string} */ hex) => { const h = hexOf(hex); return !!c && Math.abs(c.r - h.r) < 0.006 && Math.abs(c.g - h.g) < 0.006 && Math.abs(c.b - h.b) < 0.006; };
  const role = (/** @type {string} */ dotted) => dark[/** @type {keyof typeof dark} */ (D6_ROLES[dotted])];
  const lin = (/** @type {number} */ c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  const lum = (/** @type {any} */ c) => 0.2126 * lin(c.r) + 0.7152 * lin(c.g) + 0.0722 * lin(c.b);
  const ratio = (/** @type {any} */ a, /** @type {any} */ b) => { const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x); return Math.round(((hi + 0.05) / (lo + 0.05)) * 100) / 100; };

  // ---------- 1. registry ----------
  const rec = (/** @type {string} */ code) => REGISTRY.find((r) => r.code === code);
  /** The overlays' versions the owner approved on 2026-12-07 (src/registry.test.ts, APPROVED_2026_12_07). */
  const APPROVED = { 'L2.4': 'v3', 'L8.3': 'v3', 'L8.4': 'v3', 'L8.5': 'v3', 'L8.6': 'v3', 'L8.7': 'v3', 'L8.8': 'v2', 'L2.5': 'v2' };
  const overlays = Object.keys(APPROVED).map(rec);
  verdict(overlays.every((r) => r && r.drawnBy === 'dom' && approvedOrRestyled(r, APPROVED[/** @type {keyof typeof APPROVED} */ (r.code)])),
    `the overlays are approved at their 2026-12-07 version, or in review one version up with that approval kept (${overlays.map((r) => `${r?.code} ${r?.version} ${r?.status}, approved ${r?.approvedVersion}`).join('; ')}); nothing is approved by an agent`);
  const n = hudNumbers();
  verdict(['chip', 'ctl', 'card', 'legend'].every((p) => n[`${p}-rim-alpha`] === `${RIM * 100}%` && n[`${p}-bracket-arm`] === '0px' && n[`${p}-corner-clip`] === '6px') && n['chip-glass-alpha'] === '88%' && n['ctl-glass-alpha'] === '88%' && n['chip-edge-inset'] === '2px',
    `the frame's numbers come from the look files (D12): rims ${n['chip-rim-alpha']}, glass ${n['chip-glass-alpha']}, bracket arm ${n['chip-bracket-arm']}, corner ${n['chip-corner-clip']}, inset edge ${n['chip-edge-inset']}`);

  const pages = [['meta.approve-test', 'the test build'], ...(!LAYOUT_WIDTH || process.env.META_LAYOUT_FILE ? [['meta', 'the shipped page']] : [])];
  for (const [id, label] of pages) {
    /** @type {Record<string, any>} */
    const seen = {};
    for (const theme of ['dark', 'light']) {
      const opened = await visit(id, `theme=${theme}&legend=on`, async (/** @type {import('playwright').Page} */ page) => { seen[theme] = await page.evaluate(survey); });
      verdict(opened.clean, `${label}, ${theme}: the page loads clean${opened.clean ? '' : `: ${opened.dirt}`}`);
    }
    const d = seen.dark, l = seen.light;

    // ---------- 2. chips ----------
    const c = d.chips;
    verdict(c.length === 8 && c.every((/** @type {any} */ x, /** @type {number} */ i) => x.id === `T${i}` && x.first && x.num === String(i) && x.numHidden === 'true' && !ROMAN.test(x.num)),
      `${label}: each tier chip leads with its digit, hidden from assistive tech: ${c.map((/** @type {any} */ x) => `${x.id} "${x.num}"`).join(', ')}; no Roman numeral`);
    verdict(c.every((/** @type {any} */ x) => near(x.colour, role('tier.amber')) && x.weight >= 700 && /^"?JetBrains Mono/.test(x.face)),
      `${label}: the digit is tier.amber (${role('tier.amber')}), mono, bold (weight ${c[0]?.weight})`);
    verdict(c.every((/** @type {any} */ x) => x.code === x.id && x.codeBox !== null && x.codeBox <= 1 && x.text.startsWith(`${x.num}${x.id}`) && x.seen.length > 0 && !/^T\d/.test(x.seen)),
      `${label}: the chip shows the code-free short name ("${c[7]?.seen}"); its code stays in the accessible name ("${c[7]?.text}"), visually hidden`);

    // ---------- 3. frames ----------
    const f = d.frames;
    // L8.5 v4 (the owner, 2026-12-07): no Catalogued label; the Dim/Hide toggle and Titles are keys like Legend
    // L8.5 v5 (the owner, 2026-12-07): the controls' keys are square, as on the Jarvis page before the panel: a 1 px line and
    // the panel's fill of their own, no glass frame (checked below), so the frame rows hold the chips, card and legend
    const ice = { chip: f.chip, card: f.card, legend: f.legend };
    const keys = [f.seg, f.titlesKey, f.legendKey, f.reset];
    verdict(keys.every((x) => x.ownFill > 0.99 && x.ownClip === 'none'),
      `${label}: the four control keys are square with the panel's own fill, as on the Jarvis page before the panel (L8.5 v5)`);
    const badRim = Object.entries(ice).filter(([, x]) => !(near(x.rim, role('hud.edge')) && Math.abs(x.rim.a - RIM) < 0.011 && x.rimPx === 1)).map(([k, x]) => `${k} ${JSON.stringify(x.rim)}`);
    verdict(badRim.length === 0 && near(d.caption.rim, role('hud.edge')) && Math.abs(d.caption.rim.a - RIM) < 0.011,
      `${label}: chips, keys, card, legend and caption have a 1 px hud.edge rim at ${RIM * 100} %${badRim.length ? `: ${badRim.join('; ')}` : ''}`);
    const badGlass = Object.entries(ice).filter(([, x]) => !(near(x.fill, role('hud.glass')) && x.fill.a >= 0.78 - 1e-3 && x.fill.a <= 0.92 + 1e-3 && x.ownFill === 0 && x.ownClip === 'none')).map(([k, x]) => `${k} ${JSON.stringify(x.fill)}`);
    verdict(badGlass.length === 0 && near(d.caption.fill, role('hud.glass')),
      `${label}: every frame's glass is hud.glass inside 0.78 to 0.92 (chip ${f.chip.fill.a.toFixed(2)}, card ${f.card.fill.a.toFixed(2)}, legend ${f.legend.fill.a.toFixed(2)}), drawn by ::before, no element clipped itself${badGlass.length ? `: ${badGlass.join('; ')}` : ''}`);
    const cut = [f.chip, f.card, f.legend];
    verdict(cut.every((x) => x.cut === 6 && /^polygon/.test(x.clip)) && cut.every((x) => x.arm === 0),
      `${label}: chips, card and legend are chamfered (a ${f.chip.cut} px clipped corner) with no bracket arm`);
    verdict(/inset/.test(f.chip.shadow) && / 2px 0px 0px/.test(` ${f.chip.shadow.replace(/^.*?\)\s*/, '')}`) && near(parse(f.chip.shadow), role('hud.edge')),
      `${label}: a tier chip has the 2 px inset left edge in hud.edge (${f.chip.shadow})`);
    verdict(near(f.notes.fill, dark.hudPapyrusGlass) && near(f.notes.rim, dark.hudPapyrus) && f.notes.arm > 0 && f.notes.cut === 6,
      `${label}: the notes chip keeps its papyrus glass and rim, its bracket (arm ${f.notes.arm} px) and the clipped corner, as in the frame`);

    // ---------- 4. type ----------
    const w = d.word;
    verdict(/^"?JetBrains Mono/.test(w.face) && w.shadow === 'none' && Math.abs(w.spacing / w.size - 0.12) < 0.006 && w.weight >= 700 && near(w.colour, role('hud.text')) && w.text === 'Galaxy',
      `${label}: the galaxy word is pale hud.text (${role('hud.text')}) in bold mono, tracked ${(w.spacing / w.size).toFixed(3)} em, with no text shadow`);
    verdict(near(d.hint, role('hud.mute')), `${label}: the hint is hud.mute (${role('hud.mute')})`);

    // ---------- 5. hot ----------
    verdict(near(d.hot.chip, role('hud.neon')) && Math.abs(d.hot.chip.a - 0.85) < 0.011 && near(d.hot.reset, role('hud.neon')),
      `${label}: the hot rim of a chip and a key is hud.neon at 85 % [designed: 39]`);

    // ---------- 6. header ----------
    const h = d.header, hl = l.header;
    verdict(HEADER_ROLES.dark['rh-glass'] === D6_ROLES['hud.glass'] && near(h.fill, role('hud.glass')) && h.fill.a === 1 && near(h.ink, role('hud.text')) && near(h.mute, role('hud.mute')) && /inset/.test(h.shadow) && near(parse(h.shadow), role('hud.edge')),
      `${label}: the header (R4) is hud.glass with a hud.edge line under it, its title hud.text and counts hud.mute, in the dark page theme (fill ${JSON.stringify(h.fill)}, ink ${JSON.stringify(h.ink)}, line ${h.shadow})`);
    verdict(ratio(h.ink, h.fill) >= AA && ratio(h.mute, h.fill) >= AA, `${label}: the header's title and counts hold ${AA}:1 on its glass (${ratio(h.ink, h.fill)}, ${ratio(h.mute, h.fill)})`);
    verdict(near(hl.fill, light.metaPanel) && near(hl.ink, light.metaInk) && near(hl.mute, light.metaMute) && near(hl.panel, light.metaPanel),
      `${label}: in the light page theme the header keeps the page's roles (panel ${light.metaPanel}, ink ${light.metaInk}) [designed: 39]`);
    verdict(h.h2 === 'Network' && hl.h2 === 'Network' && /^\d+ implemented of 850 tools$/.test(h.meta) && h.meta === hl.meta && h.box.width === hl.box.width && h.box.height === hl.box.height,
      `${label}: the header's structure and counts are unchanged: "${h.h2}", "${h.meta}", ${h.box.width} x ${h.box.height} px in both themes`);

    // ---------- 7. swatches (legend) ----------
    const SHAPES = { tool: ['k-tool'], need: ['k-need'], cluster: ['k-cluster'], tier: ['k-tier'], note: ['k-note'], implemented: ['k-tool', 'k-tool'], catalogued: ['k-tool'], retired: ['k-retired'], attention: ['k-attention'], active: ['k-active'], idle: ['k-idle'] };
    // once L9.7 is approved the light page theme's swatches are the light scene's colours (PALETTE.light)
    const off = Object.entries(SHAPES).filter(([key, roles]) => [[d, dark], [l, lightScene ? light : dark]].some(([s, pal]) => { const shapes = s.swatches[key] ?? []; return shapes.length !== roles.length || roles.some((r, i) => !near(shapes[i], pal[/** @type {keyof typeof dark} */ (SWATCH_ROLES[/** @type {keyof typeof SWATCH_ROLES} */ (r)])])); })).map(([k]) => k);
    verdict(off.length === 0, `${label}: the legend's 11 swatches are the new scene's colours (voxel ${role('voxel.lit')}, wire ${role('need.vivid')}, crystal ${role('crystal.edge')}, amber ${role('tier.amber')}), in both themes${lightScene ? ' (the light scene\'s in the light theme, L9.7)' : ''}${off.length ? `: not ${off.join(', ')}` : ''}`);
    verdict(d.legendText[0] === 'Tool, a voxel', `${label}: the legend names the new forms ("${d.legendText.join('", "')}")`);

    // ---------- 8. themes ----------
    const strip = (/** @type {any} */ s) => JSON.stringify({ ...s, header: null });
    d11(strip(d) === strip(l), `${label}: every HUD chip, frame, word and swatch is identical in the light page theme`);

    // ---------- 5. focus ring, by real Tab presses ----------
    /** @type {any[]} */
    let rings = [];
    const tabbed = await visit(id, 'theme=dark&legend=on', async (/** @type {import('playwright').Page} */ page) => {
      await page.locator('.g-label[data-focus="T0"]').focus();
      await page.keyboard.press('Shift+Tab');
      for (let i = 0; i < STOPS; i += 1) {
        await page.keyboard.press('Tab');
        rings.push(await page.evaluate(() => { const el = document.activeElement; if (!el?.closest('[data-region=centre] .stagebody')) return null; const cs = getComputedStyle(el); return { visible: el.matches(':focus-visible'), ring: `${cs.outlineStyle} ${cs.outlineWidth} ${cs.outlineColor}`, offset: parseFloat(cs.outlineOffset) }; }));
      }
    });
    const want = `solid 2px ${cssRgb(role('hud.neon'))}`;
    const bad = rings.filter((r) => !r || !r.visible || r.ring !== want || r.offset < 1);
    verdict(tabbed.clean && rings.length === STOPS && bad.length === 0, `${label}: every one of the ${STOPS} Tab stops shows a 2 px solid hud.neon ring outside its box [designed: 39]${bad.length ? `: ${bad.slice(0, 3).map((r) => JSON.stringify(r)).join('; ')}` : ''}`);
  }

  // ---------- 7. swatches (hover card): a tool and a crystal ----------
  /** @type {any} */
  const cards = {};
  const opened = await visit('meta.approve-test', 'theme=light', async (/** @type {import('playwright').Page} */ page) => {
    const read = () => page.evaluate(() => { const shape = document.querySelector('.g-hover .s svg.glyph > *'); const cs = getComputedStyle(shape); return { fill: cs.fill, tag: shape.tagName, text: document.querySelector('.g-hover .s span').textContent }; });
    const star = await page.evaluate(() => {
      const hk = window.metaPanel;
      return hk.free().elements.filter((e) => e.kind === 'tool' && e.base > 0.1).map((e) => ({ id: e.id, at: hk.screenOf(e.id) }))
        .find((e) => hk.pickAt(e.at.canvasX, e.at.canvasY) === e.id && document.elementFromPoint(e.at.x, e.at.y)?.tagName === 'CANVAS');
    });
    await page.mouse.move(star.at.x, star.at.y);
    await page.waitForSelector('.g-hover.show');
    cards.tool = await read();
    const gem = await page.evaluate(() => window.metaPanel.screenOf('7C'));
    await page.mouse.move(gem.x, gem.y);
    await page.waitForFunction(() => window.metaPanel.state().hover === '7C', null, { timeout: 10_000 });
    await frame(page);
    cards.cluster = await read();
  });
  // the card opens in the light page theme: once L9.7 is approved its swatches are the light scene's roles
  const cardRole = (/** @type {string} */ dotted) => (lightScene ? light : dark)[/** @type {keyof typeof dark} */ (D6_ROLES[dotted])];
  verdict(opened.clean && cards.tool?.fill === cssRgb(cardRole('voxel.lit')) && cards.tool?.tag === 'rect' && /^Tool/.test(cards.tool.text),
    `the hover card of a tool draws a voxel swatch in voxel.lit (${cards.tool?.fill}, ${cards.tool?.tag}), in the light page theme too${opened.clean ? '' : `: ${opened.dirt}`}`);
  verdict(cards.cluster?.fill === cssRgb(cardRole('crystal.edge')) && /^Cluster/.test(cards.cluster?.text ?? ''),
    `the hover card of a cluster draws its swatch in the crystal's edge, crystal.edge (${cards.cluster?.fill}), no longer the old rose`);
}

/** The first colour in a CSS value. */
function parse(/** @type {string} */ text) {
  const srgb = /color\(srgb ([^)]+)\)/.exec(text);
  if (srgb) { const [r, g, b, a] = srgb[1].split(/[ /]+/).filter(Boolean).map(Number); return { r, g, b, a: a ?? 1 }; }
  const m = /rgba?\(([^)]+)\)/.exec(text);
  if (!m) return null;
  const [r, g, b, a] = m[1].split(/[ ,/]+/).filter(Boolean).map(Number);
  return { r: r / 255, g: g / 255, b: b / 255, a: a ?? 1 };
}
