/**
 * Ticket 15's checks: the HUD restyle of the meta prototype's DOM overlays. Offline, in Playwright,
 * measured facts only (DOM queries, computed styles, screen boxes, console), never pixels:
 *
 *   1. every overlay is present in both themes: tier chips (L2.4), notes chip (L2.5), hover card (L8.3),
 *      controls (L8.5), galaxy word (L8.6), hint (L8.7), header and counts (L8.8);
 *   2. each tier chip carries its digit (T0 is 0, T7 is 7; a Roman numeral before ticket 39) before its code;
 *   3. a tier chip fades up and lifts with tier hover, from its own label and from the plate on the canvas,
 *      and the other chips fade back;
 *   4. the hover card, labels, controls, legend, word and hint stay inside the panel, in both themes,
 *      including a hover card at the right edge;
 *   5. every button keeps its label and takes keyboard focus visibly; text is at least 11 px
 *      (the prototype's smallest was 10 px);
 *   6. the controls keep working (Dim and Hide, Legend, Reset);
 *   7. the hint stays until the first interaction, then fades; the galaxy word crossfades on a focus
 *      change; under reduced motion both are instant.
 *
 * Usage, from the prototype folder: node scripts/check-meta-15.mjs [--no-build]
 */
import { execFileSync } from 'node:child_process';
import { launchBrowser, openAsset, prototypeDir } from './page.mjs';

if (!process.argv.includes('--no-build')) {
  execFileSync(process.execPath, ['scripts/build-meta.mjs'], { cwd: prototypeDir, stdio: 'inherit' });
}
const W = 1440, H = 900;
const MIN_TEXT = 11;
// ticket 39 (spec revision 3, D12): the tier chip leads with the dial's digit, no longer a Roman numeral
const NUMERALS = ['0', '1', '2', '3', '4', '5', '6', '7'];
let failed = 0;
function verdict(ok, what) {
  if (!ok) failed += 1;
  console.log(`  ${ok ? 'PASS' : 'FAIL'}  ${what}`);
}
const browser = await launchBrowser();
async function visit(fragment, inspect, reducedMotion = 'reduce') {
  const opened = await openAsset(browser, 'meta', { fragment, width: W, height: H, reducedMotion });
  try {
    await opened.page.waitForFunction(() => window.metaPanel?.ready && window.metaPanel.atRest(), null, { timeout: 15_000 });
    await inspect(opened.page);
    return opened;
  } finally {
    await opened.context.close();
  }
}
const clean = (o) => o.errors.length === 0 && o.requests.length === 0;
const dirt = (o) => [...o.errors, ...o.requests].join(' | ').slice(0, 300);
const frame = (page) => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(null)))));
const rest = (page) => page.waitForFunction(() => window.metaPanel.atRest(), null, { timeout: 10_000 });

/** The star nearest one side of the canvas that picks as itself and is not under an overlay. */
const findStar = (page, side) => page.evaluate((side) => {
  const h = window.metaPanel;
  const all = h.free().elements.filter((e) => e.kind === 'tool').map((e) => ({ id: e.id, at: h.screenOf(e.id) })).filter((e) => h.pickAt(e.at.canvasX, e.at.canvasY) === e.id && document.elementFromPoint(e.at.x, e.at.y)?.tagName === 'CANVAS');
  all.sort((a, b) => (side === 'right' ? b.at.canvasX - a.at.canvasX : a.at.canvasX - b.at.canvasX));
  return all[0];
}, side);

