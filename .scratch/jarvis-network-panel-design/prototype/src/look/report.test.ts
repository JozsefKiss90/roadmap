/**
 * The look report (report.ts), in plain Node: the D12 luminance index and its table, the passes
 * measured from real three.js objects, the peak, and the probe an asset reports through.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js';
import { look, PALETTE } from './index.ts';
import { luminance, oklabLightness } from './oklab.ts';
import {
  attachLook, FAMILY_IDS, linePathOf, lookPeak, lookReport, LUMINANCE_REF, LUMINANCE_TABLE, luminanceIndex, luminanceLimits, luminanceRow, luminanceRowsFor,
  measurePasses, withinLuminance,
} from './report.ts';
import type { LookAuthor, LookReport } from './report.ts';
import { REGISTRY } from '../registry.ts';

const near = (a: number, b: number, by = 1e-12) => Math.abs(a - b) <= by;

// ───────────────────────────── the luminance index ─────────────────────────────

test('the index of the reference mark is 1, in both themes', () => {
  const { colour, emission, alpha } = LUMINANCE_REF;
  for (const theme of ['dark', 'light'] as const) assert.equal(luminanceIndex({ colour, emission, alpha }, theme), 1, theme);
  assert.equal(look.index({ colour, emission, alpha }), 1);
});

test('the reference is the implemented star\'s edge as it is drawn today: toolGreenEdge at the neon level, alpha 1', () => {
  assert.equal(LUMINANCE_REF.colour, 'toolGreenEdge');
  assert.equal(LUMINANCE_REF.level, 'neon');
  assert.equal(LUMINANCE_REF.emission, look.emissive.neon);
  assert.equal(LUMINANCE_REF.alpha, 1);
  assert.equal(look.luminance.ref, LUMINANCE_REF);
  assert.ok(Object.isFrozen(LUMINANCE_REF));
});

test('the index is emission × alpha × OKLab lightness over the reference\'s, and is linear in emission and alpha', () => {
  const lightness = (name: keyof typeof PALETTE.dark) => oklabLightness(PALETTE.dark[name]);
  const mark = { colour: 'statusAttention', emission: look.emissive.glow, alpha: 0.5 };
  const expected = (look.emissive.glow * 0.5 * lightness('statusAttention')) / (look.emissive.neon * 1 * lightness('toolGreenEdge'));
  assert.ok(near(luminanceIndex(mark), expected));
  assert.ok(near(luminanceIndex({ ...mark, emission: mark.emission * 2 }), expected * 2));
  assert.ok(near(luminanceIndex({ ...mark, alpha: 1 }), expected * 2));
  assert.equal(luminanceIndex({ ...mark, alpha: 0 }), 0);
  // read in the scene theme unless said
  assert.equal(luminanceIndex(mark), luminanceIndex(mark, look.sceneTheme));
  assert.throws(() => luminanceIndex({ colour: 'noSuchColour', emission: 1, alpha: 1 }), /names no colour "noSuchColour"/);
});

test('the index reads lightness, not linear luminance: at equal emission the saturated marks sit at 0.66 to 0.76 of the star\'s edge, where luminance puts them at 0.24 to 0.36', () => {
  const y = (name: keyof typeof PALETTE.dark) => luminance(PALETTE.dark[name]) / luminance(PALETTE.dark.toolGreenEdge);
  for (const name of ['ribbon', 'statusAttention', 'kindNeedEdge', 'gemEdgeTrue'] as const) {
    const index = luminanceIndex({ colour: name, emission: LUMINANCE_REF.emission, alpha: 1 });
    assert.ok(index >= 0.65 && index <= 0.77, `${name}: index ${index.toFixed(4)}`);
    assert.ok(y(name) >= 0.23 && y(name) <= 0.37, `${name}: luminance share ${y(name).toFixed(4)}`);
  }
});

// ───────────────────────────── the D12 table ─────────────────────────────

test('the D12 table has one row per mark and asset, in rank order, each with a unique id', () => {
  const ids = LUMINANCE_TABLE.map((row) => row.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.deepEqual(LUMINANCE_TABLE.map((row) => row.rank), [...LUMINANCE_TABLE.map((row) => row.rank)].sort((a, b) => a - b));
  assert.deepEqual([...new Set(LUMINANCE_TABLE.map((row) => row.rank))], [1, 2, 3, 4, 5, 6, 7]);
  assert.equal(look.luminance.table, LUMINANCE_TABLE);
  assert.ok(Object.isFrozen(LUMINANCE_TABLE) && LUMINANCE_TABLE.every((row) => Object.isFrozen(row)));
});

test('every D12 row\'s range contains its target', () => {
  for (const row of LUMINANCE_TABLE) {
    assert.ok(row.min <= row.max, `${row.id}: min ${row.min} is above max ${row.max}`);
    assert.ok(row.target >= row.min && row.target <= row.max, `${row.id}: target ${row.target} is outside ${row.min} to ${row.max}`);
    assert.ok(row.min >= 0, `${row.id}: an index is never negative`);
  }
});

test('every D12 row names a registry entry (or the focused mark), and the asset codes the spec gives', () => {
  const codes = new Set(REGISTRY.map((record) => record.code));
  for (const row of LUMINANCE_TABLE) assert.ok(row.code === '*' || codes.has(row.code), `${row.id}: ${row.code}`);
  const byId = Object.fromEntries(LUMINANCE_TABLE.map((row) => [row.id, row.code]));
  assert.deepEqual(byId, {
    focusHalo: 'L8.2', focusedMark: '*', activeRing: 'L6.7', attentionBrackets: 'L6.6', implementedStar: 'L6.1', raisedStar: 'L6.2',
    litGemEdge: 'L4.1', tierGlyphIgnited: 'L2.3', tierIconIgnited: 'L5.4', servedNeed: 'L5.2', authorityRing160: 'L3.1', rimArchContour: 'L1.4',
    idleHalo: 'L6.8', unservedNeed: 'L5.2', note: 'L5.5', cataloguedStar: 'L6.3', retiredStar: 'L6.5', faintStar: 'L6.4',
    backgroundWireframe: 'L0.1', voidGlow: 'L0.1', // rank 7's fog, nebula and starfield went with L1.2, L0.3 and L0.2 (spec revision 3, D2)
  });
  assert.deepEqual(luminanceRowsFor('L5.2').map((row) => row.id), ['servedNeed', 'unservedNeed']);
  assert.deepEqual(luminanceRowsFor('L9.9'), []);
});

test('the D12 numbers are the spec\'s: target, range and bloom of each row', () => {
  const numbers = Object.fromEntries(LUMINANCE_TABLE.map((row) => [row.id, [row.target, row.min, row.max, row.bloom]]));
  assert.deepEqual(numbers, {
    focusHalo: [1.15, 1.1, 1.4, 'none'], focusedMark: [1.15, 1.1, 1.4, 'kind'],
    activeRing: [1.05, 0.95, 1.2, 'all'], attentionBrackets: [1.05, 0.95, 1.2, 'all'], implementedStar: [1, 1, 1, 'all'], raisedStar: [1, 1, 1, 'all'],
    litGemEdge: [0.7, 0.55, 0.85, 'partial'], tierGlyphIgnited: [0.75, 0.6, 0.9, 'partial'], tierIconIgnited: [0.75, 0.6, 0.9, 'partial'], servedNeed: [0.8, 0.65, 0.95, 'all'],
    authorityRing160: [0.4, 0.3, 0.5, 'none'], rimArchContour: [0.35, 0.25, 0.45, 'all'],
    idleHalo: [0.3, 0.22, 0.4, 'all'], unservedNeed: [0.45, 0.35, 0.6, 'all'], note: [0.45, 0.35, 0.6, 'all'],
    cataloguedStar: [0.25, 0.18, 0.32, 'all'], retiredStar: [0.22, 0.15, 0.3, 'all'], faintStar: [0.12, 0.08, 0.16, 'all'],
    backgroundWireframe: [0.4, 0, 0.4, 'none'], voidGlow: [0.04, 0, 0.04, 'none'],
  });
  // the rows D12 tags [G] for their bloom membership
  assert.deepEqual(LUMINANCE_TABLE.filter((row) => row.bloomGrounded).map((row) => row.id), ['tierGlyphIgnited', 'tierIconIgnited', 'rimArchContour', 'idleHalo', 'cataloguedStar', 'retiredStar', 'faintStar']);
});

test('the wireframe\'s ceiling is relative to the faint star: its target unless a measured index is given', () => {
  assert.equal(luminanceRow('backgroundWireframe').relativeTo, 'faintStar');
  assert.ok(near(luminanceLimits('backgroundWireframe').max, 0.4 * 0.12));
  assert.ok(near(luminanceLimits('backgroundWireframe', { faintStar: 0.1 }).max, 0.04));
  assert.deepEqual(luminanceLimits('servedNeed'), { target: 0.8, min: 0.65, max: 0.95 });
  assert.equal(withinLuminance('backgroundWireframe', 0.045), true);
  assert.equal(withinLuminance('backgroundWireframe', 0.045, { faintStar: 0.1 }), false);
  assert.equal(withinLuminance('litGemEdge', 0.55), true, 'a range includes its ends');
  assert.equal(withinLuminance('litGemEdge', 0.5499), false);
  assert.equal(withinLuminance('raisedStar', 3 * 0.1 * (1 / 0.3)), true, 'an index that rounds onto a bound is inside it');
  assert.throws(() => luminanceRow('noSuchRow'), /no row "noSuchRow"/);
  assert.equal(look.luminance.row, luminanceRow);
  assert.equal(look.luminance.limits, luminanceLimits);
  assert.equal(look.luminance.within, withinLuminance);
});

test('the D12 ranges allow the rank order 1 > 2 > 3 > 4 > 5 > 6 > 7, though two rank 5 targets sit above rank 4, as the spec writes them', () => {
  const limits = LUMINANCE_TABLE.map((row) => ({ ...row, ...luminanceLimits(row.id) }));
  const ranks = [1, 2, 3, 4, 5, 6, 7] as const;
  // every mark of a rank can sit below every mark of the rank above: the higher rank's lowest ceiling clears the lower rank's highest floor
  for (const rank of ranks.slice(1)) {
    const above = limits.filter((row) => row.rank === rank - 1), below = limits.filter((row) => row.rank === rank);
    const ceiling = Math.min(...above.map((row) => row.max)), floor = Math.max(...below.map((row) => row.min));
    assert.ok(floor < ceiling, `rank ${rank} (floor ${floor}) cannot sit below rank ${rank - 1} (ceiling ${ceiling})`);
  }
  // the targets themselves: every pair of a lower rank's target at or above a higher rank's
  const inversions = limits.flatMap((low) => limits.filter((high) => high.rank < low.rank && low.target >= high.target).map((high) => `${low.id} ${low.target} >= ${high.id} ${high.target}`));
  assert.deepEqual(inversions, [
    'unservedNeed 0.45 >= authorityRing160 0.4', 'unservedNeed 0.45 >= rimArchContour 0.35',
    'note 0.45 >= authorityRing160 0.4', 'note 0.45 >= rimArchContour 0.35',
  ]);
});

// ───────────────────────────── the passes, measured ─────────────────────────────

const BLOOM = look.layers.bloom;
const triangle = () => new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 0, 1, 0], 3));

/** A gem as spec D7 draws it: a back-face pass and a front-face pass of the same geometry. */
function twoPassGem(): THREE.Group {
  const geometry = triangle();
  const back = new THREE.Mesh(geometry, new THREE.ShaderMaterial({ side: THREE.BackSide, transparent: true, depthWrite: false }));
  back.name = 'gem:back';
  back.userData.pass = 'back';
  const front = new THREE.Mesh(geometry, new THREE.ShaderMaterial({ side: THREE.FrontSide, transparent: true, depthWrite: true }));
  front.name = 'gem:front';
  front.renderOrder = 1;
  front.layers.enable(BLOOM);
  front.userData.bloomSource = () => {};
  return new THREE.Group().add(back, front);
}

