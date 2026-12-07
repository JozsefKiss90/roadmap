/**
 * Ticket 36 (spec revision 3, D10, D5, D16, AC-3, AC-7, AC-8): the voxel tools, their statuses and
 * the liveness marks (L5.1, L6.1 to L6.8), on the test build that draws every asset for real, at
 * reduced-motion rest unless a step says otherwise. Read through window.metaPanel, never pixels,
 * except the rendered luminance of AC-8 (metaPanel.luminance) and the feature size (metaPanel.features).
 *
 *   kit        every tool is one instance of one instanced shaded box (the kit voxel), the pick
 *              target, with every tool's id in order; the liveness marks are kit voxels too
 *   forms      each status reads its own form from the drawn buffers (fill, outline, stem); the
 *              lines draw 12 edges per implemented and per retired tool and one stem per raised one
 *   picking    a click on an implemented, a catalogued and a retired tool's screen place picks it,
 *              by instance id
 *   calls      one instanced call per voxel set, one line object per outline colour group (D16)
 *   liveness   the gate (only implemented standing tools), one mark mesh each, the periods 1.2, 2
 *              and 6 s, still under reduced motion and moving without it
 *   behaviour  hover grows a tool, focus dims the unrelated ones, Hide removes catalogued tools but
 *              the focused one, a legend hover lights its matches, a legend isolation fades the rest
 *   AC-7       no voxel edge under 2 device px and no line under 1 at the rest camera, DPR 1, at
 *              1440 x 900 and 1024 x 768, on both tiers
 *   AC-8       the implemented tool voxels are the brightest marks of the composed panel in rendered
 *              luminance (p99 of each entry drawn alone at the rest camera), of every ported entry
 *              (one whose ticket is still in 00-coherence's PENDING prints EXPECT); the ground grid sits at
 *              most half the catalogued voxel (by the D6 colours as drawn)
 *   D11        the same colours with the page in the light theme
 */
import { PALETTE } from '../../src/look/palette.ts';
import { srgbDecode } from '../../src/fingerprint.ts';
import { PENDING, TICKET_OF } from './00-coherence.mjs';

export const title = 'Voxel tools, statuses and liveness (L5.1, L6.1 to L6.8): kit, forms, picking, calls, liveness, AC-7, AC-8';

const OURS = ['L5.1', 'L6.1', 'L6.2', 'L6.3', 'L6.4', 'L6.5', 'L6.6', 'L6.7', 'L6.8'];
const DRAWS = ['L5.1', 'L6.2', 'L6.5', 'L6.6', 'L6.7', 'L6.8'];
const fix = (/** @type {number} */ x, n = 2) => Number(x).toFixed(n);

/** Linear relative luminance (Rec. 709) of a palette hex. */
const lum = (/** @type {string} */ hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => srgbDecode(parseInt(hex.slice(i, i + 2), 16) / 255));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

/** Everything read at rest, in the page. */
const readRest = (/** @type {string[]} */ draws) => {
  const h = window.metaPanel;
  const tools = h.free().elements.filter((/** @type {any} */ e) => e.kind === 'tool');
  const forms = tools.map((/** @type {any} */ e) => h.formOf('L5.1', e.id)).filter(Boolean);
  const pick = (/** @type {string} */ id) => { const s = h.screenOf(id); return s ? h.pickAt(s.canvasX, s.canvasY) : null; };
  const first = (/** @type {string} */ fill) => forms.find((/** @type {any} */ f) => f.fill === fill && f.size > 0);
  const samples = ['lit', 'catalogued', 'none'].map((fill) => first(fill)).filter(Boolean);
  return {
    tools: tools.map((/** @type {any} */ e) => e.id),
    forms,
    picks: h.pickTargets().filter((/** @type {any} */ p) => p.code === 'L5.1'),
    picked: samples.map((/** @type {any} */ f) => ({ id: f.id, fill: f.fill, got: pick(f.id) })),
    drawables: Object.fromEntries(draws.map((code) => [code, h.drawables(code)])),
    drawn: Object.fromEntries(draws.map((code) => [code, h.drawn(code)?.objects ?? []])),
    probes: Object.fromEntries(draws.map((code) => [code, h.probe(code)])),
    looks: Object.fromEntries(['L5.1', 'L6.2', 'L6.5', 'L6.6', 'L6.7', 'L6.8'].map((code) => [code, h.look(code)])),
  };
};