/** Everything about the overlays measured in one load: presence, numerals, boxes, text sizes, buttons. */
const survey = () => {
  const box = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; };
  const stage = box(document.querySelector('.stagebody'));
  const inside = (b) => !!b && b.w > 0 && b.x >= stage.x - 0.5 && b.y >= stage.y - 0.5 && b.x + b.w <= stage.x + stage.w + 0.5 && b.y + b.h <= stage.y + stage.h + 0.5;
  const tiers = [...document.querySelectorAll('.g-label[data-focus]')];
  const notes = document.querySelector('.g-label[data-wedge="notes"]');
  const fillOf = (el) => { const own = getComputedStyle(el).backgroundColor; return /, 0\)$|\/ 0\)$|^transparent$/.test(own) ? getComputedStyle(el, '::before').backgroundColor : own; };
  const parts = {
    labels: tiers.map((b) => ({ id: b.dataset.focus, num: b.querySelector('.num')?.textContent ?? '', first: b.firstElementChild?.classList.contains('num'), code: b.querySelector('b')?.textContent, inside: inside(box(b)) })),
    // redesign spec D11: a chip's glass is drawn by its ::before (the frame with the clipped corner), no longer by
    // the chip's own background; a chip that still has a background of its own (layout v1) is read as before
    notes: notes ? { text: notes.textContent, inside: inside(box(notes)), bg: fillOf(notes), tierBg: fillOf(tiers[0]) } : null,
    hover: !!document.querySelector('.g-hover[role=tooltip]'),
    controls: [...document.querySelectorAll('.g-ctl button')].map((b) => b.textContent.trim()),
    controlsInside: inside(box(document.querySelector('.g-ctl'))),
    word: document.querySelector('.g-word .w')?.textContent, wordInside: inside(box(document.querySelector('.g-word'))),
    hint: document.querySelector('.g-hint')?.textContent, hintInside: inside(box(document.querySelector('.g-hint'))),
    header: document.querySelector('[data-region=centre] .rh h2')?.textContent, meta: document.querySelector('[data-region=centre] .rh .meta')?.textContent,
    neon: getComputedStyle(document.querySelector('.g-ctl')).getPropertyValue('--hud-neon').trim(),
    headerInk: getComputedStyle(document.querySelector('[data-region=centre] .rh h2')).color,
  };
  // text sizes: every element that holds its own visible text, in the panel (stand-in tags are scaffolding, not the design)
  const small = [];
  let min = Infinity;
  for (const el of document.querySelectorAll('[data-region=centre] *')) {
    if (el.closest('.si-tags, svg')) continue;
    const own = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
    if (!own) continue;
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden') continue;
    const px = parseFloat(cs.fontSize);
    min = Math.min(min, px);
    if (px < 11) small.push(`${el.className || el.tagName}:${px}`);
  }
  const buttons = [...document.querySelectorAll('.stagebody button')].map((b) => ({ name: b.textContent.trim(), disabled: b.disabled, tab: b.tabIndex }));
  return { ...parts, minText: min, small, buttons };
};