test('a front and a back pass are measured from their own materials and objects', () => {
  assert.deepEqual(measurePasses(twoPassGem()), [
    { name: 'gem:back', role: 'back', side: 'back', blending: 'normal', transparent: true, opacity: 1, depthTest: true, depthWrite: false, renderOrder: 0, bloom: 'none' },
    { name: 'gem:front', role: 'host', side: 'front', blending: 'normal', transparent: true, opacity: 1, depthTest: true, depthWrite: true, renderOrder: 1, bloom: 'partial' },
  ]);
});

test('an additive mesh on the bloom layer blooms whole; one with a bloomSource hook blooms in part; one off the layer not at all', () => {
  const group = new THREE.Group();
  const halo = new THREE.Mesh(triangle(), new THREE.MeshBasicMaterial({ blending: THREE.AdditiveBlending, transparent: true, opacity: 0.7, depthWrite: false, side: THREE.DoubleSide }));
  halo.name = 'halo';
  halo.layers.enable(BLOOM);
  const glyphs = new THREE.Mesh(triangle(), new THREE.MeshBasicMaterial({ transparent: true, depthTest: false }));
  glyphs.name = 'glyphs';
  glyphs.renderOrder = 3;
  glyphs.layers.enable(BLOOM);
  glyphs.userData.bloomSource = (on: boolean) => void on;
  const body = new THREE.Mesh(triangle(), new THREE.MeshBasicMaterial());
  body.name = 'body';
  const [a, b, c] = measurePasses(group.add(halo, glyphs, body));
  assert.deepEqual(a, { name: 'halo', role: 'host', side: 'double', blending: 'additive', transparent: true, opacity: 0.7, depthTest: true, depthWrite: false, renderOrder: 0, bloom: 'all' });
  assert.deepEqual(b, { name: 'glyphs', role: 'host', side: 'front', blending: 'normal', transparent: true, opacity: 1, depthTest: false, depthWrite: true, renderOrder: 3, bloom: 'partial' });
  assert.deepEqual(c, { name: 'body', role: 'host', side: 'front', blending: 'normal', transparent: false, opacity: 1, depthTest: true, depthWrite: true, renderOrder: 0, bloom: 'none' });

  // measured on each call: what changes on the objects changes in the next reading
  halo.layers.disable(BLOOM);
  delete glyphs.userData.bloomSource;
  body.material.opacity = 0.25;
  assert.deepEqual(measurePasses(group).map((pass) => [pass.bloom, pass.opacity]), [['none', 0.7], ['all', 1], ['none', 0.25]]);
});