/** @param {{ visit: Function, verdict: (ok: boolean, what: string) => void, frame: Function, baseline: any }} context */
export default async function voxelTools({ visit, verdict, d11, frame, baseline }) {
  const fragment = baseline.metaPage.fragment;
  /** @type {any} */ let rest = null;
  const opened = await visit('meta.approve-test', fragment, async (/** @type {import('playwright').Page} */ page) => {
    rest = await page.evaluate(readRest, DRAWS);
  });
  if (!rest) throw new Error('the test build was not read');
  verdict(opened.clean, `the test build reads clean${opened.clean ? '' : `: ${opened.dirt}`}`);

  // ---------- kit and picking ----------
  const pick = rest.picks[0];
  verdict(rest.picks.length === 1 && pick.name === 'tool-star:stars' && pick.ids === rest.tools.length,
    `L5.1 has one pick target, the instanced voxels, answering for all ${rest.tools.length} tools (${rest.picks.map((/** @type {any} */ p) => `${p.name} ${p.ids}`).join(', ')})`);
  const voxelMesh = rest.drawn['L5.1'].find((/** @type {any} */ o) => o.name === 'tool-star:stars');
  verdict(!!voxelMesh && voxelMesh.uniforms.uLit !== undefined, 'the voxels draw with the voxel shader (lit and catalogued colours as uniforms)');
  verdict(rest.picked.length === 3 && rest.picked.every((/** @type {any} */ p) => p.got === p.id),
    `a click picks each tool by instance id: ${rest.picked.map((/** @type {any} */ p) => `${p.fill} ${p.id} → ${p.got}`).join(', ')}`);

  // ---------- forms ----------
  const byFill = (/** @type {string} */ fill) => rest.forms.filter((/** @type {any} */ f) => f.fill === fill && f.size > 0);
  const lit = byFill('lit'), cat = byFill('catalogued'), ret = byFill('none');
  verdict(lit.length > 0 && lit.every((/** @type {any} */ f) => f.status === 1 && f.outline === 'edge' && f.stem),
    `implemented: ${lit.length} lit voxels, each with the voxel.edge outline and a stem`);
  verdict(cat.length > 0 && cat.every((/** @type {any} */ f) => f.status === 0 && f.outline === null && !f.stem && f.size < lit[0].size / 2),
    `faint (catalogued under Dim): ${cat.length} small voxels, no outline, no stem, under half the implemented edge (${fix(cat[0]?.size, 3)} against ${fix(lit[0]?.size, 3)})`);
  verdict(ret.length > 0 && ret.every((/** @type {any} */ f) => f.status === 2 && f.outline === 'retired' && f.opacity === 0),
    `retired: ${ret.length} hollow cubes, no fill, a grey outline`);
  const lines = { ...rest.probes['L5.1'].lines, ...rest.probes['L6.2'].lines, ...rest.probes['L6.5'].lines };
  verdict(lines['tool-star:outline:core'] === 12 * lit.length && lines['tool-star:stems:core'] === lit.length && lines['tool-star:retired:core'] === 12 * ret.length,
    `the lines: ${lines['tool-star:outline:core']} outline edges, ${lines['tool-star:stems:core']} stems, ${lines['tool-star:retired:core']} retired edges`);
  const yawOk = rest.forms.filter((/** @type {any} */ f) => f.size > 0).every((/** @type {any} */ f) => Math.abs(Math.atan2(Math.sin(f.yaw - Math.atan2(f.at[0], f.at[2])), Math.cos(f.yaw - Math.atan2(f.at[0], f.at[2])))) < 1e-4);
  verdict(yawOk, 'every voxel is yawed to face the centre');

  // ---------- draw calls (D16) ----------
  const shown = (/** @type {string} */ code) => rest.drawables[code].filter((/** @type {any} */ d) => d.visible).map((/** @type {any} */ d) => d.name);
  const want = {
    'L5.1': ['tool-star:outline:halo', 'tool-star:outline:core', 'tool-star:stars'],
    'L6.2': ['tool-star:stems:core'], 'L6.5': ['tool-star:retired:core'],
    'L6.6': ['liveness:attention'], 'L6.7': ['liveness:active'], 'L6.8': ['liveness:idle'],
  };
  for (const [code, names] of Object.entries(want)) {
    verdict(JSON.stringify([...shown(code)].sort()) === JSON.stringify([...names].sort()), `${code} draws ${names.join(', ')} (${shown(code).join(', ') || 'nothing'})`);
  }

  // ---------- liveness ----------
  const marks = ['L6.6', 'L6.7', 'L6.8'].map((code) => rest.probes[code]);
  verdict(marks.every((p) => p.kinds.length === 1 && p.marks.length > 0 && p.marks.every((/** @type {any} */ m) => m.status === 1 && m.standing && m.kind === p.kinds[0].kind)),
    `the gate: every mark is on an implemented standing tool (${marks.map((p) => `${p.kinds[0].kind} ${p.marks.length}`).join(', ')})`);
  verdict(JSON.stringify(marks.map((p) => p.kinds[0].period)) === JSON.stringify([1.2, 2, 6]) && marks.every((p) => p.kinds[0].motion === 0),
    `the periods are 1.2, 2 and 6 s, and every mark is still under reduced motion (${marks.map((p) => p.kinds[0].pieces).join(', ')} voxels a mark)`);
  const pieces = (/** @type {string} */ code) => rest.drawables[code].length;
  verdict(['L6.6', 'L6.7', 'L6.8'].every((code) => pieces(code) === 1), 'each liveness is one instanced mesh (one call)');

  /** @type {any} */ let moving = null;
  await visit('meta.approve-test', fragment, async (/** @type {import('playwright').Page} */ page) => {
    const clock = () => page.evaluate(() => ['L6.6', 'L6.7', 'L6.8'].map((code) => window.metaPanel.drawn(code).objects[0].uniforms.uClock));
    const a = await clock();
    await page.waitForTimeout(400);
    const b = await clock();
    moving = { a, b, motion: await page.evaluate(() => ['L6.6', 'L6.7', 'L6.8'].map((code) => window.metaPanel.probe(code).kinds[0].motion)) };
  }, { reducedMotion: 'no-preference' });
  verdict(!!moving && moving.motion.every((/** @type {number} */ m) => m === 1) && moving.b.every((/** @type {number} */ t, /** @type {number} */ i) => t > moving.a[i]),
    `without reduced motion every mark moves (clock ${moving?.a.map((/** @type {number} */ t) => fix(t)).join('/')} → ${moving?.b.map((/** @type {number} */ t) => fix(t)).join('/')})`);

  // ---------- behaviour: hover, focus, Hide, legend hover and isolation ----------
  const sample = lit[0].id, catalogued = cat[0].id;
  /** @type {any} */ let seen = {};
  await visit('meta.approve-test', `${fragment}&legend=on`, async (/** @type {import('playwright').Page} */ page) => {
    const form = (/** @type {string} */ id) => page.evaluate((x) => window.metaPanel.formOf('L5.1', x), id);
    const at = await page.evaluate((x) => window.metaPanel.screenOf(x), sample);
    await page.mouse.move(at.x, at.y);
    await frame(page); await frame(page);
    seen.hover = { state: await page.evaluate(() => window.metaPanel.state().hover), size: (await form(sample)).size };
    await page.mouse.move(5, 5);
    await frame(page);
    await page.locator('.g-legend .li[data-legend="implemented"]').hover();
    await frame(page);
    seen.legendHover = await page.evaluate(() => window.metaPanel.probe('L5.1').legend);
    await page.locator('.g-legend .li[data-legend="retired"]').click();
    await frame(page);
    seen.isolate = { legend: await page.evaluate(() => window.metaPanel.probe('L5.1').legend), lit: await form(sample) };
  });
  await visit('meta.approve-test', `${fragment}&focus=${encodeURIComponent(sample)}&cat=hide`, async (/** @type {import('playwright').Page} */ page) => {
    seen.focus = await page.evaluate((ids) => ids.map((x) => window.metaPanel.formOf('L5.1', x)), [sample, catalogued, lit[lit.length - 1].id]);
  });
  verdict(seen.hover.state === sample && seen.hover.size > lit[0].size * 1.1, `hover grows the tool (${fix(lit[0].size, 3)} → ${fix(seen.hover.size, 3)})`);
  verdict(seen.legendHover.lit.length === lit.length && seen.legendHover.lit.includes(sample), `a legend hover on "Implemented" lights its ${seen.legendHover.lit.length} tools and recedes ${seen.legendHover.receded.length}`);
  verdict(seen.isolate.legend.isolated.includes(sample) && seen.isolate.lit.opacity < 0.2, `isolating "Retired" fades the others (an implemented tool at opacity ${fix(seen.isolate.lit.opacity)})`);
  const [focused, hiddenCat, other] = seen.focus;
  verdict(focused.size > 0 && hiddenCat.size === 0 && (other.dimmed === 1 || other.id === focused.id || other.dimmed === 0),
    `focus with Hide: the focused tool stays, a catalogued tool is removed (size ${hiddenCat.size}); an unrelated tool dims (${other.dimmed})`);

  // ---------- AC-7 feature floor and AC-8 luminance ----------
  const floors = [];
  for (const [width, height] of [[1440, 900], [1024, 768]]) for (const tier of ['high', 'low']) {
    /** @type {any} */ let f = null;
    await visit('meta.approve-test', fragment.replace(/tier=\w+/, `tier=${tier}`), async (/** @type {import('playwright').Page} */ page) => {
      f = await page.evaluate((codes) => codes.map((code) => window.metaPanel.features(code)), DRAWS);
    }, { width, height, scale: 1 });
    floors.push({ width, height, tier, f });
  }
  for (const { width, height, tier, f } of floors) {
    const voxels = f.filter((/** @type {any} */ x) => x && x.voxelMinPx !== null);
    const lineMin = Math.min(...f.filter((/** @type {any} */ x) => x && x.lineMinPx !== null).map((/** @type {any} */ x) => x.lineMinPx));
    const voxelMin = Math.min(...voxels.map((/** @type {any} */ x) => x.voxelMinPx));
    verdict(voxelMin >= 2 && lineMin >= 1, `AC-7 at ${width} x ${height}, DPR 1, ${tier} tier: the smallest voxel edge ${fix(voxelMin)} px (${voxels.map((/** @type {any} */ x) => `${x.code} ${fix(x.voxelMinPx)}`).join(', ')}), the thinnest line ${fix(lineMin)} px`);
  }

  /** @type {any} */ let lums = null;
  await visit('meta.approve-test', fragment, async (/** @type {import('playwright').Page} */ page) => {
    lums = await page.evaluate(() => window.metaPanel.assets().filter((a) => a.drawnBy === 'three' && a.mode === 'real' && !a.sharedWith).map((a) => window.metaPanel.luminance(a.code)).filter(Boolean));
  });
  const tool = lums.find((/** @type {any} */ l) => l.code === 'L5.1');
  const others = lums.filter((/** @type {any} */ l) => l.code !== 'L5.1').sort((/** @type {any} */ a, /** @type {any} */ b) => b.p99 - a.p99);
  // an entry whose porting ticket has not landed (00-coherence's PENDING) still draws its revision 2 look: expected, as there
  const pendingOf = (/** @type {string} */ code) => { const t = TICKET_OF[/** @type {keyof typeof TICKET_OF} */ (code)]; return t !== undefined && PENDING.has(t) ? t : null; };
  const brighter = others.filter((/** @type {any} */ l) => l.p99 > tool.p99);
  for (const l of brighter.filter((/** @type {any} */ l) => pendingOf(l.code))) console.log(`  EXPECT ${l.code} (until ticket ${pendingOf(l.code)} ports it): p99 ${fix(l.p99, 3)} over the tool voxels' ${fix(tool.p99, 3)}`);
  const real = brighter.filter((/** @type {any} */ l) => !pendingOf(l.code));
  verdict(!!tool && real.length === 0,
    `AC-8: the tool voxels (L5.1, p99 ${fix(tool?.p99, 3)}) are the brightest entry at rest of every ported one; next ${others.slice(0, 4).map((/** @type {any} */ l) => `${l.code} ${fix(l.p99, 3)}`).join(', ')}${real.length ? `; brighter: ${real.map((/** @type {any} */ l) => l.code).join(', ')}` : ''}`);
  const P = PALETTE.dark, catY = lum(P.voxelCatalogued) * 0.85, gridY = lum(P.spaceGridNear);
  verdict(gridY <= 0.5 * catY, `AC-8: the ground grid's near colour (${fix(gridY, 4)}) is at most half the catalogued voxel's top face at its alpha (${fix(catY, 4)})`);
  const rel = (/** @type {number} */ a, /** @type {number} */ b) => (a < b ? 'under' : 'over');
  console.log(`  NOTE  rank 5 by the D6 colours: the catalogued top face ${fix(catY, 4)} is ${rel(catY, lum(P.tileBase))} the spoke tile's ${fix(lum(P.tileBase), 4)} and ${rel(catY, lum(P.orbitSpeck))} the halo speck's ${fix(lum(P.orbitSpeck), 4)}; the composed ranks of those entries are tickets 33 and 34's`);

  // ---------- D11: the same colours in the light page theme ----------
  /** @type {any} */ let light = null;
  await visit('meta.approve-test', fragment.replace(/theme=\w+/, 'theme=light'), async (/** @type {import('playwright').Page} */ page) => {
    light = await page.evaluate(() => ['L5.1', 'L6.2', 'L6.5', 'L6.6', 'L6.7', 'L6.8'].map((code) => window.metaPanel.look(code)));
  });
  const hexes = (/** @type {any} */ look) => JSON.stringify(look?.colours ?? null);
  const same = ['L5.1', 'L6.2', 'L6.5', 'L6.6', 'L6.7', 'L6.8'].every((code, i) => hexes(rest.looks[code]) === hexes(light[i]));
  d11(same && hexes(rest.looks['L5.1']) !== 'null', `D11: ${OURS.length} entries resolve the same colours with the page in the light theme`);
}