try {
  console.log('Ticket 15: the HUD restyle of the DOM overlays');
  for (const theme of ['dark', 'light']) {
    console.log(`Presence, numerals, bounds and text (${theme})`);
    let s = {};
    const o = await visit(theme === 'light' ? 'theme=light' : '', async (page) => { s = await page.evaluate(survey); });
    const labelsOk = s.labels.length === 8 && s.labels.every((l, i) => l.id === `T${i}` && l.code === `T${i}`);
    verdict(clean(o) && labelsOk && /^notes \d+$/.test(s.notes?.text ?? '') && s.hover && ['Dim', 'Hide', 'Legend', 'Reset'].every((n) => s.controls.includes(n))
      && s.word === 'Galaxy' && /drag to turn/.test(s.hint ?? '') && s.header === 'Network' && /implemented of 850 tools/.test(s.meta ?? ''),
      `every overlay is present: 8 tier chips, notes chip, hover card, controls (${s.controls?.join(', ')}), word, hint, header and counts${clean(o) ? '' : `: ${dirt(o)}`}`);
    verdict(s.labels.every((l, i) => l.num === NUMERALS[i] && l.first), `each tier chip leads with its numeral: ${s.labels.map((l) => `${l.code} ${l.num}`).join(', ')}`);
    verdict(s.notes && s.notes.bg !== s.notes.tierBg, `the notes chip has its own (papyrus) fill: ${s.notes?.bg} vs ${s.notes?.tierBg}`);
    const out = [...s.labels.filter((l) => !l.inside).map((l) => l.id), ...(s.notes?.inside ? [] : ['notes']), ...(s.controlsInside ? [] : ['controls']), ...(s.wordInside ? [] : ['word']), ...(s.hintInside ? [] : ['hint'])];
    verdict(out.length === 0, `labels, controls, word and hint sit inside the panel${out.length ? `: ${out.join(', ')}` : ''}`);
    verdict(s.minText >= MIN_TEXT && s.small.length === 0, `all panel text is at least ${MIN_TEXT} px (smallest ${s.minText} px)${s.small.length ? `: ${s.small.join(', ')}` : ''}`);
    verdict(s.buttons.length >= 13 && s.buttons.every((b) => b.name.length > 0 && (b.disabled || b.tab >= 0)), `every panel button has a label and is focusable (${s.buttons.length})`);
    verdict(s.neon.length > 0, `the HUD custom properties resolve from the shared look (--hud-neon ${s.neon})`);

    // hover card at both edges, and the legend, inside the panel
    let card = {};
    const hv = await visit(theme === 'light' ? 'theme=light&legend=on' : 'legend=on', async (page) => {
      const res = [];
      for (const side of ['right', 'left']) {
        const st = await findStar(page, side);
        await page.mouse.move(st.at.x, st.at.y);
        await page.waitForSelector('.g-hover.show');
        await frame(page);
        res.push(await page.evaluate(() => {
          const b = window.metaPanel.boxes();
          const h = b.hover.box, g = b.stage;
          return { shown: b.hover.shown, inside: h.x >= g.x - 0.5 && h.y >= g.y - 0.5 && h.x + h.w <= g.x + g.w + 0.5 && h.y + h.h <= g.y + g.h + 0.5, text: document.querySelector('.g-hover .t')?.textContent };
        }));
      }
      const legend = await page.evaluate(() => { const b = window.metaPanel.boxes(), l = b.legend.box, g = b.stage; return b.legend.shown && l.x >= g.x && l.y >= g.y && l.x + l.w <= g.x + g.w && l.y + l.h <= g.y + g.h; });
      card = { res, legend };
    });
    verdict(clean(hv) && card.res.every((r) => r.shown && r.inside && r.text), `the hover card shows and stays inside the panel for stars at the right and left edges (${card.res.map((r) => r.text).join(', ')})`);
    verdict(card.legend, 'the legend stays inside the panel');
  }

  // ---------- tier hover: fade up and lift ----------
  console.log('Tier hover: the chip fades up and lifts');
  for (const motion of ['reduce', 'no-preference']) {
    let t = {};
    const o = await visit('', async (page) => {
      await rest(page);
      await page.waitForTimeout(motion === 'reduce' ? 0 : 1300); // past the chips' entrance
      // redesign spec D11: the chip's rim is its ::before's border and the hot rim its ::after, cross-faded in, so the
      // edge is read there (the rim's colour and how far the hot rim is in); a chip with a border of its own (layout v1) as before
      const read = () => page.evaluate(() => { const edgeOf = (b) => (parseFloat(getComputedStyle(b, '::before').borderTopWidth) > 0 ? `${getComputedStyle(b, '::before').borderTopColor} hot ${getComputedStyle(b, '::after').opacity}` : getComputedStyle(b).borderTopColor); return Object.fromEntries([...document.querySelectorAll('.g-label[data-focus]')].map((b) => [b.dataset.focus, { y: b.getBoundingClientRect().y, lift: -parseFloat(getComputedStyle(b).translate.split(' ')[1] ?? '0') || 0, color: getComputedStyle(b).color, border: edgeOf(b), hot: b.classList.contains('hot') }])); });
      const before = await read();
      await page.locator('.g-label[data-focus="T3"]').hover();
      await page.waitForTimeout(motion === 'reduce' ? 0 : 400);
      await frame(page);
      const onLabel = await read();
      // from the canvas: a point on the T2 plate with no node near it
      await page.mouse.move(5, 5);
      const at = await page.evaluate(() => {
        const c = document.querySelector('.galaxy canvas').getBoundingClientRect();
        for (let y = 40; y < c.height - 40; y += 9) for (let x = 40; x < c.width - 40; x += 9) if (window.metaPanel.pickAt(x, y) === 'T2') return { x: c.left + x, y: c.top + y };
        return null;
      });
      await page.mouse.move(at.x, at.y);
      await page.waitForTimeout(motion === 'reduce' ? 0 : 400);
      await frame(page);
      const onPlate = await read();
      t = { before, onLabel, onPlate, tierHover: await page.evaluate(() => window.metaPanel.state().tierHover) };
    }, motion);
    const lift = (a, b, id) => a[id].y - b[id].y;
    verdict(clean(o) && t.onLabel.T3.hot && lift(t.before, t.onLabel, 'T3') >= 2.5 && t.onLabel.T3.color !== t.before.T3.color && t.onLabel.T3.border !== t.before.T3.border,
      `${motion}: hovering the T3 chip lifts it ${lift(t.before, t.onLabel, 'T3').toFixed(1)} px and brightens its text and edge`);
    verdict(t.onLabel.T5.color !== t.before.T5.color && Math.abs(lift(t.before, t.onLabel, 'T5')) < 0.5, `${motion}: the other chips fade back and stay put`);
    // on the canvas the pointer leans the camera, so the chip's own lift is read from its translate
    verdict(t.tierHover === 'T2' && t.onPlate.T2.hot && t.onPlate.T2.lift >= 2.5 && !t.onPlate.T3.hot && t.onPlate.T3.lift === 0,
      `${motion}: hovering the T2 plate on the canvas lifts the T2 chip (${t.onPlate.T2.lift} px) and lets T3 down`);
  }

  // ---------- buttons: labels, keyboard focus, behaviour ----------
  console.log('Controls: labels, keyboard focus and behaviour');
  for (const theme of ['dark', 'light']) {
    let k = {};
    const o = await visit(theme === 'light' ? 'theme=light' : '', async (page) => {
      const names = await page.evaluate(() => [...document.querySelectorAll('.stagebody button:not([disabled])')].map((b) => b.textContent.trim()));
      const focused = [];
      for (let i = 0; i < names.length; i++) {
        const r = await page.evaluate((i) => {
          const b = [...document.querySelectorAll('.stagebody button:not([disabled])')][i];
          b.focus({ focusVisible: true });
          const cs = getComputedStyle(b);
          return { name: b.textContent.trim(), active: document.activeElement === b, ring: cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) >= 1 };
        }, i);
        focused.push(r);
      }
      // keyboard focus ring through real Tab presses
      await page.locator('.g-ctl [data-set="cat=hide"]').focus();
      await page.keyboard.press('Shift+Tab');
      await page.keyboard.press('Tab');
      const tabRing = await page.evaluate(() => { const a = document.activeElement; return { name: a.textContent.trim(), ring: getComputedStyle(a).outlineStyle }; });
      await page.getByRole('button', { name: 'Hide' }).click();
      await frame(page);
      const hide = await page.evaluate(() => ({ cat: window.metaPanel.state().cat, pressed: document.querySelector('[data-set="cat=hide"]').getAttribute('aria-pressed') }));
      await page.getByRole('button', { name: 'Legend' }).click();
      await frame(page);
      const legend = await page.evaluate(() => !document.querySelector('.g-legend').hasAttribute('hidden'));
      await page.locator('.g-label[data-focus="T6"]').click();
      await page.waitForFunction(() => window.metaPanel.state().focus === 'T6');
      await page.getByRole('button', { name: 'Reset' }).click();
      await frame(page);
      const reset = await page.evaluate(() => window.metaPanel.state().focus);
      k = { names, focused, tabRing, hide, legend, reset };
    });
    verdict(clean(o) && k.focused.length >= 12 && k.focused.every((f) => f.name && f.active && f.ring), `${theme}: every enabled panel button (${k.focused.length}) keeps its label and takes focus with a visible ring${k.focused.filter((f) => !(f.name && f.active && f.ring)).map((f) => ` [${f.name} active ${f.active} ring ${f.ring}]`).join('')}`);
    verdict(k.tabRing.ring !== 'none', `${theme}: Tab lands on "${k.tabRing.name}" with a visible ring`);
    verdict(k.hide.cat === 'hide' && k.hide.pressed === 'true' && k.legend && k.reset === '', `${theme}: Hide, Legend and Reset still work`);
  }

  // ---------- hint and galaxy word: motion and reduced motion ----------
  console.log('Hint and galaxy word');
  {
    let r = {};
    const o = await visit('', async (page) => {
      const hint = () => page.evaluate(() => { const cs = getComputedStyle(document.querySelector('.g-hint')); return { opacity: Number(cs.opacity), visibility: cs.visibility }; });
      const before = await hint();
      const c = await page.locator('.galaxy canvas').boundingBox();
      await page.mouse.move(c.x + 30, c.y + c.height - 30);
      const afterMove = await hint();
      await page.mouse.down();
      await page.mouse.up();
      await frame(page);
      const afterPress = await hint();
      await page.evaluate(() => { location.hash = 'focus=T4'; });
      await page.waitForFunction(() => window.metaPanel.state().focus === 'T4');
      await frame(page);
      const word = await page.evaluate(() => ({ words: document.querySelectorAll('.g-word').length, text: document.querySelector('.g-word .w').textContent, anim: document.getAnimations().filter((a) => a.effect?.target?.closest?.('.g-word, .g-hint')).length, hint: getComputedStyle(document.querySelector('.g-hint')).opacity }));
      r = { before, afterMove, afterPress, word };
    }, 'reduce');
    verdict(clean(o) && r.before.opacity === 1 && r.afterMove.opacity === 1, 'reduced: the hint shows at load and stays through a pointer move');
    verdict(r.afterPress.opacity === 0 && r.afterPress.visibility === 'hidden', 'reduced: after the first press the hint is gone at once');
    verdict(r.word.words === 1 && r.word.text === 'Tier' && r.word.anim === 0 && r.word.hint === '0', `reduced: the word swaps at once on a focus change ("${r.word.text}", ${r.word.words} word, ${r.word.anim} animations) and the hint stays gone across the re-render`);
  }
  {
    let r = {};
    const o = await visit('', async (page) => {
      await rest(page);
      await page.waitForTimeout(1300); // past the entrance
      const hint = () => page.evaluate(() => Number(getComputedStyle(document.querySelector('.g-hint')).opacity));
      const before = await hint();
      await page.mouse.move(W / 2, H / 2);
      await page.mouse.wheel(0, 100);
      await page.waitForTimeout(150);
      const fading = await hint();
      await page.waitForTimeout(800);
      const after = await hint();
      await page.evaluate(() => { location.hash = 'focus=T1'; });
      await page.waitForFunction(() => window.metaPanel.state().focus === 'T1');
      const during = await page.evaluate(() => ({ words: [...document.querySelectorAll('.g-word')].map((w) => `${w.classList.contains('leave') ? 'leave' : w.classList.contains('enter') ? 'enter' : 'still'}:${w.querySelector('.w').textContent}`), first: document.querySelector('.g-word .w').textContent, anim: document.getAnimations().filter((a) => a.effect?.target?.closest?.('.g-word')).length }));
      await page.waitForTimeout(700);
      const settled = await page.evaluate(() => ({ words: document.querySelectorAll('.g-word').length, text: document.querySelector('.g-word .w').textContent }));
      r = { before, fading, after, during, settled };
    }, 'no-preference');
    verdict(clean(o) && r.before === 1 && r.fading > 0 && r.fading < 1 && r.after === 0, `motion: the hint fades after the first interaction (opacity ${r.before} → ${r.fading.toFixed(2)} → ${r.after})`);
    verdict(r.during.words.join() === 'enter:Tier,leave:Galaxy' && r.during.first === 'Tier' && r.during.anim >= 2, `motion: the galaxy word crossfades on a focus change (${r.during.words.join(', ')}, ${r.during.anim} animations)`);
    verdict(r.settled.words === 1 && r.settled.text === 'Tier', 'motion: the old word is gone once the crossfade ends');
  }
} finally {
  await browser.close();
}
console.log(failed === 0 ? 'all ticket 15 checks pass' : `${failed} ticket 15 check(s) failed`);
if (failed > 0) process.exitCode = 1;