test('a bloomSource that is not a function does not count as partial bloom, and an opaque NoBlending material reads as normal', () => {
  const mesh = new THREE.Mesh(triangle(), new THREE.MeshBasicMaterial({ blending: THREE.NoBlending }));
  mesh.layers.enable(BLOOM);
  mesh.userData.bloomSource = true;
  const [pass] = measurePasses(mesh);
  assert.equal(pass!.bloom, 'all');
  assert.equal(pass!.blending, 'normal');
  assert.equal(pass!.name, 'Mesh', 'an object with no name is called by its type');
});

test('a fat line reports its width in CSS pixels, its halo is a second draw, and world-unit lines report no pixel width', () => {
  const geometry = new LineSegmentsGeometry().setPositions([0, 0, 0, 1, 0, 0]);
  const core = new LineSegments2(geometry, new LineMaterial({ linewidth: 1.5, transparent: true, opacity: 0.85, depthWrite: false }));
  core.name = 'ring';
  const halo = new LineSegments2(geometry, new LineMaterial({ linewidth: 4.5, transparent: true, opacity: 0.14, depthWrite: false }));
  halo.name = 'ring:halo';
  halo.userData.pass = 'halo';
  const group = new THREE.Group().add(halo, core);
  assert.deepEqual(measurePasses(group), [
    { name: 'ring:halo', role: 'halo', side: 'front', blending: 'normal', transparent: true, opacity: 0.14, depthTest: true, depthWrite: false, renderOrder: 0, bloom: 'none', lineWidthPx: 4.5 },
    { name: 'ring', role: 'host', side: 'front', blending: 'normal', transparent: true, opacity: 0.85, depthTest: true, depthWrite: false, renderOrder: 0, bloom: 'none', lineWidthPx: 1.5 },
  ]);
  assert.equal(linePathOf(group), 'fat');
  (core.material as LineMaterial).worldUnits = true;
  assert.equal('lineWidthPx' in measurePasses(core)[0]!, false);

  const basic = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 1, 0, 0], 3)), new THREE.LineBasicMaterial());
  assert.equal(linePathOf(basic), 'basic');
  assert.equal('lineWidthPx' in measurePasses(basic)[0]!, false, 'a basic line has no width to read');
  assert.equal(linePathOf(twoPassGem()), undefined);
});

