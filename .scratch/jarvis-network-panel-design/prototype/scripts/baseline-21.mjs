/**
 * Ticket 21 (redesign spec D17, step 1): records the baseline of the redesign, the look and the cost
 * of the panel before any of it changes, in captures/redesign-21/baseline.json. Measured facts only,
 * read through the test hooks (window.assetPage, window.metaPanel) under reduced motion, at rest,
 * with the mock data:
 *
 *   meta        the base commit, the date given, the versions, the WebGL renderer the numbers come from
 *   registry    the 47 entries: [code, id, name, layer, drawnBy, version, status]
 *   assetPages  each three.js asset alone on its own page (first state, first view, 720 x 720): its
 *               geometry fingerprint, the geometries and textures it adds over the page's own, and for
 *               every declared state its draw calls and fingerprint
 *   metaPage    the test build that draws every asset for real (viewport 1440 x 900, the 808 x 640
 *               region, dark theme, high tier): per three.js asset its fingerprint, materials(), the
 *               uniforms of drawn() and measure(); totals() on the high and the low tier; every
 *               object on the bloom layer by asset; the effects' settings
 *   stability   the fingerprints read again on a second fresh load, at device pixel ratio 2, on the
 *               low tier and in the light theme
 *   varies      every asset whose hash or placement differs in one of those, with the reason. The
 *               script proves a reason from what it measured (MAY_VARY below); a difference it cannot
 *               explain stops it, and nothing is written
 *   probes      that reading changed nothing: every hook fact was the same before the probes, after
 *               them and two frames later, and totals() gave the same twice, on every page read
 *
 * The file describes the look at the base commit. So the script refuses to write it when a drawing
 * source differs from that commit, other than the measurement seam itself; --force records anyway and
 * lists the files in meta.changedSinceBase. With the same sources and the same --date it writes the
 * same file, byte for byte.
 *
 * Usage, from the prototype folder: node scripts/baseline-21.mjs --date YYYY-MM-DD [--no-build] [--force]
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';
import { FINGERPRINT_SCHEME, geometryFingerprint } from '../src/fingerprint.ts';
import { look } from '../src/look/index.ts';
import { REGISTRY } from '../src/registry.ts';
import { allIds } from './ids-21.mjs';
import { LAYOUT_WIDTH, launchBrowser, openAsset, prototypeDir, REGION_SIZE } from './page.mjs';

/** The commit the redesign starts from: what the baseline describes. */
const BASE = '1f008393cd3d452f64b12c8a1997dc0de4fe71cf';
/** What decides how the pages draw. */
const DRAWING = ['src', 'pages', 'vite.config.ts', 'package.json', 'package-lock.json'];
/** The measurement seam: the files that differ from the base while the pages still draw as the base does. */
const SEAM = ['src/fingerprint.ts', 'src/meta/hook.ts', 'src/asset-pages/hook.ts', 'src/asset-pages/AssetPage.tsx'];
const OUT = path.join(prototypeDir, 'captures', 'redesign-21', 'baseline.json');
const ASSET_PAGE = [720, 720];
const VIEWPORT = [1440, 900];
/** The reading the baseline records, and the four it is compared with. A key is what a `varies` entry names in `across`. */
const REFERENCE = { fragment: 'state=mock&theme=dark&tier=high', scale: 1 };
const VARIANTS = {
  load: { what: 'a second fresh page load', fragment: REFERENCE.fragment, scale: 1 },
  dpr: { what: 'device pixel ratio 2', fragment: REFERENCE.fragment, scale: 2 },
  tier: { what: 'the low tier', fragment: 'state=mock&theme=dark&tier=low', scale: 1 },
  theme: { what: 'the light theme', fragment: 'state=mock&theme=light&tier=high', scale: 1 },
};
const FIELDS = ['hash', 'placement', 'frame'];

const sorted = (/** @type {string[]} */ names) => [...new Set(names)].sort();
const same = (/** @type {string[]} */ a, /** @type {string[]} */ b) => a.length === b.length && a.every((each, i) => each === b[i]);
/** The drawables of an asset that are not drawn now. */
const notDrawn = (asset) => sorted(asset.materials.filter((material) => !material.visible).map((material) => material.name));
/** The parts of an asset whose place differs between two readings. */
const movedParts = (a, b) => sorted(a.fingerprint.parts.filter((part, i) => part.place !== b.fingerprint.parts[i]?.place).map((part) => part.name));

