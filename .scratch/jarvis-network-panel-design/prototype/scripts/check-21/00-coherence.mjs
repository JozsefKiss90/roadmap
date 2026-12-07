/**
 * The language assertions of spec revision 3 (Testing, "Language assertions", rewritten in S1 by
 * ticket 32): the old registers are ABSENT from the composed panel, and AC-6 (no factory reads a
 * retired structure key). Read from the test build that draws every asset for real (through
 * window.metaPanel: assets, drawables, materials), and from each entry's own sources (its folder
 * under src/assets/ and its look file under src/look/assets/).
 *
 * PER ENTRY. Every three.js entry is held to every rule, and each failure is reported by entry and
 * rule, not as one failure. An entry not yet ported to the new language is EXPECTED to fail: its
 * failures print as "EXPECT" with the ticket that ports it (D14) and do not fail the run. When a
 * ticket lands, it removes its number from PENDING below, and from then on its entries' failures
 * are real. An expected entry that already passes every rule prints a NOTE.
 *
 * The Absent list (spec): the Greek-key texture; zodiac or Roman glyph geometry; the torus arch;
 * starfield, nebula and fog objects; Lambert or Standard materials; light objects; ribbons; any
 * relation line at rest; any continuous line on the L3.2 halo (since ticket 33 also any line object
 * and any ring, continuous, dashed or dotted, read from the vertices per radius). AC-6: no factory reads
 * meanderGold, bezelIvory, bezelGold, ringIvory, archEdgeLine or any cyber* key.
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { RETIRED_STRUCTURE_KEYS } from '../../src/look/index.ts';
import { REGISTRY, REMOVED } from '../../src/registry.ts';
import { prototypeDir } from '../page.mjs';

export const title = 'Coherence (spec revision 3): the Absent list and AC-6, per entry; entries not yet ported are expected to fail';

/** D14: the ticket that ports each three.js entry to the new language. */
export const TICKET_OF = {
  'L0.1': 33, 'L0.4': 33, 'L1.3': 33, 'L3.2': 33, 'L3.4': 33, // L3.3 (33) removed by the owner, 2026-12-07
  'L2.2': 34, 'L3.1': 34, 'L2.3': 34, 'L1.4': 34, 'L2.1': 34, 'L5.4': 34,
  'L4.1': 35, 'L5.3': 35, 'L4.2': 35,
  'L5.1': 36, 'L6.1': 36, 'L6.2': 36, 'L6.3': 36, 'L6.4': 36, 'L6.5': 36, 'L6.6': 36, 'L6.7': 36, 'L6.8': 36,
  'L5.2': 37, 'L5.5': 37,
  'L7.1': 38, 'L7.2': 38, 'L8.1': 38, 'L8.2': 38,
};
/** The tickets not landed yet: their entries' failures are expected. A ticket removes its own number when it lands. */
export const PENDING = new Set(/** @type {number[]} */ ([]));
/** Whether an entry's ticket has landed, so it is drawn in the new language (the older sections skip their checks of it). */
export const ported = (/** @type {string} */ code) => TICKET_OF[/** @type {keyof typeof TICKET_OF} */ (code)] !== undefined && !PENDING.has(TICKET_OF[/** @type {keyof typeof TICKET_OF} */ (code)]);

// ---------- the entries' own sources ----------

/** Every non-test source file of an entry: its folder under src/assets/ and its look file. */
function sourcesOf(/** @type {string} */ id) {
  const files = [];
  const walk = (/** @type {string} */ dir) => {
    for (const name of readdirSync(dir)) {
      const full = path.join(dir, name);
      if (statSync(full).isDirectory()) walk(full);
      else if (/\.(ts|tsx|mjs|js)$/.test(name) && !/\.test\.ts$/.test(name)) files.push(full);
    }
  };
  const folder = path.join(prototypeDir, 'src', 'assets', id);
  if (existsSync(folder)) walk(folder);
  const own = path.join(prototypeDir, 'src', 'look', 'assets', `${id}.ts`);
  if (existsSync(own)) files.push(own);
  return files;
}