test('an author states what an object cannot say of itself, by pass name, and an override for no object throws', () => {
  const passes = measurePasses(twoPassGem(), { 'gem:front': { opacity: 0.62, lineWidthPx: 0.9 }, 'gem:back': { opacity: 0.35 } });
  assert.deepEqual(passes.map((pass) => [pass.name, pass.opacity, pass.lineWidthPx]), [['gem:back', 0.35, undefined], ['gem:front', 0.62, 0.9]]);
  assert.throws(() => measurePasses(twoPassGem(), { 'gem:frnt': { opacity: 0.62 } }), /override for "gem:frnt", but no drawable of that name; the drawables are "gem:back", "gem:front"/);
});

test('a mesh with several materials gives one pass per material', () => {
  const geometry = triangle();
  geometry.addGroup(0, 3, 0);
  geometry.addGroup(0, 3, 1);
  const mesh = new THREE.Mesh(geometry, [new THREE.MeshBasicMaterial(), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.5 })]);
  mesh.name = 'pair';
  assert.deepEqual(measurePasses(mesh, { 'pair#1': { opacity: 0.4 } }).map((pass) => [pass.name, pass.transparent, pass.opacity]), [['pair#0', false, 1], ['pair#1', true, 0.4]]);
});

test('a pass role that spec D1 does not allow, and a blending outside the families, are refused', () => {
  const odd = new THREE.Mesh(triangle(), new THREE.MeshBasicMaterial());
  odd.name = 'odd';
  odd.userData.pass = 'glow';
  assert.throws(() => measurePasses(odd), /"odd" carries userData.pass = "glow"; a second draw is 'back' or 'halo'/);
  const multiply = new THREE.Mesh(triangle(), new THREE.MeshBasicMaterial({ blending: THREE.MultiplyBlending }));
  multiply.name = 'multiply';
  assert.throws(() => measurePasses(multiply), /"multiply" uses blending/);
});

