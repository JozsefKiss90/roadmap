/**
 * AC-G1, inventory (redesign spec D1), with AC-2 of spec revision 3 (D2): the registry has the
 * baseline's codes, ids, names, layers and drawnBy, in the same order, less exactly the four the
 * owner removed (L0.2, L0.3, L1.2, L7.3 in spec revision 3; L3.3 on 2026-12-07), plus the two the owner
 * asked for after it (L9.6 legend-float and L9.7 light-scene, 2026-12-07): 44 entries. Both built pages' assets() agree with it.
 * Versions and statuses are free to change: every restyled asset gets a new version and goes to 'in review'.
 */
import { REGISTRY, REMOVED } from '../../src/registry.ts';

export const title = 'AC-G1 / AC-2 inventory: the registry keeps its identities, less the five removed, plus L9.6 and L9.7 (44)';

const COUNT = 44;
const BASELINE_COUNT = 47;
/** The removals of spec revision 3 (D2), and L3.3 centre-boundary (the owner, 2026-12-07: "keep only the sphere"). */
const REMOVED_NOW = ['L0.2', 'L0.3', 'L1.2', 'L3.3', 'L7.3'];
const FIELDS = ['code', 'id', 'name', 'layer', 'drawnBy'];
/** Added since the baseline, at the end: L9.6 legend-float and L9.7 light-scene (the owner's requests of 2026-12-07). */
const ADDED_NOW = [['L9.6', 'l9-legend-float', 'legend-float', 9, 'effect'], ['L9.7', 'l9-light-scene', 'light-scene', 9, 'effect']];
const identity = (/** @type {unknown[]} */ row) => row.slice(0, FIELDS.length).join(' | ');

/** @param {{ visit: Function, verdict: (ok: boolean, what: string) => void, baseline: any }} context */
export default async function inventory({ visit, verdict, baseline }) {
  const removed = baseline.registry.filter((/** @type {unknown[]} */ row) => REMOVED_NOW.includes(String(row[0])));
  verdict(baseline.registry.length === BASELINE_COUNT && removed.length === REMOVED_NOW.length && REMOVED_NOW.every((code) => REMOVED.some((r) => r.code === code)),
    `the baseline's ${baseline.registry.length} entries hold the ${removed.length} the owner removed (${REMOVED_NOW.join(', ')}), and the registry's REMOVED lists them`);
  const kept = [...baseline.registry.filter((/** @type {unknown[]} */ row) => !REMOVED_NOW.includes(String(row[0]))), ...ADDED_NOW];
  const then = kept.map(identity);
  const now = REGISTRY.map((record) => identity(FIELDS.map((field) => record[field])));
  const gone = then.filter((row) => !now.includes(row)), added = now.filter((row) => !then.includes(row));
  verdict(then.length === COUNT && now.length === COUNT, `the registry has ${now.length} entries (the baseline less the removals, plus L9.6 and L9.7: ${then.length}; both must be ${COUNT})`);
  verdict(now.length === then.length && now.every((row, i) => row === then[i]),
    `every entry has the code, id, name, layer and drawnBy of the baseline, in its order${gone.length || added.length ? `; not in the registry now: ${gone.join('; ') || 'none'}; not in the baseline: ${added.join('; ') || 'none'}` : ''}`);
  const by = (/** @type {string} */ kind) => REGISTRY.filter((record) => record.drawnBy === kind).length;
  const was = (/** @type {string} */ kind) => kept.filter((/** @type {unknown[]} */ row) => row[4] === kind).length;
  verdict(['three', 'dom', 'effect'].every((kind) => by(kind) === was(kind)), `drawn by three.js ${by('three')}, DOM overlays ${by('dom')}, effects ${by('effect')} (the baseline: ${was('three')}, ${was('dom')}, ${was('effect')})`);

  // the page's hook names an entry by code, id and drawnBy
  const want = kept.map((/** @type {unknown[]} */ row) => `${row[0]} | ${row[1]} | ${row[4]}`);
  for (const [id, what] of [['meta', 'the shipped page'], ['meta.approve-test', 'the test build']]) {
    /** @type {string[]} */
    let seen = [];
    const opened = await visit(id, 'state=mock', async (/** @type {import('playwright').Page} */ page) => {
      seen = await page.evaluate(() => window.metaPanel.assets().map((a) => `${a.code} | ${a.id} | ${a.drawnBy}`));
    });
    const off = seen.filter((row, i) => row !== want[i]);
    verdict(opened.clean && seen.length === want.length && off.length === 0,
      `${what}'s assets() lists the same ${seen.length} entries (code, id, drawnBy) in the same order${off.length ? `; differs: ${off.slice(0, 5).join('; ')}` : ''}${opened.clean ? '' : `: ${opened.dirt}`}`);
  }
}
