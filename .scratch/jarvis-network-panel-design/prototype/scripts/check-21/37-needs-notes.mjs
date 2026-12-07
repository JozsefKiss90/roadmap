/**
 * Ticket 37 (spec revision 3, D4, D10, D16, AC-3, AC-7): needs (L5.2) and free notes (L5.5), read
 * from the test build that draws every asset for real, with `notes=demo` placing seven demo notes.
 *
 *   1. One line object per colour group: each entry draws exactly two visible objects (the cores and
 *      the halo of one `look.lines` line); its pick target is never drawn and keeps its name.
 *   2. The served state [designed: 37]: every need the mock data serves is drawn served, brighter
 *      than every unserved need and with a core an unserved need lacks (distinct without colour).
 *   3. Notes: seven, in the notes wedge where the layout places them, still under reduced motion.
 *   4. Picking: a click on a need's and on a note's place on screen focuses it.
 *   5. The 1 device px floor (AC-7), at DPR 1 and 2 and at 1440 × 900 and 1024 × 768, and the same
 *      language on the low tier and in the light page theme: two objects, the same colours (D6 roles,
 *      identical in both themes).
 */
import mock from '../../src/data/mock.json' with { type: 'json' };
import { servedNeeds } from '../../src/assets/l5-need-glyph/form.ts';
import { PALETTE } from '../../src/look/palette.ts';

export const title = 'Needs and free notes (ticket 37): one line object each, the served state, notes, picking, the 1 px floor';

const CODES = ['L5.2', 'L5.5'];
const SERVED = servedNeeds(/** @type {any} */ (mock), (id) => /** @type {any} */ (mock).mock.status[id] === 'implemented');