test('an empty group, and a group of things that draw nothing, measure as no passes', () => {
  assert.deepEqual(measurePasses(new THREE.Group()), []);
  assert.deepEqual(measurePasses(new THREE.Group().add(new THREE.Object3D(), new THREE.AmbientLight())), []);
});

// ───────────────────────────── the peak and the report ─────────────────────────────

const author = (more: Partial<LookAuthor> = {}): LookAuthor => ({
  family: 'M04',
  theme: 'dark',
  colours: { face: 'gemRose', edge: 'gemEdgeTrue', interior: 'gemDeep' },
  peak: { role: 'edge', colour: 'gemEdgeTrue', emission: look.emissive.neon * 0.55, alpha: 1 },
  ...more,
});

test('a stated peak resolves to its hex and its index, and a broken one is refused', () => {
  const peak = lookPeak({ role: 'edge', colour: 'toolGreenEdge', emission: look.emissive.neon, alpha: 1 });
  assert.deepEqual(peak, { role: 'edge', colour: 'toolGreenEdge', hex: PALETTE.dark.toolGreenEdge, emission: 3, alpha: 1, index: 1 });
  assert.equal(lookPeak({ role: 'body', colour: 'stage', emission: 1, alpha: 1 }, 'light').hex, PALETTE.light.stage);
  assert.equal(look.report.peak, lookPeak);
  assert.throws(() => lookPeak({ role: 'edge', colour: 'toolGreenEdge', emission: Number.NaN, alpha: 1 }), /emission of NaN/);
  assert.throws(() => lookPeak({ role: 'edge', colour: 'toolGreenEdge', emission: -1, alpha: 1 }), /emission of -1/);
  assert.throws(() => lookPeak({ role: 'edge', colour: 'toolGreenEdge', emission: 1, alpha: 1.2 }), /alpha of 1.2/);
  assert.throws(() => lookPeak({ role: 'edge', colour: 'toolGreenEdge', emission: 1, alpha: undefined as unknown as number }), /alpha of undefined/);
});

