/**
 * AC-1, the map (spec revision 3, D1 and Testing; ticket 32): metaPanel.anchors() equals the anchor
 * baseline, captures/redesign-21/anchors.json (written once by scripts/anchors-baseline.mjs from the
 * test build and tied to layout v1). Every map position the panel draws from: the radii and heights,
 * the wedge angles, star, need and note positions and y-spreads, the gem slots, the dial places, the
 * bands, the label and tier anchors, every pick target and its ids, and the rest camera. A drawing may
 * add geometry above or beside its anchors, never move one.
 *
 * Read on the test build (every asset real) and on the shipped page; the shipped page's stand-ins
 * answer for no pick, so there only the map is compared.
 */
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { anchorDiff } from '../../src/meta/anchors.ts';
import { prototypeDir } from '../page.mjs';

export const title = 'AC-1 map: the anchors equal the baseline written from layout v1';

const BASELINE = path.join(prototypeDir, 'captures', 'redesign-21', 'anchors.json');

/** @param {{ visit: Function, verdict: (ok: boolean, what: string) => void }} context */
export default async function anchors({ visit, verdict }) {
  if (!existsSync(BASELINE)) { verdict(false, `${path.relative(prototypeDir, BASELINE)} is missing (node scripts/anchors-baseline.mjs --date YYYY-MM-DD)`); return; }
  const then = JSON.parse(readFileSync(BASELINE, 'utf8'));
  const want = then.anchors;
  for (const [id, what, picks] of [['meta.approve-test', 'the test build', true], ['meta', 'the shipped page', false]]) {
    /** @type {any} */ let now = null;
    const opened = await visit(id, then.meta.fragment, async (/** @type {import('playwright').Page} */ page) => { now = await page.evaluate(() => window.metaPanel.anchors()); });
    if (!now) { verdict(false, `${what}: anchors() gave nothing`); continue; }
    const strip = (/** @type {any} */ a) => { const { picks: _p, ...rest } = a; return rest; };
    const off = anchorDiff(picks ? want : strip(want), picks ? now : strip(now));
    verdict(opened.clean && off.length === 0,
      `${what}: the anchors equal the baseline (${now.elements.length} stars, needs and notes, ${now.gems.length} gem slots, ${now.wedges.length} wedges, ${now.bands.length} bands${picks ? `, ${now.picks.length} pick targets with ${now.picks.reduce((n, p) => n + p.ids.length, 0)} ids` : ''})${off.length ? `; moved: ${off.join('; ')}` : ''}${opened.clean ? '' : `: ${opened.dirt}`}`);
  }
}