/** The code of a file with its comments taken out (line comments, and block comment lines). */
const codeOf = (/** @type {string} */ file) => readFileSync(file, 'utf8').split('\n')
  .map((line) => line.replace(/\/\/.*$/, '').replace(/^\s*(\/\*\*?|\*\/?|\*).*$/, ''))
  .join('\n');

const retired = RETIRED_STRUCTURE_KEYS.filter((key) => !key.startsWith('cyber'));
/** A retired structure key read as a palette name: a string literal or a property, or any cyber* key. */
const RETIRED_READ = new RegExp(`['"\`.](${retired.join('|')}|cyber[A-Z]\\w*)\\b`);

/** A halo radius (whole layout units) holding this share of its vertices or more is a ring, not a particle band (ticket 33). */
const RING_SHARE = 0.1;

/** The static rules: [rule, pattern]. A match in an entry's own sources fails the rule for that entry. */
const STATIC_RULES = [
  ['AC-6: reads a retired structure key', RETIRED_READ],
  ['Absent: the Greek-key texture', /textures\.meander\b|meanderRaster|textures\[['"]meander/],
  ['Absent: zodiac or Roman glyph geometry', /\bglyph\(|glyphAtlas|\bzodiac\b|\broman\(/],
  ['Absent: the torus arch', /TorusGeometry|\barch(Body|Top|Side|Rim|RimLit|Sheen|EdgeLine)\b/],
  ['Absent: Lambert or Standard materials', /Mesh(Lambert|Standard|Physical|Phong)Material/],
  ['Absent: light objects', /\b(Hemisphere|Directional|Point|Spot|Ambient|RectArea)Light\b/],
];

/** @param {{ visit: Function, verdict: (ok: boolean, what: string) => void, baseline: any }} context */
export default async function coherence({ visit, verdict, baseline }) {
  /** @type {any} */ let seen = null;
  const opened = await visit('meta.approve-test', baseline.metaPage.fragment, async (/** @type {import('playwright').Page} */ page) => {
    seen = await page.evaluate(() => {
      const assets = window.metaPanel.assets().filter((a) => a.drawnBy === 'three');
      return assets.map((a) => ({
        code: a.code, id: a.id, mode: a.mode, objects: a.objects,
        drawables: window.metaPanel.drawables(a.code),
        materials: window.metaPanel.materials(a.code) ?? [],
        radii: a.code === 'L3.2' ? (window.metaPanel.drawn(a.code)?.radii ?? {}) : null,
      }));
    });
  });
  if (!seen) throw new Error('the test build was not read');
  verdict(opened.clean && seen.every((/** @type {any} */ a) => a.mode === 'real'), `the test build draws every three.js entry for real (${seen.length})${opened.clean ? '' : `: ${opened.dirt}`}`);

  // ---------- the whole panel: the removed entries and their objects are gone ----------
  const removedCodes = ['L0.2', 'L0.3', 'L1.2', 'L3.3', 'L7.3'];
  const stillThere = removedCodes.filter((code) => REGISTRY.some((r) => r.code === code) || seen.some((/** @type {any} */ a) => a.code === code));
  verdict(stillThere.length === 0 && removedCodes.every((code) => REMOVED.some((r) => r.code === code)),
    `Absent: L0.2 far-starfield, L0.3 nebula-veils, L1.2 galaxy-fog, L3.3 centre-boundary and L7.3 constellation-ribbons are out of the registry and the scene${stillThere.length ? `; still there: ${stillThere.join(', ')}` : ''}`);
  const named = seen.flatMap((/** @type {any} */ a) => a.drawables.filter((/** @type {any} */ d) => /starfield|nebula|fog|ribbon/i.test(d.name)).map((/** @type {any} */ d) => `${a.code} ${d.name}`));
  verdict(named.length === 0, `Absent: no drawable of the panel is a starfield, nebula, fog or ribbon object${named.length ? `; found: ${named.join(', ')}` : ''}`);

  // ---------- per entry ----------
  /** @type {Map<string, string[]>} */
  const failures = new Map();
  const fail = (/** @type {string} */ code, /** @type {string} */ what) => { failures.set(code, [...(failures.get(code) ?? []), what]); };
  for (const a of seen) {
    const record = REGISTRY.find((r) => r.code === a.code);
    for (const file of sourcesOf(record.id)) {
      const code = codeOf(file);
      for (const [rule, pattern] of STATIC_RULES) {
        const hit = code.match(/** @type {RegExp} */ (pattern));
        if (hit) fail(a.code, `${rule} (${path.relative(prototypeDir, file)}: "${hit[0]}")`);
      }
    }
    const lit = a.materials.filter((/** @type {any} */ m) => /Lambert|Standard|Physical|Phong/.test(m.material)).map((/** @type {any} */ m) => `${m.name} ${m.material}`);
    if (lit.length) fail(a.code, `Absent: Lambert or Standard materials drawn (${lit.join(', ')})`);
    const lights = a.objects - a.drawables.length;
    if (lights > 0) fail(a.code, `Absent: ${lights} light object(s) in the scene`);
    const shown = a.drawables.filter((/** @type {any} */ d) => d.visible);
    if ((a.code === 'L7.1' || a.code === 'L7.2') && shown.length) fail(a.code, `Absent: a relation line at rest (${shown.map((/** @type {any} */ d) => d.name).join(', ')} visible with no focus)`);
    if (a.code === 'L3.2') {
      const lines = a.materials.filter((/** @type {any} */ m) => m.visible && (m.linewidth !== undefined || /line/i.test(m.type)));
      if (lines.length) fail(a.code, `Absent: a continuous line on the halo (${lines.map((/** @type {any} */ m) => m.name).join(', ')})`);
      // Widened by ticket 33 (ticket 32 found the line rule missed v1's dotted orbits, which are points):
      // any GL line drawable, and any ring, continuous, dashed or dotted, of whatever object: a ring puts
      // a large share of its vertices on one radius, where a particle band spreads them across it.
      const glLines = shown.filter((/** @type {any} */ d) => /Line/.test(d.type));
      if (glLines.length) fail(a.code, `Absent: a line object on the halo (${glLines.map((/** @type {any} */ d) => `${d.name} ${d.type}`).join(', ')})`);
      const counts = Object.entries(a.radii ?? {}).map(([r, n]) => [Number(r), Number(n)]);
      const total = counts.reduce((sum, [, n]) => sum + n, 0);
      const rings = counts.filter(([, n]) => n >= Math.max(24, total * RING_SHARE)).map(([r, n]) => `${n} of ${total} vertices at r ${r}`);
      if (rings.length) fail(a.code, `Absent: a continuous or dashed ring on the halo (${rings.join('; ')})`);
    }
  }

  let expected = 0, real = 0;
  for (const a of seen) {
    const own = failures.get(a.code) ?? [];
    const ticket = TICKET_OF[/** @type {keyof typeof TICKET_OF} */ (a.code)];
    const pending = ticket !== undefined && PENDING.has(ticket);
    if (!own.length) {
      if (pending) console.log(`  NOTE  ${a.code} passes every rule already, though ticket ${ticket} has not landed`);
      else verdict(true, `${a.code}: absent of the old registers, and reads no retired structure key`);
      continue;
    }
    for (const what of own) {
      if (pending) {
        expected += 1;
        console.log(`  EXPECT ${a.code} (until ticket ${ticket} ports it): ${what}`);
      } else {
        real += 1;
        verdict(false, `${a.code}: ${what}`);
      }
    }
  }
  const byTicket = [...PENDING].map((t) => `${t}: ${seen.filter((/** @type {any} */ a) => TICKET_OF[/** @type {keyof typeof TICKET_OF} */ (a.code)] === t && failures.has(a.code)).map((/** @type {any} */ a) => a.code).join(' ') || 'none'}`);
  console.log(`  NOTE  ${expected} expected failure(s) in entries not yet ported, by ticket: ${byTicket.join('; ')}`);
  const unmapped = seen.filter((/** @type {any} */ a) => TICKET_OF[/** @type {keyof typeof TICKET_OF} */ (a.code)] === undefined).map((/** @type {any} */ a) => a.code);
  verdict(unmapped.length === 0, `every three.js entry has the ticket that ports it (D14)${unmapped.length ? `; none for ${unmapped.join(', ')}` : ''}`);
  verdict(real === 0, `no failure outside the entries still expected to fail${real ? ` (${real} real)` : ''}`);
}