test('a look report carries exactly the contract\'s fields: measured passes, resolved colours, the peak and its index', () => {
  const report = lookReport(twoPassGem(), author({ passes: { 'gem:front': { opacity: 0.62 } }, facts: { curves: 8, sorted: true } }));
  assert.deepEqual(Object.keys(report), ['family', 'passes', 'colours', 'peak', 'peakIndex', 'facts']);
  assert.equal(report.family, 'M04');
  assert.deepEqual(report.passes.map((pass) => [pass.role, pass.side, pass.depthWrite, pass.opacity, pass.bloom]), [['back', 'back', false, 1, 'none'], ['host', 'front', true, 0.62, 'partial']]);
  assert.deepEqual(report.colours, { face: PALETTE.dark.gemRose, edge: PALETTE.dark.gemEdgeTrue, interior: PALETTE.dark.gemDeep });
  assert.deepEqual(report.peak, { role: 'edge', colour: 'gemEdgeTrue', hex: PALETTE.dark.gemEdgeTrue, emission: look.emissive.neon * 0.55, alpha: 1, index: report.peakIndex });
  assert.ok(near(report.peakIndex, (0.55 * oklabLightness(PALETTE.dark.gemEdgeTrue)) / oklabLightness(PALETTE.dark.toolGreenEdge)));
  assert.deepEqual(report.facts, { curves: 8, sorted: true });
  assert.equal(look.report.build, lookReport);
  assert.equal(look.report.passes, measurePasses);
});

test('the optional fields appear only when they say something: a second family, the states, the line path', () => {
  const line = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 1, 0, 0], 3)), new THREE.LineBasicMaterial());
  const report = lookReport(line, author({
    family: 'M03', alsoFamily: 'M05',
    states: { tierGlyphIgnited: { role: 'glyph', colour: 'sigilNeon', emission: look.emissive.neon, alpha: 0.8 } },
  }));
  assert.deepEqual(Object.keys(report), ['family', 'alsoFamily', 'passes', 'colours', 'peak', 'peakIndex', 'states', 'linePath']);
  assert.equal(report.alsoFamily, 'M05');
  assert.equal(report.linePath, 'basic');
  assert.equal(report.states!.tierGlyphIgnited!.hex, PALETTE.dark.sigilNeon);
  assert.equal(report.states!.tierGlyphIgnited!.index, luminanceIndex({ colour: 'sigilNeon', emission: look.emissive.neon, alpha: 0.8 }));
  // the author's word wins over the measured line path (the D9 fallback, stated)
  assert.equal(lookReport(line, author({ linePath: 'fat' })).linePath, 'fat');
});

