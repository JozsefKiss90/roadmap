/**
 * AC-G2, geometry (redesign spec D1, D2): on the test build, which draws every asset for real, each
 * three.js asset's geometry fingerprint at rest equals the baseline's.
 *
 *   hash        vertex positions, index, draw range and instance matrices of the host drawables
 *               (src/fingerprint.ts). It must equal the baseline for every asset.
 *   placement   where the hosts sit in the asset's group, and frame, where the group sits in what
 *               holds it. They must equal the baseline too, except for an asset the baseline's
 *               `varies` names for that field: its place legitimately follows the reading (the tier,
 *               the camera), so it is reported and not held.
 *   second passes   an object with userData.pass 'back' or 'halo' is out of the hash. Spec D1 allows
 *               exactly these: L4.1 and L5.3 at most one 'back' (the gem back-face pass); L3.1 and
 *               L3.3 'halo' passes only (the fat-line halo). No other asset has any. Each one must
 *               redraw a host's own geometry where the host is (matchesHost, inPlace).
 *
 * The reading is the one the baseline recorded: reduced motion, at rest, #state=mock, dark theme,
 * high tier.
 */
import { REMOVED } from '../../src/registry.ts';
import { ported } from './00-coherence.mjs';

export const title = 'AC-G2 geometry: every fingerprint equals the baseline (less the assets spec revision 3 removed)';

/** The second passes spec D1 allows, by asset code: the role, and how many at most. */
const ALLOWED = { 'L4.1': { role: 'back', most: 1 }, 'L5.3': { role: 'back', most: 1 }, 'L3.1': { role: 'halo', most: Infinity }, 'L3.3': { role: 'halo', most: Infinity } };
const short = (/** @type {string} */ hash) => String(hash).slice(0, 10);