/** The place (fingerprint rule 6) of a part that sits at the identity under its asset's group. */
const AT_IDENTITY = geometryFingerprint(new THREE.Group().add(new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(3), 3))))).parts[0].place;

/**
 * What may differ between two readings of the page, by asset and field. A difference is accepted
 * only when the entry's proof holds for the two readings; it returns the evidence, or null.
 */
const MAY_VARY = [
  {
    code: 'L0.2',
    field: 'placement',
    reason: 'A star shell is turned when it is drawn (onBeforeRender): it follows the camera\'s rotation by its own share (far 0.4, mid 0.2, near 0), which is the parallax. '
      + 'A shell that is not drawn keeps the rotation it was built with, the identity. The low tier draws the far shell only (look.effects.low.starShells = 1), so there the mid shell has not turned; '
      + 'the near shell follows by 0 and sits at the identity drawn or not. For the same reason the placement follows the camera: every reading here is at the camera\'s rest position.',
    // every part that moved is one the other reading does not draw, each part it does not draw sits at the identity, and the reference draws them all
    proof(reference, other) {
      const moved = movedParts(reference, other), idle = notDrawn(other);
      const asBuilt = other.fingerprint.parts.filter((part) => idle.includes(part.name)).every((part) => part.place === AT_IDENTITY);
      return moved.length > 0 && moved.every((name) => idle.includes(name)) && asBuilt && notDrawn(reference).length === 0
        ? { partsWithAnotherPlace: moved, partsNotDrawn: idle, placeOfPartsNotDrawn: 'the identity' }
        : null;
    },
  },
];

// ---------- arguments ----------
const argv = process.argv.slice(2);
function stop(/** @type {string} */ message) {
  console.error(`baseline-21: ${message}`);
  process.exit(1);
}
const date = argv.includes('--date') ? argv[argv.indexOf('--date') + 1] : '';
if (!/^\d{4}-\d{2}-\d{2}$/.test(date ?? '')) stop('give the date of the recording: --date YYYY-MM-DD');
if (LAYOUT_WIDTH) stop('META_LAYOUT is set. The baseline is recorded on the meta prototype\'s own page: unset it.');

// ---------- the base commit ----------
const git = (/** @type {string[]} */ ...args) => execFileSync('git', args, { cwd: prototypeDir, encoding: 'utf8' }).split(/\r?\n/).filter(Boolean);
let changed = [];
try {
  changed = sorted([...git('diff', '--name-only', '--relative', BASE, '--', ...DRAWING), ...git('ls-files', '--others', '--exclude-standard', '--', ...DRAWING)])
    .filter((file) => !SEAM.includes(file) && !file.endsWith('.test.ts'));
} catch (error) {
  stop(`cannot compare the sources with the base commit ${BASE}: ${error instanceof Error ? error.message.split(/\r?\n/)[0] : error}`);
}
if (changed.length > 0 && !argv.includes('--force')) {
  stop(`the drawing sources differ from the base commit ${BASE.slice(0, 7)}, so what would be recorded is not the baseline:\n  ${changed.join('\n  ')}\n`
    + 'Record at the base commit, or pass --force to record this state (the file then lists these files).');
}

// ---------- build ----------
const ids = allIds();
if (!argv.includes('--no-build')) {
  execFileSync(process.execPath, ['scripts/build.mjs'], { cwd: prototypeDir, stdio: 'inherit' });
  execFileSync(process.execPath, ['scripts/build-meta.mjs', '--approve', ids.join(',')], { cwd: prototypeDir, stdio: 'inherit' });
}

// ---------- reading the pages ----------
const frame = (page) => page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve(null)))));
const round = (/** @type {number} */ value) => Math.round(value * 1e6) / 1e6;
const versionOf = (/** @type {string} */ name) => JSON.parse(readFileSync(path.join(prototypeDir, 'node_modules', name, 'package.json'), 'utf8')).version;

/** Runs `work` over `items`, `size` at a time, and keeps the order. */
async function pool(items, size, work) {
  const results = new Array(items.length);
  let next = 0;
  await Promise.all(Array.from({ length: size }, async () => {
    while (next < items.length) {
      const at = next;
      next += 1;
      results[at] = await work(items[at]);
    }
  }));
  return results;
}