test('colours resolve in the theme the asset is painted in, so a scene handed the page\'s theme shows in its report', () => {
  const colours = { stage: 'stage', ring: 'ringIvory', wire: 'cyberWire', glass: 'cyberGlass' } as const;
  const dark = lookReport(new THREE.Group(), author({ colours, theme: 'dark' }));
  const light = lookReport(new THREE.Group(), author({ colours, theme: 'light' }));
  assert.deepEqual(dark.colours, { stage: PALETTE.dark.stage, ring: PALETTE.dark.ringIvory, wire: PALETTE.dark.cyberWire, glass: PALETTE.dark.cyberGlass });
  assert.deepEqual(light.colours, { stage: PALETTE.light.stage, ring: PALETTE.light.ringIvory, wire: PALETTE.light.cyberWire, glass: PALETTE.light.cyberGlass });
  assert.notEqual(dark.colours.stage, light.colours.stage, 'an existing key keeps both values');
  assert.notEqual(dark.colours.wire, light.colours.wire, 'a cyber key the light scene paints (L9.7) has its own light value');
  assert.equal(dark.colours.glass, light.colours.glass, 'any other cyber key is the same in both themes');
  assert.equal(light.peak.hex, PALETTE.light.gemEdgeTrue);
});

test('an author who names no theme, an unknown family or an unknown colour is refused', () => {
  const group = new THREE.Group();
  assert.throws(() => lookReport(group, { ...author(), theme: undefined as unknown as 'dark' }), /states the theme undefined/);
  assert.throws(() => lookReport(group, author({ family: 'M09' as 'M01' })), /no material family "M09"/);
  assert.throws(() => lookReport(group, author({ alsoFamily: 'M00' as 'M01' })), /no material family "M00"/);
  assert.throws(() => lookReport(group, author({ colours: { face: 'noSuchColour' as 'gemRose' } })), /names no colour "noSuchColour"/);
  assert.throws(() => lookReport(group, author({ states: { lit: { role: 'edge', colour: 'nope' as 'gemRose', emission: 1, alpha: 1 } } })), /names no colour "nope"/);
  assert.deepEqual(FAMILY_IDS, ['M01', 'M02', 'M03', 'M04', 'M05', 'M06', 'M07', 'M08']);
});

// ───────────────────────────── the probe ─────────────────────────────

type Probed = Record<string, unknown> & { look: LookReport };
const probe = (group: THREE.Object3D) => (group.userData.probe as () => Probed)();

test('attachLook keeps what the probe returns and adds the look beside it', () => {
  const group = twoPassGem();
  group.userData.probe = () => ({ kind: 'gem', lit: ['c1'] });
  attachLook(group, author());
  const result = probe(group);
  assert.deepEqual(Object.keys(result), ['kind', 'lit', 'look']);
  assert.equal(result.kind, 'gem');
  assert.deepEqual(result.lit, ['c1']);
  assert.equal(result.look.family, 'M04');
  assert.equal(result.look.passes.length, 2);
  assert.equal(look.report.attach, attachLook);
});

test('a group with no probe gets one, and a probe assigned after attaching is still kept', () => {
  const bare = twoPassGem();
  attachLook(bare, author());
  assert.deepEqual(Object.keys(probe(bare)), ['look']);

  const later = twoPassGem();
  attachLook(later, author());
  later.userData.probe = () => ({ wedges: 8 });
  assert.deepEqual(Object.keys(probe(later)), ['wedges', 'look']);
  assert.equal(probe(later).wedges, 8);
});