/** @param {{ visit: Function, verdict: (ok: boolean, what: string) => void, frame: Function, baseline: any }} context */
export default async function needsNotes({ visit, verdict, d11, frame, baseline }) {
  const fragment = `${baseline.metaPage.fragment}&notes=demo`;

  /** @type {any} */ let seen = null;
  const opened = await visit('meta.approve-test', fragment, async (/** @type {import('playwright').Page} */ page) => {
    seen = await page.evaluate((codes) => {
      const out = /** @type {Record<string, any>} */ ({});
      for (const code of codes) {
        const probe = /** @type {any} */ (window.metaPanel.probe(code));
        out[code] = {
          mode: window.metaPanel.assets().find((a) => a.code === code)?.mode,
          drawables: window.metaPanel.drawables(code),
          picks: window.metaPanel.pickTargets().filter((p) => p.code === code),
          probe: probe ? { count: probe.count, needs: probe.needs, notes: probe.notes } : null,
          look: window.metaPanel.look(code),
          features: window.metaPanel.features(code),
        };
      }
      out.free = window.metaPanel.free();
      return out;
    }, CODES);
    // picking: a click on the first need, served and unserved, and on a note, focuses it
    /** @type {Record<string, string | null>} */ const picked = {};
    const needs = seen['L5.2'].probe?.needs ?? [];
    const targets = [needs.find((/** @type {any} */ n) => n.served)?.id, needs.find((/** @type {any} */ n) => !n.served)?.id, seen['L5.5'].probe?.notes?.[3]?.id].filter(Boolean);
    for (const id of targets) {
      picked[id] = await page.evaluate((each) => {
        const at = window.metaPanel.screenOf(each);
        return at ? window.metaPanel.pickAt(at.canvasX, at.canvasY) : null;
      }, id);
    }
    seen.picked = picked;
  });
  if (!seen) throw new Error('the test build was not read');
  verdict(opened.clean && CODES.every((c) => seen[c].mode === 'real'), `the test build draws L5.2 and L5.5 for real${opened.clean ? '' : `: ${opened.dirt}`}`);

  // 1. one line object per colour group
  for (const [code, pickName] of [['L5.2', 'need-glyph:needs'], ['L5.5', 'free-note:notes']]) {
    const shown = seen[code].drawables.filter((/** @type {any} */ d) => d.visible);
    const pick = seen[code].drawables.find((/** @type {any} */ d) => d.name === pickName);
    verdict(shown.length === 2 && shown.some((/** @type {any} */ d) => /:wires$/.test(d.name)) && shown.some((/** @type {any} */ d) => /:glow$/.test(d.name)),
      `${code} draws one line object, two calls (${shown.map((/** @type {any} */ d) => d.name).join(', ')})`);
    verdict(!!pick && !pick.visible && seen[code].picks.length === 1 && seen[code].picks[0].name === pickName,
      `${code}'s pick target ${pickName} answers for ${seen[code].picks[0]?.ids} ids and is never drawn`);
    verdict(seen[code].look?.linePath === 'fat' && seen[code].look?.facts?.kit === 'look.lines', `${code} reports the kit's vector line (look.lines, the fat path)`);
  }

  // 2. the served state
  const needs = seen['L5.2'].probe?.needs ?? [];
  const served = needs.filter((/** @type {any} */ n) => n.served), hollow = needs.filter((/** @type {any} */ n) => !n.served);
  verdict(needs.length === /** @type {any} */ (mock).needs.length && needs.every((/** @type {any} */ n) => n.served === SERVED.has(n.id)),
    `L5.2 draws every need (${needs.length}), served exactly when an implemented tool serves it (${served.length} served, ${hollow.length} unserved)`);
  const minServed = Math.min(...served.map((/** @type {any} */ n) => n.alpha)), maxHollow = Math.max(...hollow.map((/** @type {any} */ n) => n.alpha));
  verdict(served.length > 0 && hollow.length > 0 && minServed > maxHollow,
    `served needs are brighter: wire alpha ${minServed.toFixed(2)} against ${maxHollow.toFixed(2)}`);
  verdict(served.every((/** @type {any} */ n) => n.coreAlpha > 0 && n.haloAlpha > 0) && hollow.every((/** @type {any} */ n) => n.coreAlpha === 0 && n.haloAlpha === 0),
    'distinct without colour: every served need has a core and a halo, no unserved need has either');

  // 3. notes
  const notes = seen['L5.5'].probe?.notes ?? [];
  const placed = (seen.free?.elements ?? []).filter((/** @type {any} */ e) => e.kind === 'note');
  verdict(notes.length === 7 && notes.every((/** @type {any} */ n) => n.bob === 0 && Math.abs(n.scale - 1) < 1e-3),
    `L5.5 draws the seven demo notes, at rest under reduced motion (bob 0)`);
  const off = notes.filter((/** @type {any} */ n) => {
    const p = placed.find((/** @type {any} */ e) => e.id === n.id);
    const want = p?.world ?? null;
    return !want || Math.hypot(n.at[0] - want[0], n.at[1] - want[1], n.at[2] - want[2]) > 1e-4;
  });
  verdict(placed.length === 7 && off.length === 0, `every note sits where the layout places it in the notes wedge${off.length ? `; off: ${off.map((/** @type {any} */ n) => n.id).join(', ')}` : ''}`);

  // 4. picking
  const misses = Object.entries(seen.picked).filter(([id, got]) => got !== id);
  verdict(Object.keys(seen.picked).length === 3 && misses.length === 0,
    `a click on a served need, an unserved need and a note focuses it${misses.length ? `; missed: ${misses.map(([id, got]) => `${id} → ${got}`).join(', ')}` : ''}`);

  // 5. the floor and the language across viewports, DPR, tier and theme
  const variants = [
    { what: '1440 × 900, DPR 1, dark, high', fragment, options: {} },
    { what: '1440 × 900, DPR 2', fragment, options: { scale: 2 } },
    { what: '1024 × 768, DPR 1', fragment, options: { width: 1024, height: 768 } },
    { what: '1024 × 768, DPR 2', fragment, options: { width: 1024, height: 768, scale: 2 } },
    { what: 'low tier', fragment: fragment.replace('tier=high', 'tier=low'), options: {} },
    { what: 'light page theme', fragment: fragment.replace('theme=dark', 'theme=light'), options: {} },
  ];
  /** @type {Record<string, any>} */ const firstColours = {};
  for (const { what, fragment: f, options } of variants) {
    /** @type {any} */ let got = null;
    await visit('meta.approve-test', f, async (/** @type {import('playwright').Page} */ page) => {
      await frame(page);
      got = await page.evaluate((codes) => Object.fromEntries(codes.map((code) => [code, {
        features: window.metaPanel.features(code),
        shown: window.metaPanel.drawables(code).filter((d) => d.visible).length,
        colours: /** @type {any} */ (window.metaPanel.look(code))?.colours ?? null,
      }])), CODES);
    }, options);
    for (const code of CODES) {
      const g = got?.[code];
      verdict(!!g && g.features?.lineMinPx >= 1 && g.features?.lines > 0 && g.shown === 2,
        `${what}: ${code}'s thinnest line is ${g?.features?.lineMinPx} device px (floor 1), in one line object (${g?.shown} drawn)`);
      if (firstColours[code] === undefined) firstColours[code] = JSON.stringify(g?.colours);
      else (/theme=light/.test(f) ? d11 : verdict)(JSON.stringify(g?.colours) === firstColours[code], `${what}: ${code} draws the same colours (${firstColours[code]})`);
    }
  }
  // the owner's recolour (2026-12-07): the needs are need.vivid (need.wire before)
  verdict(JSON.parse(firstColours['L5.2']).wire === PALETTE.dark.needVivid && JSON.parse(firstColours['L5.5']).wire === PALETTE.dark.hudIceText,
    `the colours are the D6 roles: need.vivid ${PALETTE.dark.needVivid}, hud.text ${PALETTE.dark.hudIceText}`);
}