/** In an asset page: the asset once two fingerprints a drawn frame apart agree, with what the page counts. */
const assetAtRest = async () => {
  const a = window.assetPage;
  const twoFrames = () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve(null))));
  let print = a.fingerprint(), rest = false;
  for (let i = 0; i < 40 && print && !rest; i += 1) {
    await twoFrames();
    const again = a.fingerprint();
    rest = again.hash === print.hash && again.placement === print.placement && again.frame === print.frame;
    print = again;
  }
  const own = a.baseline(), now = a.memory();
  return {
    rest, settings: a.current(), print, calls: a.drawCalls(),
    added: { geometries: now.geometries - own.geometries, textures: now.textures - own.textures },
    look: a.look(), reports: a.probe() !== null, materials: a.materials()?.length ?? 0,
  };
};

/**
 * In the meta page, at rest: everything the baseline reads of it, and whether reading changed anything.
 * The facts compared are all the hook gives of the page and of each asset; they hold the frame count
 * and the frame-time samples, so a frame the probes had made the page draw would show.
 */
const readMeta = async () => {
  const h = window.metaPanel;
  const twoFrames = () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve(null))));
  const codes = h.assets().filter((a) => a.drawnBy === 'three').map((a) => a.code);
  const facts = () => JSON.stringify({
    state: h.state(), motion: h.motion(), effects: h.effects(), assets: h.assets(),
    per: codes.map((code) => [h.drawables(code), h.drawn(code), h.fingerprint(code), h.materials(code)]),
  });
  const before = facts();
  const totals = h.totals();
  const whole = h.measure();
  const measured = Object.fromEntries(codes.map((code) => [code, h.measure(code)]));
  const looks = Object.fromEntries(codes.map((code) => [code, h.look(code)]));
  const again = h.totals();
  const after = facts();
  await twoFrames();
  const later = facts();
  const region = document.querySelector('[data-region=centre]').getBoundingClientRect();
  const canvas = document.querySelector('[data-region=centre] canvas');
  const gl = canvas.getContext('webgl2');
  const names = gl.getExtension('WEBGL_debug_renderer_info');
  const state = h.state(), fx = h.effects();
  return {
    conditions: { state: state.state, theme: state.theme, tier: fx.tier, tierFrom: fx.source, dpr: window.devicePixelRatio, reducedMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches },
    webgl: { renderer: gl.getParameter(names ? names.UNMASKED_RENDERER_WEBGL : gl.RENDERER), vendor: gl.getParameter(names ? names.UNMASKED_VENDOR_WEBGL : gl.VENDOR), version: gl.getParameter(gl.VERSION) },
    region: [region.width, region.height],
    canvas: [canvas.width, canvas.height],
    camera: state.camera,
    assets: h.assets(),
    effects: fx,
    totals,
    whole,
    readOnly: before === after && after === later,
    repeatable: JSON.stringify(totals) === JSON.stringify(again),
    per: Object.fromEntries(codes.map((code) => [code, {
      fingerprint: h.fingerprint(code),
      materials: h.materials(code),
      uniforms: (h.drawn(code)?.objects ?? []).map((object) => ({ name: object.name, uniforms: object.uniforms })),
      measure: measured[code],
      look: looks[code],
    }])),
  };
};