/** @param {{ visit: Function, verdict: (ok: boolean, what: string) => void, baseline: any }} context */
export default async function geometry({ visit, verdict, baseline }) {
  const then = baseline.metaPage.assets;
  // the assets the owner removed since the baseline (spec revision 3, D2) are no longer composed
  const gone = new Set(REMOVED.map((r) => r.code));
  const codes = Object.keys(then).filter((code) => !gone.has(code));
  /** @type {{ modes: Record<string, string>, prints: Record<string, any> } | null} */
  let seen = null;
  const opened = await visit('meta.approve-test', baseline.metaPage.fragment, async (/** @type {import('playwright').Page} */ page) => {
    seen = await page.evaluate((list) => ({
      modes: Object.fromEntries(window.metaPanel.assets().filter((a) => a.drawnBy === 'three').map((a) => [a.code, a.mode])),
      prints: Object.fromEntries(list.map((code) => [code, window.metaPanel.fingerprint(code)])),
    }), codes);
  });
  if (!seen) throw new Error('the test build was not read');
  const { modes, prints } = seen;

  const three = Object.keys(modes);
  const notReal = three.filter((code) => modes[code] !== 'real');
  verdict(opened.clean && three.length === codes.length && three.every((code) => codes.includes(code)) && notReal.length === 0,
    `the test build draws all ${codes.length} three.js assets of the baseline for real${notReal.length ? `; stand-ins: ${notReal.join(', ')}` : ''}${opened.clean ? '' : `: ${opened.dirt}`}`);
  const missing = codes.filter((code) => !prints[code]);
  verdict(missing.length === 0, `fingerprint(code) answers for each of them${missing.length ? `; null for ${missing.join(', ')}` : ''}`);
  // an entry its ticket has redrawn in the new language (spec revision 3, D2: `ported`, from the coherence section) is held by
  // that ticket's own section, not by the v1 fingerprint: its change is reported here, not judged
  const read = codes.filter((code) => prints[code] && !ported(code));
  for (const code of codes.filter((c) => prints[c] && ported(c))) {
    console.log(`  NOTE  ${code} is redrawn (spec revision 3): hash ${short(then[code].fingerprint.hash)} → ${short(prints[code].hash)}, ${prints[code].parts.length} part(s): ${prints[code].parts.map((/** @type {any} */ p) => p.name).join(', ')}`);
  }
  /** The parts of an asset whose `field` differs from the baseline's part at the same place in the list. */
  const partsOff = (/** @type {string} */ code, /** @type {string} */ field) => prints[code].parts
    .filter((/** @type {any} */ part, /** @type {number} */ i) => part[field] !== then[code].fingerprint.parts[i]?.[field])
    .map((/** @type {any} */ part) => part.name).join(', ');

  // Gated by ticket 38: once every entry is redrawn (no ticket PENDING), no entry is held by the v1 fingerprint, so the three
  // checks below have nothing to read; each ticket's own section holds its entries. They run again for any entry not ported.
  if (read.length === 0 && codes.every((code) => !prints[code] || ported(code))) {
    console.log(`  NOTE  every one of the ${codes.length} three.js entries is redrawn (spec revision 3): the v1 hash, placement and frame checks are gated off (ticket 38)`);
  } else {
  const moved = read.filter((code) => prints[code].hash !== then[code].fingerprint.hash);
  verdict(read.length > 0 && moved.length === 0,
    `the geometry hash of ${read.length - moved.length} of ${read.length} assets equals the baseline`
    + (moved.length ? `; changed: ${moved.map((code) => `${code} (${short(then[code].fingerprint.hash)} → ${short(prints[code].hash)}; parts: ${partsOff(code, 'hash') || 'one added or removed'})`).join('; ')}` : ''));

  for (const field of ['placement', 'frame']) {
    const free = baseline.varies.filter((/** @type {any} */ v) => v.field === field).map((/** @type {any} */ v) => v.code);
    const held = read.filter((code) => !free.includes(code));
    const off = held.filter((code) => prints[code][field] !== then[code].fingerprint[field]);
    const note = free.map((/** @type {string} */ code) => `${code} ${prints[code]?.[field] === then[code].fingerprint[field] ? 'equals it here too' : 'differs here'}`).join(', ');
    verdict(held.length > 0 && off.length === 0,
      `the ${field} of ${held.length - off.length} of ${held.length} assets equals the baseline`
      + (off.length ? `; changed: ${off.map((code) => (field === 'placement' ? `${code} (parts: ${partsOff(code, 'place') || 'none by name'})` : code)).join('; ')}` : '')
      + (free.length ? `; not held, because the baseline's varies says it follows the reading: ${note}` : ''));
  }
  }

  /** @type {string[]} */
  const passes = [], unmatched = [], notAllowed = [];
  for (const code of codes.filter((c) => prints[c])) {
    // spec D1's own allowance (e.g. the crystal's one 'back' pass, D7) holds for a redrawn entry too;
    // a redrawn entry's vector lines (look.lines) add 'halo' passes, two draws of one geometry
    const allowance = ALLOWED[/** @type {keyof typeof ALLOWED} */ (code)];
    const rules = [...(allowance ? [allowance] : []), ...(ported(code) && allowance?.role !== 'halo' ? [{ role: 'halo', most: Infinity }] : [])];
    const own = prints[code].secondPasses;
    for (const pass of own) {
      passes.push(`${code} ${pass.name} (${pass.role})`);
      if (!pass.matchesHost || pass.inPlace === false) unmatched.push(`${code} ${pass.name} (${pass.role}${pass.matchesHost ? ', not where its host is' : ', no host has its geometry'})`);
      if (!rules.some((rule) => rule.role === pass.role)) notAllowed.push(`${code} ${pass.name} (${pass.role})`);
    }
    for (const rule of rules) if (own.filter((/** @type {any} */ pass) => pass.role === rule.role).length > rule.most) notAllowed.push(`${code} has more than ${rule.most} '${rule.role}' pass`);
  }
  verdict(unmatched.length === 0, `every second pass redraws a host's own geometry where the host is: ${passes.length ? passes.join(', ') : 'there is none yet'}${unmatched.length ? `; not so: ${unmatched.join('; ')}` : ''}`);
  verdict(notAllowed.length === 0, `no second pass but those spec D1 allows (L4.1 and L5.3: at most one 'back'; L3.1, L3.3 and the redrawn entries' kit inks: 'halo' only; no other asset any)${notAllowed.length ? `; found: ${notAllowed.join('; ')}` : ''}`);
}
