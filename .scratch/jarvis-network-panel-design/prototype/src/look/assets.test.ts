/**
 * The per-asset look files (src/look/assets/<asset-id>.ts), in plain Node. The files are DISCOVERED
 * by reading the directory, so a file an agent adds is held to the rules with no edit here: its
 * name is its registry id, its family is the one the spec files it under, every colour it names is
 * a palette key, and every number is a Param inside its range.
 *
 * Below that, the two files of the post-processing table (spec D13) are held to today's code.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { BloomEffect } from 'postprocessing';
import { familyOf, inRange, look, PALETTE, paramsOf, paramTreeProblems, todayOf, valueOf } from './index.ts';
import type { AssetLook } from './index.ts';
import { GRADE } from '../effects/l9-scanline-grade/effect.ts';
import { REGISTRY, REMOVED, resolveAsset } from '../registry.ts';
import bloom from './assets/l9-selective-bloom.ts';
import grade from './assets/l9-scanline-grade.ts';

const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), 'assets');
const files = readdirSync(dir).filter((name) => name.endsWith('.ts') && !name.endsWith('.test.ts')).sort();
const found: Array<[file: string, own: AssetLook]> = await Promise.all(
  files.map(async (file) => [file, ((await import(pathToFileURL(path.join(dir, file)).href)) as { default: AssetLook }).default] as [string, AssetLook]),
);

test('the folder holds one look file per asset that has one, and nothing else', () => {
  assert.deepEqual(readdirSync(dir).filter((name) => !name.endsWith('.ts')), [], 'only .ts files');
  assert.ok(files.includes('l9-selective-bloom.ts') && files.includes('l9-scanline-grade.ts'));
});

// The look files of removed assets (spec revision 3 D2: L0.2, L0.3, L1.2) stay on disk until their
// folders are deleted; they belong to no registry entry and no factory the panel draws.
const removedIds = new Set(REMOVED.map((r) => r.id));
const rezId = 'l3-rez-bipyramid';
const lookRecord = (id: string) => id === rezId ? resolveAsset(id) : REGISTRY.find((each) => each.id === id);
test('a look file that names no registry entry belongs to a removed asset', () => {
  for (const [file, own] of found) if (!lookRecord(own.id)) assert.ok(removedIds.has(own.id), `${file} is neither registered nor removed`);
});

for (const [file, own] of found.filter(([, each]) => !removedIds.has(each.id))) {
  test(`${file}: its name is its registry id, and its family is the one the spec files it under`, () => {
    assert.ok(own && typeof own === 'object', 'the file default-exports its look (defineAssetLook)');
    assert.equal(`${own.id}.ts`, file);
    const record = lookRecord(own.id);
    assert.ok(record, `the registry has no entry "${own.id}"`);
    assert.equal(own.code, record.code);
    const filed = own.id === rezId ? { family: null, also: undefined } : familyOf(own.code);
    assert.equal(own.family, filed.family);
    assert.equal(own.alsoFamily, filed.also);
    assert.ok(Object.isFrozen(own) && Object.isFrozen(own.params), 'frozen all the way down');
  });

  test(`${file}: every colour it names is a palette key, in both themes`, () => {
    for (const [role, key] of Object.entries(own.colours)) {
      for (const theme of ['dark', 'light'] as const) assert.ok(key in PALETTE[theme], `${role}: the palette holds no "${key}" (${theme})`);
    }
  });

  test(`${file}: every number is a Param inside its range`, () => {
    assert.deepEqual(paramTreeProblems(own.params), []);
    for (const [at, param] of paramsOf(own.params)) assert.ok(param.value >= param.min && param.value <= param.max, `${at}: ${param.value} is outside ${param.min} to ${param.max}`);
  });
}

test('the discovery fails a file that breaks a rule (the rules above are not vacuous)', () => {
  const broken = { width: { value: 2, min: 0.5, max: 1.5, grounded: false }, count: 4 };
  assert.deepEqual(paramTreeProblems(broken), ['width: value 2 is outside 0.5 to 1.5', 'count: a bare number (4); make it g(4) or p(4, min, max)']);
  assert.equal('noSuchColour' in PALETTE.dark, false);
  assert.throws(() => familyOf('L9.9'), /lists no entry/);
});

// ───────────────────────────── spec D13, the two examples ─────────────────────────────

test('l9-selective-bloom: today\'s values are v1\'s, which the look still hands out', () => {
  const { params } = bloom;
  assert.equal(todayOf(params.intensity), look.bloom.intensity);
  assert.equal(todayOf(params.threshold), look.bloom.threshold);
  assert.equal(todayOf(params.smoothing), look.bloom.smoothing);
  // "default" in D13: what postprocessing's own bloom starts from, mipmap blur on
  const defaults = new BloomEffect({ mipmapBlur: true }) as unknown as { mipmapBlurPass: { radius: number; levels: number } };
  assert.equal(todayOf(params.blurRadius), defaults.mipmapBlurPass.radius);
  assert.equal(params.blurLevels.value, defaults.mipmapBlurPass.levels);
  assert.equal(todayOf(params.sourceScale), 0.5);
  assert.equal(params.composerMsaa.value, 4);
});

test('l9-selective-bloom: the ranges are the look file\'s (spec revision 2\'s D13 table), and the retuned values (ticket 40, against the frame) sit inside them', () => {
  const { params } = bloom;
  // Spec revision 3 pins no [P] number: only the ranges an agent may tune in without the owner.
  const range = (each: (typeof params)['intensity']) => [each.today.value, each.proposed.min, each.proposed.max];
  assert.deepEqual(range(params.intensity), [1.6, 0.6, 1.2]);
  assert.deepEqual(range(params.threshold), [0.5, 0.5, 0.75]);
  assert.deepEqual(range(params.smoothing), [0.15, 0.05, 0.15]);
  assert.deepEqual(range(params.sourceScale), [0.5, 0.5, 1.0]);
  assert.deepEqual(range(params.blurRadius).slice(1), [0.3, 0.6]);
  assert.deepEqual(bloom.fixed, { toneMapping: 'none', mipmapBlur: true });
  for (const each of [params.intensity, params.threshold, params.smoothing, params.sourceScale, params.blurRadius]) assert.ok(inRange(each) && valueOf(each) === each.proposed.value);
});

test('l9-scanline-grade: the effect\'s GRADE is the look\'s values, today\'s are v1\'s, the ranges are the look file\'s (spec revision 2\'s D13 table), and the scanlines are 0 (D5)', () => {
  const { params } = grade;
  assert.deepEqual({ scan: valueOf(params.scan), period: params.period.value, fringe: valueOf(params.fringe), vignette: valueOf(params.vignette) }, { ...GRADE });
  assert.deepEqual([todayOf(params.scan), todayOf(params.fringe), todayOf(params.vignette)], [0.045, 0.0016, 0.16]);
  // Spec revision 3, D5: scanlines stay at 0. The other numbers are [P]: only their ranges are pinned.
  assert.equal(GRADE.scan, 0, 'D5: scanlines stay at 0');
  assert.deepEqual([params.scan.proposed.min, params.scan.proposed.max], [0, 0.045]);
  assert.deepEqual([params.fringe.proposed.min, params.fringe.proposed.max], [0, 0.0008]);
  assert.deepEqual([params.vignette.proposed.min, params.vignette.proposed.max], [0.1, 0.2]);
  for (const each of [params.scan, params.fringe, params.vignette]) assert.ok(inRange(each));
  assert.equal(params.period.grounded, true, 'the period is fixed');
  assert.deepEqual(grade.fixed, { static: true });
});

test('l9-scanline-grade: the scanlines are pinned at 0 (D5: "Scanlines stay at 0"), in the look file and in what the effect draws', () => {
  const { scan } = grade.params;
  // D5 is a ruling, not a [P] default: unlike the ranges above, the value itself is pinned.
  assert.equal(scan.proposed.value, 0, 'the look file proposes 0');
  assert.equal(valueOf(scan), 0, 'the look hands out 0');
  assert.equal(GRADE.scan, 0, 'the effect draws 0');
});
