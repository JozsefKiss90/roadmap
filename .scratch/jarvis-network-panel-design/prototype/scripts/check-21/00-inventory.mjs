/**
 * AC-G1, inventory (redesign spec D1): the registry has the same 47 codes, ids, names, layers and
 * drawnBy as the baseline, in the same order, and both built pages' assets() agree with it. Versions
 * and statuses are free to change: every restyled asset gets a new version and goes to 'in review'.
 */
import { REGISTRY } from '../../src/registry.ts';

export const title = 'AC-G1 inventory: the registry keeps its 47 identities';

const COUNT = 47;
const FIELDS = ['code', 'id', 'name', 'layer', 'drawnBy'];
const identity = (/** @type {unknown[]} */ row) => row.slice(0, FIELDS.length).join(' | ');

/** @param {{ visit: Function, verdict: (ok: boolean, what: string) => void, baseline: any }} context */
export default async function inventory({ visit, verdict, baseline }) {
  const then = baseline.registry.map(identity);
  const now = REGISTRY.map((record) => identity(FIELDS.map((field) => record[field])));
  const gone = then.filter((row) => !now.includes(row)), added = now.filter((row) => !then.includes(row));
  verdict(then.length === COUNT && now.length === COUNT, `the registry has ${now.length} entries (the baseline ${then.length}; both must be ${COUNT})`);
  verdict(now.length === then.length && now.every((row, i) => row === then[i]),
    `every entry has the code, id, name, layer and drawnBy of the baseline, in its order${gone.length || added.length ? `; not in the registry now: ${gone.join('; ') || 'none'}; not in the baseline: ${added.join('; ') || 'none'}` : ''}`);
  const by = (/** @type {string} */ kind) => REGISTRY.filter((record) => record.drawnBy === kind).length;
  const was = (/** @type {string} */ kind) => baseline.registry.filter((/** @type {unknown[]} */ row) => row[4] === kind).length;
  verdict(['three', 'dom', 'effect'].every((kind) => by(kind) === was(kind)), `drawn by three.js ${by('three')}, DOM overlays ${by('dom')}, effects ${by('effect')} (the baseline: ${was('three')}, ${was('dom')}, ${was('effect')})`);

  // the page's hook names an entry by code, id and drawnBy
  const want = baseline.registry.map((/** @type {unknown[]} */ row) => `${row[0]} | ${row[1]} | ${row[4]}`);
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