const browser = await launchBrowser();
const three = REGISTRY.filter((record) => record.drawnBy === 'three');
/** @type {string[]} */
const problems = [];
let baseline;
try {
  async function onAssetPage(/** @type {string} */ id, /** @type {string} */ fragment) {
    const opened = await openAsset(browser, id, { fragment, width: ASSET_PAGE[0], height: ASSET_PAGE[1], reducedMotion: 'reduce' });
    try {
      await opened.page.waitForFunction(() => window.assetPage?.ready(), null, { timeout: 30_000 });
      await frame(opened.page);
      const seen = await opened.page.evaluate(assetAtRest);
      if (opened.errors.length > 0 || opened.requests.length > 0) throw new Error(`${id} #${fragment}: ${[...opened.errors, ...opened.requests].join(' | ').slice(0, 300)}`);
      if (!seen.print || !seen.rest) throw new Error(`${id} #${fragment}: ${seen.print ? 'the asset does not come to rest under reduced motion' : 'no asset is mounted'}`);
      return seen;
    } finally {
      await opened.context.close();
    }
  }
  async function onMetaPage(/** @type {{ fragment: string, scale: number }} */ { fragment, scale }) {
    const opened = await openAsset(browser, 'meta.approve-test', { fragment, width: VIEWPORT[0], height: VIEWPORT[1], scale, reducedMotion: 'reduce' });
    try {
      await opened.page.waitForFunction(() => window.metaPanel?.ready && window.metaPanel.atRest(), null, { timeout: 30_000 });
      await frame(opened.page);
      const seen = await opened.page.evaluate(readMeta);
      if (opened.errors.length > 0 || opened.requests.length > 0) throw new Error(`meta.approve-test #${fragment}: ${[...opened.errors, ...opened.requests].join(' | ').slice(0, 300)}`);
      const asked = new URLSearchParams(fragment);
      const { conditions } = seen;
      if (conditions.theme !== asked.get('theme') || conditions.tier !== asked.get('tier') || conditions.dpr !== scale || !conditions.reducedMotion || conditions.state !== asked.get('state')) {
        throw new Error(`meta.approve-test #${fragment} at DPR ${scale} is not in the state asked for: ${JSON.stringify(conditions)}`);
      }
      return seen;
    } finally {
      await opened.context.close();
    }
  }

  // ---------- each asset alone on its page ----------
  console.log(`Asset pages: ${three.length} three.js assets, ${three.reduce((n, record) => n + record.states.length, 0)} declared states, ${ASSET_PAGE.join(' x ')}`);
  const pages = await pool(three, 4, async (record) => {
    const first = await onAssetPage(record.id, `state=${record.states[0].name}&view=${record.views[0].name}`);
    const states = {};
    for (const state of record.states) {
      const seen = await onAssetPage(record.id, `state=${state.name}&view=${record.views[0].name}`);
      if (seen.settings.state !== state.name) problems.push(`${record.code}: the page opened state "${seen.settings.state}" for "${state.name}"`);
      states[state.name] = { calls: seen.calls, hash: seen.print.hash, placement: seen.print.placement };
    }
    // the first state was opened twice, on two fresh pages: the same asset must have been read
    const repeat = states[record.states[0].name];
    if (repeat.hash !== first.print.hash || repeat.placement !== first.print.placement || repeat.calls !== first.calls) problems.push(`${record.code}: two fresh loads of its page in state "${record.states[0].name}" differ`);
    const { hash, placement, frame: placed, parts, secondPasses } = first.print;
    return [record.code, {
      id: record.id,
      page: { state: first.settings.state, view: first.settings.view, theme: first.settings.theme, tier: first.settings.tier },
      fingerprint: { hash, placement, frame: placed, parts, secondPasses },
      added: first.added,
      materials: first.materials,
      reportsLook: first.look !== null,
      states,
    }];
  });

  // ---------- the composition ----------
  console.log(`Meta page: the test build with every asset drawn for real, ${VIEWPORT.join(' x ')}, #${REFERENCE.fragment}`);
  const reference = await onMetaPage(REFERENCE);
  const codes = Object.keys(reference.per);
  const standIns = reference.assets.filter((a) => a.drawnBy === 'three' && a.mode !== 'real').map((a) => a.code);
  if (standIns.length > 0) problems.push(`the test build draws stand-ins for ${standIns.join(', ')}: build it with every id (run without --no-build)`);
  if (!same(codes, three.map((record) => record.code))) problems.push(`the page composes ${codes.length} three.js assets, the registry has ${three.length}`);
  const registered = (a) => { const record = REGISTRY.find((each) => each.code === a.code); return record && record.id === a.id && record.drawnBy === a.drawnBy && record.status === a.status && record.version === a.version; };
  if (reference.assets.length !== REGISTRY.length || !reference.assets.every(registered)) problems.push('the page\'s assets() does not agree with the registry');
  if (reference.region[0] !== REGION_SIZE[0] || reference.region[1] !== REGION_SIZE[1]) problems.push(`the panel region is ${reference.region.join(' x ')}, not ${REGION_SIZE.join(' x ')}`);

  /** @type {Record<string, any>} */
  const readings = {};
  for (const [key, variant] of Object.entries(VARIANTS)) readings[key] = await onMetaPage(variant);
  for (const [key, seen] of Object.entries({ reference, ...readings })) {
    if (!seen.readOnly) problems.push(`${key}: the probes changed what the hook reports of the page`);
    if (!seen.repeatable) problems.push(`${key}: totals() gave two different answers at rest`);
  }

  // ---------- what varies, and why ----------
  /** @type {Record<string, any>} */
  const stability = {};
  /** @type {Map<string, any>} */
  const varying = new Map();
  for (const [key, variant] of Object.entries(VARIANTS)) {
    const differs = Object.fromEntries(FIELDS.map((field) => [field, codes.filter((code) => reference.per[code].fingerprint[field] !== readings[key].per[code].fingerprint[field])]));
    stability[key] = { what: variant.what, fragment: variant.fragment, dpr: variant.scale, ...Object.fromEntries(FIELDS.map((field) => [field, differs[field].length === 0 ? 'identical' : `differs: ${differs[field].join(', ')}`])) };
    for (const field of FIELDS) {
      for (const code of differs[field]) {
        const rule = MAY_VARY.find((each) => each.code === code && each.field === field);
        const evidence = rule?.proof(reference.per[code], readings[key].per[code]) ?? null;
        if (!rule || !evidence) {
          problems.push(`${code}: its ${field} differs on ${variant.what}, and ${rule ? 'the reason given for it does not hold for what was measured' : 'no reason is known'}`
            + ` (parts with another place: ${movedParts(reference.per[code], readings[key].per[code]).join(', ') || 'none'}; not drawn there: ${notDrawn(readings[key].per[code]).join(', ') || 'none'})`);
          continue;
        }
        const entry = varying.get(`${code} ${field}`) ?? { code, id: REGISTRY.find((record) => record.code === code)?.id, field, across: [], reason: rule.reason, measured: {} };
        entry.across.push(key);
        entry.measured[key] = evidence;
        varying.set(`${code} ${field}`, entry);
      }
    }
  }

  // ---------- the file ----------
  const { frames: _samples, received: _tiers, ...shown } = reference.effects;
  const { members, ...bloom } = shown.bloom;
  const onLayer = {}, drawn = {};
  for (const code of codes) {
    const names = sorted(reference.per[code].materials.filter((material) => material.onBloomLayer).map((material) => material.name));
    if (names.length > 0) onLayer[code] = names;
  }
  for (const member of members) (drawn[member.code ?? '?'] ??= []).push(member.name);
  const luminance = (m) => (m ? { ...m, max: round(m.max), p99: round(m.p99), mean: round(m.mean), coverage: round(m.coverage) } : m);
  baseline = {
    ticket: 21,
    what: 'The baseline of the JARVIS network panel redesign (spec D17, step 1): the registry, the geometry fingerprints, the materials, the luminance and the render cost at the base commit. Written by scripts/baseline-21.mjs; read by scripts/check-meta-21.mjs.',
    meta: {
      baseCommit: BASE,
      changedSinceBase: changed,
      date,
      conditions: 'reduced motion, at rest, the mock data (state=mock)',
      node: process.version,
      three: versionOf('three'),
      postprocessing: versionOf('postprocessing'),
      playwright: versionOf('playwright'),
      browser: `${browser.browserType().name()} ${browser.version()}`,
      webgl: reference.webgl,
      fingerprint: FINGERPRINT_SCHEME,
    },
    registry: REGISTRY.map((record) => [record.code, record.id, record.name, record.layer, record.drawnBy, record.version, record.status]),
    assetPages: {
      what: 'Each three.js asset alone on its page, first state and first view. added: geometries and textures over the page\'s own (assetPage.memory() less baseline()). states: draw calls (assetPage.drawCalls()) and fingerprint of every declared state, each on a fresh page.',
      viewport: ASSET_PAGE,
      assets: Object.fromEntries(pages),
    },
    metaPage: {
      what: 'The test-only build that draws every asset for real, whatever its approval (node scripts/build-meta.mjs --approve <every id with a version>). measure: linear relative luminance as displayed, over black, of the asset drawn alone, before bloom and the grade (metaPanel.measure).',
      viewport: VIEWPORT,
      region: reference.region,
      canvas: reference.canvas,
      fragment: REFERENCE.fragment,
      conditions: reference.conditions,
      camera: reference.camera,
      assets: Object.fromEntries(codes.map((code) => {
        const { fingerprint, materials, uniforms, measure, look: report } = reference.per[code];
        return [code, { fingerprint, materials, uniforms, measure: luminance(measure), look: report }];
      })),
      totals: { what: 'metaPanel.totals(): one plain render of the scene at rest, without the composer\'s own passes', high: reference.totals, low: readings.tier.totals },
      luminance: { what: 'metaPanel.measure() of the whole scene, before bloom and the grade', high: luminance(reference.whole), low: luminance(readings.tier.whole) },
      bloomLayer: { layer: look.layers.bloom, objects: onLayer, drawnAtRest: drawn },
      effects: { high: { ...shown, bloom }, low: (({ frames, received, ...rest }) => ({ ...rest, bloom: { ...rest.bloom, members: rest.bloom.members.length } }))(readings.tier.effects), look: { bloom: look.bloom, effects: look.effects } },
    },
    stability: {
      what: `The fingerprint of every three.js asset on the meta page, read again and compared with #${REFERENCE.fragment} at device pixel ratio ${REFERENCE.scale}.`,
      ...stability,
      assetPages: 'identical: the first state of every asset, opened on two fresh pages, gave the same hash, placement and draw calls',
    },
    varies: [...varying.values()],
    probes: {
      readOnly: 'On each of the five readings of the meta page, state(), motion(), effects() with its frame-time samples, assets() and, for every three.js asset, drawables(), drawn(), fingerprint() and materials() were the same before totals(), measure() and look() of every asset, after them, and two frames later.',
      totalsRepeatable: 'On each of the five readings, totals() gave the same answer before and after the measures.',
    },
  };
} finally {
  await browser.close();
}

