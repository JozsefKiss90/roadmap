/**
 * The material families (materials.ts) and the Param helpers (param.ts), in plain Node: every
 * tunable number sits inside its range, every colour role is a palette key, the numbers are the
 * spec's D6 table, and the per-entry family list covers the registry.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  ASSET_FAMILIES, clampTo, emissionOf, emit, FAMILY_IDS, familyOf, frozen, g, inRange, isParam, isTuned, look, MATERIAL_RULES, MATERIALS, p, PALETTE, paramProblems,
  paramsOf, paramTreeProblems, todayOf, tuned, valueOf,
} from './index.ts';
import type { MaterialFamily, Param } from './index.ts';
import { luminance } from './oklab.ts';
import { REGISTRY } from '../registry.ts';

const families = Object.values(MATERIALS) as readonly MaterialFamily[];

// ───────────────────────────── the Param helpers ─────────────────────────────

test('g() is a grounded value with no room to tune; p() a proposed one in its range', () => {
  assert.deepEqual(g(0.95), { value: 0.95, min: 0.95, max: 0.95, grounded: true });
  assert.deepEqual(p(0.62, 0.5, 0.8), { value: 0.62, min: 0.5, max: 0.8, grounded: false });
  assert.deepEqual(p(0.4), { value: 0.4, min: 0.4, max: 0.4, grounded: false }, 'a proposed value the spec gives no range');
  assert.ok(Object.isFrozen(g(1)) && Object.isFrozen(p(1, 0, 2)));
  assert.ok(isParam(g(1)) && isParam(p(1)) && !isParam(1) && !isParam({ value: 1 }) && !isParam(null));
});

test('tuned() pairs today\'s value with the proposed one; valueOf reads what the redesign adopts', () => {
  const pair = tuned(1.6, 0.9, 0.6, 1.2);
  assert.deepEqual(pair, { today: g(1.6), proposed: p(0.9, 0.6, 1.2) });
  assert.ok(isTuned(pair) && !isTuned(g(1)) && !isParam(pair));
  assert.equal(valueOf(pair), 0.9);
  assert.equal(todayOf(pair), 1.6);
  assert.equal(valueOf(p(0.62, 0.5, 0.8)), 0.62);
  assert.equal(valueOf(g(3)), 3);
});

test('inRange and clampTo hold a value to the range, a Tuned pair\'s being its proposed range', () => {
  const alpha = p(0.62, 0.5, 0.8);
  assert.ok(inRange(alpha) && inRange(alpha, 0.5) && inRange(alpha, 0.8));
  assert.ok(!inRange(alpha, 0.49) && !inRange(alpha, 0.81));
  assert.equal(clampTo(alpha, 0.3), 0.5);
  assert.equal(clampTo(alpha, 0.9), 0.8);
  assert.equal(clampTo(alpha, 0.7), 0.7);
  const pair = tuned(1.6, 0.9, 0.6, 1.2);
  assert.ok(inRange(pair) && inRange(pair, 1.2) && !inRange(pair, 1.6), 'today\'s value may lie outside the proposed range');
  assert.equal(clampTo(pair, 1.6), 1.2);
  assert.ok(inRange(g(2)) && !inRange(g(2), 2.1));
});

test('a Param outside its range, an inverted range, a ranged grounded value and a bare number are all named', () => {
  assert.deepEqual(paramProblems(p(0.62, 0.5, 0.8)), []);
  assert.deepEqual(paramProblems({ value: 0.9, min: 0.5, max: 0.8, grounded: false }), ['value 0.9 is outside 0.5 to 0.8']);
  assert.match(paramProblems({ value: 0.6, min: 0.8, max: 0.5, grounded: false }).join('; '), /min 0.8 is above max 0.5/);
  assert.deepEqual(paramProblems({ value: 1, min: 0, max: 2, grounded: true }), ['a grounded value carries a range']);
  assert.match(paramProblems({ value: Number.NaN, min: 0, max: 1, grounded: false }).join('; '), /value is not a finite number/);
  const set = { width: p(1, 0.75, 1.5), ring: { alpha: { value: 2, min: 0, max: 1, grounded: false } as Param, count: 3 }, post: { today: p(1), proposed: g(2) } };
  assert.deepEqual(paramTreeProblems(set), [
    'ring.alpha: value 2 is outside 0 to 1',
    'ring.count: a bare number (3); make it g(3) or p(3, min, max)',
    'post: today\'s value is not marked grounded',
    'post: the proposed value is marked grounded',
  ]);
  assert.deepEqual(paramsOf(set).map(([path]) => path), ['width', 'ring.alpha', 'post.today', 'post.proposed']);
});

test('an emission is a level of the look times a scale; frozen() freezes all the way down', () => {
  const edge = emit('neon', p(0.55, 0.35, 0.8));
  assert.equal(emissionOf(edge), look.emissive.neon * 0.55);
  assert.equal(emissionOf(edge, 0.8), look.emissive.neon * 0.8);
  assert.equal(emissionOf(emit('faint', p(1))), look.emissive.faint);
  const tree = frozen({ a: { b: { c: [1, 2] } } });
  assert.ok(Object.isFrozen(tree) && Object.isFrozen(tree.a.b) && Object.isFrozen(tree.a.b.c));
});

// ───────────────────────────── the families ─────────────────────────────

test('the look holds the eight families M01 to M08, by id, frozen', () => {
  assert.deepEqual(Object.keys(MATERIALS), [...FAMILY_IDS]);
  assert.equal(look.materials, MATERIALS);
  assert.equal(look.materialRules, MATERIAL_RULES);
  for (const [id, family] of Object.entries(MATERIALS)) {
    assert.equal(family.id, id);
    assert.ok(Object.isFrozen(family) && Object.isFrozen(family.params) && Object.isFrozen(family.colours), id);
  }
  assert.deepEqual(families.map((family) => family.name), ['Void', 'Environment wireframe', 'Holographic substrate', 'Holographic obsidian', 'Semantic glyph', 'Relation vector', 'Instrumentation', 'Targeting']);
});

test('every family Param is within its range, and no tunable number is left bare', () => {
  for (const family of families) {
    assert.deepEqual(paramsOf(family).flatMap(([path, param]) => paramProblems(param).map((problem) => `${family.id} ${path}: ${problem}`)), []);
    for (const part of ['alpha', 'fresnel', 'params', 'emission'] as const) assert.deepEqual(paramTreeProblems(family[part], `${family.id}.${part}`), []);
  }
  const count = families.reduce((total, family) => total + paramsOf(family).length, 0);
  assert.ok(count >= 60, `${count} Params across the families`);
});

test('every colour role and reference of a family is a palette key, in both themes', () => {
  for (const family of families) {
    for (const [role, key] of [...Object.entries(family.colours), ...Object.entries(family.references ?? {})]) {
      for (const theme of ['dark', 'light'] as const) assert.ok(key in PALETTE[theme], `${family.id} ${role}: "${key}" (${theme})`);
    }
  }
});

test('every emission names one of the look\'s three levels', () => {
  for (const family of families) {
    for (const [part, emission] of Object.entries(family.emission)) {
      if (emission === 'none') continue;
      assert.ok(emission.level in look.emissive, `${family.id} ${part}: ${emission.level}`);
      assert.ok(isParam(emission.scale), `${family.id} ${part}`);
    }
  }
});

test('the common rules are D6\'s: tone mapping off, bloom by layer 11 and bloomSource, the three levels, no transmission', () => {
  assert.deepEqual(MATERIAL_RULES.toneMapped, { value: false, grounded: true });
  assert.deepEqual(MATERIAL_RULES.toneMapping, { value: 'NoToneMapping', grounded: true });
  assert.deepEqual(MATERIAL_RULES.bloom, { layer: 11, partial: 'userData.bloomSource(on)', depthMask: false, grounded: true });
  assert.equal(MATERIAL_RULES.bloom.layer, look.layers.bloom);
  assert.deepEqual(MATERIAL_RULES.emission.levels, { faint: 0.35, glow: 1.25, neon: 3 });
  assert.deepEqual(MATERIAL_RULES.emission.levels, { ...look.emissive });
  assert.equal(MATERIAL_RULES.transmission.allowed, false);
  assert.ok(Object.isFrozen(MATERIAL_RULES) && Object.isFrozen(MATERIAL_RULES.bloom));
});

test('the look\'s levels keep today\'s values: the families change nothing that is drawn', () => {
  assert.deepEqual({ ...look.emissive }, { faint: 0.35, glow: 1.25, neon: 3 });
  assert.deepEqual({ ...look.bloom }, { threshold: 0.5, smoothing: 0.15, intensity: 1.6 });
  assert.deepEqual({ ...look.layers }, { base: 0, bloom: 11 });
});

const numbers = (set: Readonly<Record<string, Param>>) => Object.fromEntries(Object.entries(set).map(([key, each]) => [key, [each.value, each.min, each.max, each.grounded ? 'G' : 'P']]));

test('M01 and M02 are D6\'s and D8\'s: the void, and the wireframe drawn inside it', () => {
  const { M01, M02 } = MATERIALS;
  assert.deepEqual(M01.colours, { base: 'cyberVoid', horizon: 'cyberVoidViolet', glow: 'voidGlow' });
  assert.deepEqual(numbers(M01.alpha), { face: [1, 1, 1, 'G'] });
  assert.deepEqual(M01.params.glow, tuned(0.4, 0.15, 0.08, 0.25));
  assert.deepEqual([M01.params.hueDrift, M01.params.hueDriftPeriod], [g(0.05), g(90)]);
  assert.deepEqual(M01.depth, { host: { test: false, write: false, grounded: true } });
  assert.deepEqual(M01.renderOrder.values, { host: -1000 });
  assert.equal(M01.bloom.members, 'none');

  assert.deepEqual(M02.colours, { line: 'cyberWire', nearest: 'cyberWireHot' });
  assert.deepEqual(numbers(M02.alpha), { line: [0.18, 0.08, 0.28, 'P'] });
  assert.deepEqual(M02.emission.line, emit('faint', p(1)));
  assert.equal(M02.bloom.members, 'none');
  assert.deepEqual(M02.depth, { host: { test: false, write: false, grounded: false } });
  const m02 = M02.params;
  assert.deepEqual([m02.lineWidthPx, m02.lineFeatherPx], [p(1.0, 0.75, 1.5), p(1.5)]);
  assert.deepEqual([m02.arcs, m02.poleTiltDegrees, m02.seed], [p(5, 3, 7), p(18, 10, 30), g(20261204)]);
  assert.deepEqual([m02.meridians, m02.convergeAzimuthDegrees, m02.convergeElevationDegrees], [p(3, 2, 5), p(200), p(-35)]);
  assert.ok(valueOf(m02.arcs) + valueOf(m02.meridians) <= valueOf(m02.maxCurves), 'D8: 10 curves or fewer');
  assert.ok(m02.arcs.max + m02.meridians.max > valueOf(m02.maxCurves), 'the two ranges together can pass 10: the cap is its own rule');
  assert.deepEqual([m02.crossingPx, m02.crossingLift], [p(3), p(1.5)]);
  assert.deepEqual([m02.horizonFrom, m02.horizonTo, m02.discFade, m02.discFrom, m02.discTo, m02.zenithFrom, m02.zenithTo].map(valueOf), [-0.55, 0.1, 0.85, 0.55, 0.95, 0.6, 1.0]);
  assert.deepEqual([m02.drift, m02.luminanceCap, m02.capAlpha], [p(0.02), p(0.4, 0.25, 0.5), g(0.4)]);
  assert.deepEqual(M02.references, { cap: 'toolGreenFaint' });
});

test('M03 is D6\'s: a surface that is never a colour surface, and its violet and lavender lines', () => {
  const { M03 } = MATERIALS;
  assert.deepEqual(M03.colours, { surface: 'cyberSurface', contour: 'cyberViolet', core: 'cyberLavender' });
  assert.deepEqual(numbers(M03.alpha), { face: [0.03, 0, 0.06, 'P'], edge: [0.55, 0.35, 0.8, 'P'] });
  assert.deepEqual(M03.emission, { face: 'none', edge: emit('glow', p(0.6, 0.4, 1.0)) });
  assert.deepEqual(numbers(M03.fresnel), { rim: [0.25, 0, 0.4, 'P'] });
  assert.deepEqual(M03.depth, { host: { test: true, write: false, grounded: true } });
  assert.equal(M03.blending.mode, 'normal');
  assert.equal(M03.bloom.members, 'contour');
});

test('M04 is D6\'s and D7\'s: the two-pass obsidian gem', () => {
  const { M04 } = MATERIALS;
  assert.deepEqual(M04.colours, {
    interiorLit: 'gemDeep', interiorUnlit: 'gemGarnetDeep', faceLit: 'gemRose', faceUnlit: 'gemGarnet', edgeLit: 'gemEdgeTrue', edgeUnlit: 'gemEdgeTrueUnlit', fire: 'gemFire',
  });
  assert.deepEqual(numbers(M04.alpha), { front: [0.62, 0.5, 0.8, 'P'], back: [0.35, 0.2, 0.5, 'P'], edge: [1, 1, 1, 'P'] });
  assert.deepEqual(M04.emission, {
    faceLit: emit('faint', p(0.6, 0.3, 1.0)), faceUnlit: emit('faint', p(0.15)), edgeLit: emit('neon', p(0.55, 0.35, 0.8)), edgeUnlit: emit('glow', p(0.35)),
  });
  assert.deepEqual(numbers(M04.fresnel), { strength: [0.6, 0.3, 0.9, 'P'], power: [2.5, 1.5, 4, 'P'] });
  assert.deepEqual(M04.blending, { mode: 'normal', premultiplied: true, grounded: false });
  assert.deepEqual(M04.depth, { back: { test: true, write: false, grounded: false }, front: { test: true, write: true, grounded: false } });
  assert.deepEqual(M04.renderOrder.values, { back: 0, front: 1 });
  assert.equal(M04.bloom.members, 'edges');
  assert.deepEqual([M04.params.backEdge, M04.params.edgeWidthPx, M04.params.glint], [p(0.4, 0.25, 0.6), p(0.9, 0.6, 1.4), p(0.5, 0.3, 0.8)]);
  assert.deepEqual([M04.params.faceMix, M04.params.faceMixFresnel].map(valueOf), [0.35, 0.65]);
  assert.deepEqual([M04.params.glintPeriod, M04.params.focusTrace, M04.params.dim], [g(9), g(0.9), g(0.3)]);
  assert.deepEqual(M04.rules, { edgeHueDegrees: 6, edgeChromaShare: 0.8, minChroma: 0.04, litToUnlitEdge: 2.5, specularCap: 1, polarFrom: 0.18, polarTo: 1.2 });
});

test('M04\'s lit edge outshines its unlit edge by D7\'s 2.5 at least, by the index and by linear luminance', () => {
  const { M04 } = MATERIALS;
  const lit = { colour: M04.colours.edgeLit, emission: emissionOf(M04.emission.edgeLit), alpha: valueOf(M04.alpha.edge) };
  const unlit = { colour: M04.colours.edgeUnlit, emission: emissionOf(M04.emission.edgeUnlit), alpha: valueOf(M04.alpha.edge) };
  const byIndex = look.index(lit) / look.index(unlit);
  const byLuminance = (lit.emission * luminance(PALETTE.dark.gemEdgeTrue)) / (unlit.emission * luminance(PALETTE.dark.gemEdgeTrueUnlit));
  assert.ok(byIndex >= M04.rules.litToUnlitEdge, `by the index: ${byIndex.toFixed(2)}`);
  assert.ok(byLuminance >= M04.rules.litToUnlitEdge, `by linear luminance: ${byLuminance.toFixed(2)}`);
});

test('M05 to M08 are D6\'s: kept semantic tokens, additive relations, CSS instruments, targeting over the scene', () => {
  const { M05, M06, M07, M08 } = MATERIALS;
  assert.deepEqual(numbers(M05.fresnel), { edgeOn: [0.3, 0, 0.5, 'P'] });
  assert.deepEqual([M05.blending, M05.depth, M05.bloom.members], [{ mode: 'asToday', grounded: true }, 'asToday', 'asToday']);
  for (const key of ['toolGreenCore', 'toolGreenEdge', 'toolGreenCatalogued', 'toolGreenFaint', 'toolGreenBeam', 'tierGoldEdge', 'tierGoldHot', 'sigilNeon', 'kindNeedEdge', 'kindNeedCore', 'kindNoteEdge', 'kindNoteCore', 'statusAttention', 'statusActive', 'statusIdle', 'statusRetired', 'statusRetiredStrike']) {
    assert.ok(Object.values(M05.colours).includes(key as never), `M05 keeps ${key} (D3)`);
  }
  assert.ok(!Object.values(M05.colours).some((key) => key.startsWith('cyber') || key.startsWith('gem')), 'M05 takes no cyber or gem colour: it must not adopt M04');

  assert.deepEqual(M06.colours, { serve: 'serveArc', oneHop: 'beamOne', twoHop: 'beamNear', ribbon: 'ribbon' });
  assert.deepEqual([M06.blending, M06.depth, M06.bloom.members], [{ mode: 'additive', grounded: true }, { host: { test: true, write: false, grounded: true } }, 'all']);

  assert.deepEqual(M07.colours, { glass: 'cyberGlass', edge: 'hudEdge', hot: 'hudNeon', text: 'cyberText', textMute: 'cyberTextMute' });
  assert.deepEqual(numbers(M07.alpha), { glass: [0.86, 0.78, 0.92, 'P'], rim: [0.5, 0.5, 0.5, 'P'] });
  assert.deepEqual([M07.blending.mode, M07.depth, M07.bloom.members], ['css', 'none', 'none']);
  assert.deepEqual([M07.params.cornerClipPx, M07.params.blurPx, M07.params.hotRim, M07.params.hoverMs, M07.params.chipLiftPx, M07.params.textFloorPx], [p(6, 0, 8), g(6), g(0.85), g(180), g(3), g(11)]);

  assert.deepEqual(M08.colours, { reticle: 'reticle', ring: 'cyberText', ticks: 'focusHaloAccent' });
  assert.deepEqual(numbers(M08.alpha), { edge: [0.95, 0.95, 0.95, 'G'] });
  assert.deepEqual(M08.params.lineWidthPx, tuned(1.6, 1.25, 1.0, 1.6));
  assert.deepEqual([M08.depth, M08.renderOrder.values, M08.bloom.members], [{ host: { test: false, write: false, grounded: true } }, { reticle: 20, halo: 19 }, 'none']);
});

test('no family but the semantic ones draws with a status colour: cyan, the attention magenta and the idle teal stay reserved (D3)', () => {
  const reserved = ['statusActive', 'statusAttention', 'statusIdle'];
  for (const family of [MATERIALS.M01, MATERIALS.M02, MATERIALS.M03, MATERIALS.M04, MATERIALS.M07]) {
    assert.deepEqual(Object.values(family.colours).filter((key) => reserved.includes(key)), [], family.id);
  }
});

// ───────────────────────────── which family each entry is filed under ─────────────────────────────

test('ASSET_FAMILIES lists the registry\'s 43 entries exactly, and every code a family names is one of them', () => {
  const codes = REGISTRY.map((record) => record.code);
  assert.equal(codes.length, 44); // 49 (L9.6 and L9.7 added by the owner's request, 2026-12-07) less L0.2, L0.3, L1.2 and L7.3 (spec revision 3, D2) and L3.3 (the owner, 2026-12-07)
  assert.deepEqual(Object.keys(ASSET_FAMILIES).sort(), [...codes].sort());
  for (const family of families) for (const code of family.assets) assert.ok(codes.includes(code), `${family.id} names ${code}`);
  for (const [code, { family, also }] of Object.entries(ASSET_FAMILIES)) {
    for (const id of [family, also]) assert.ok(id === null || id === undefined || FAMILY_IDS.includes(id), `${code}: ${id}`);
  }
  assert.deepEqual(familyOf('L0.1'), { family: 'M01', also: 'M02', note: 'M01 + M02' });
  assert.equal(familyOf('L4.1').family, 'M04');
  assert.equal(familyOf('L3.4').family, null);
  assert.throws(() => familyOf('L1.1'), /lists no entry "L1.1"/, 'disc-dust stays removed');
  for (const code of ['L0.2', 'L0.3', 'L1.2', 'L3.3', 'L7.3']) assert.throws(() => familyOf(code), /lists no entry/, `${code} removed (spec revision 3, D2)`);
  // the DOM overlays are instruments, the effects have no family, and nothing else is DOM
  for (const record of REGISTRY) {
    const { family } = familyOf(record.code);
    if (record.drawnBy === 'effect') assert.equal(family, null, record.code);
    if (record.drawnBy === 'dom' && record.code !== 'L8.8') assert.equal(family, 'M07', record.code);
    if (record.drawnBy === 'three') assert.notEqual(family, 'M07', record.code);
  }
});