test('a later probe that wraps the one before it gets that probe\'s own result, not itself again', () => {
  const group = twoPassGem();
  group.userData.probe = () => ({ kind: 'gem' });
  attachLook(group, author());
  const before = group.userData.probe as () => Record<string, unknown>;
  group.userData.probe = () => ({ ...before(), sharedWith: 'L5.3' });
  const again = group.userData.probe as () => Record<string, unknown>;
  group.userData.probe = () => ({ ...again(), third: true });
  const result = probe(group);
  assert.deepEqual(Object.keys(result), ['kind', 'sharedWith', 'third', 'look']);
  assert.equal(result.look.family, 'M04');
  // and a wrapper around a group that had no probe at all
  const bare = twoPassGem();
  attachLook(bare, author());
  const none = bare.userData.probe as () => Record<string, unknown>;
  bare.userData.probe = () => ({ ...none(), only: 1 });
  assert.deepEqual(Object.keys(probe(bare)), ['only', 'look']);
});

test('a wrapper group that spreads its inner asset\'s probe carries the inner look, as L5.3 does with L4.1', () => {
  const inner = twoPassGem();
  inner.userData.probe = () => ({ lit: ['c1'] });
  attachLook(inner, author());
  const wrapper = new THREE.Group().add(inner);
  wrapper.userData.probe = () => ({ kind: 'cluster-icon', ...(inner.userData.probe as () => object)() });
  const carried = probe(wrapper);
  assert.equal(carried.look.family, 'M04');
  assert.equal(carried.look.passes.length, 2);
  // and a look of its own replaces the carried one
  attachLook(wrapper, author({ family: 'M05' }));
  assert.equal(probe(wrapper).look.family, 'M05');
  assert.equal(probe(wrapper).kind, 'cluster-icon');
});

test('the look is computed on each call: it follows the objects, and an author given as a function follows the asset', () => {
  const group = twoPassGem();
  let theme: 'dark' | 'light' = 'dark';
  let lit = true;
  let calls = 0;
  attachLook(group, () => {
    calls += 1;
    return author({ theme, colours: { stage: 'stage' }, peak: { role: 'edge', colour: lit ? 'gemEdgeTrue' : 'gemEdgeTrueUnlit', emission: lit ? 1.65 : 0.4375, alpha: 1 } });
  });
  const first = probe(group).look;
  assert.equal(first.colours.stage, PALETTE.dark.stage);
  assert.equal(first.peak.colour, 'gemEdgeTrue');
  theme = 'light';
  lit = false;
  (group.children[1] as THREE.Mesh).layers.disable(BLOOM);
  const second = probe(group).look;
  assert.equal(second.colours.stage, PALETTE.light.stage);
  assert.equal(second.peak.colour, 'gemEdgeTrueUnlit');
  assert.ok(second.peakIndex < first.peakIndex);
  assert.equal(second.passes[1]!.bloom, 'none');
  assert.equal(calls, 2);
});

test('attaching again replaces the author, and a probe that returns no object is kept as a value', () => {
  const group = twoPassGem();
  group.userData.probe = () => 7;
  attachLook(group, author());
  attachLook(group, author({ family: 'M03' }));
  const result = probe(group);
  assert.equal(result.look.family, 'M03');
  assert.equal(result.value, 7);
  assert.deepEqual(Object.keys(result), ['value', 'look']);
});

test('attachLook refuses a broken author at once, and a factory that swaps its whole userData can attach again', () => {
  const group = twoPassGem();
  assert.throws(() => attachLook(group, author({ colours: { face: 'noSuchColour' as 'gemRose' } })), /names no colour/);
  assert.equal(group.userData.probe, undefined, 'nothing was attached');
  attachLook(group, author());
  group.userData = { probe: () => ({ fresh: true }) };
  assert.deepEqual(Object.keys(probe(group)), ['fresh'], 'the swapped userData holds a plain probe');
  attachLook(group, author());
  assert.deepEqual(Object.keys(probe(group)), ['fresh', 'look']);
});

test('the probe survives what three.js does with userData: JSON, and a clone starts without it', () => {
  const group = twoPassGem();
  group.userData.id = 'c1';
  attachLook(group, author());
  assert.deepEqual(JSON.parse(JSON.stringify(group.userData)), { id: 'c1' });
  assert.deepEqual(Object.keys(group.clone(false).userData), ['id']);
});