if (problems.length > 0) {
  console.error(`baseline-21: nothing was written. ${problems.length} problem(s):\n  ${problems.join('\n  ')}`);
  process.exit(1);
}

const WIDTH = 320;
/** JSON, indented, but a value that fits on one line stays on it: a record a line, so two baselines diff. */
function format(value, indent = '') {
  const flat = JSON.stringify(value);
  if (value === null || typeof value !== 'object' || indent.length + flat.length <= WIDTH) return flat;
  const inner = `${indent}  `;
  const rows = Array.isArray(value)
    ? value.map((each) => `${inner}${format(each, inner)}`)
    : Object.entries(value).map(([key, each]) => `${inner}${JSON.stringify(key)}: ${format(each, inner)}`);
  return `${Array.isArray(value) ? '[' : '{'}\n${rows.join(',\n')}\n${indent}${Array.isArray(value) ? ']' : '}'}`;
}
mkdirSync(path.dirname(OUT), { recursive: true });
const text = `${format(JSON.parse(JSON.stringify(baseline)))}\n`;
writeFileSync(OUT, text);

const { metaPage } = baseline;
const count = (totals) => `${totals.calls} draw calls, ${totals.triangles} triangles, ${totals.geometries} geometries, ${totals.textures} textures, ${totals.programs} programs`;
console.log(`registry: ${baseline.registry.length} entries, ${three.length} drawn by three.js`);
console.log(`meta page totals at rest: high tier ${count(metaPage.totals.high)}; low tier ${count(metaPage.totals.low)}`);
console.log(`bloom layer: ${Object.entries(metaPage.bloomLayer.objects).map(([code, names]) => `${code} [${names.join(', ')}]`).join('; ')}`);
for (const [key, variant] of Object.entries(VARIANTS)) console.log(`stability, ${variant.what}: hash ${baseline.stability[key].hash}; placement ${baseline.stability[key].placement}; frame ${baseline.stability[key].frame}`);
for (const entry of baseline.varies) console.log(`varies: ${entry.code} ${entry.field} across ${entry.across.join(', ')}: ${entry.reason}`);
console.log(`the probes are read-only and totals() repeats on all five readings; WebGL renderer: ${baseline.meta.webgl.renderer}`);
console.log(`wrote ${path.relative(prototypeDir, OUT)}  ${(text.length / 1024).toFixed(0)} KB${changed.length > 0 ? `  (FORCED: ${changed.length} drawing source(s) differ from the base commit)` : ''}`);
