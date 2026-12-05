/**
 * The shared GLSL chunks (glsl.ts), as far as Node can hold them: their shape, and the hash's
 * TypeScript twin. That they compile, and what they return on a GPU, is scripts/check-glsl-21.mjs.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { curveGlsl, facetEdgeGlsl, fresnelGlsl, GLSL, hashGlsl, hashOf, hashU, lineGlsl, look, lookGlsl, pixelGlsl } from './index.ts';

test('the look hands out the chunks by name, each a string, frozen', () => {
  assert.deepEqual(Object.keys(GLSL), ['pixel', 'line', 'fresnel', 'facetEdge', 'curve', 'hash', 'all']);
  assert.equal(look.glsl, GLSL);
  assert.ok(Object.isFrozen(GLSL));
  assert.deepEqual([GLSL.pixel, GLSL.line, GLSL.fresnel, GLSL.facetEdge, GLSL.curve, GLSL.hash, GLSL.all], [pixelGlsl, lineGlsl, fresnelGlsl, facetEdgeGlsl, curveGlsl, hashGlsl, lookGlsl]);
});

test('each chunk defines the functions it promises, behind an include guard, and carries the chunks it needs', () => {
  const promised: Record<string, string[]> = {
    pixel: ['lookPx'],
    line: ['lookPx', 'lookLinePx', 'lookLine'],
    fresnel: ['lookFresnel'],
    facetEdge: ['lookPx', 'lookLinePx', 'lookFacetEdge'],
    curve: ['lookPx', 'lookDirection', 'lookTiltedPole', 'lookArcPx', 'lookMeridianPx'],
    hash: ['lookHashU', 'lookHash'],
    all: ['lookPx', 'lookLinePx', 'lookLine', 'lookFresnel', 'lookFacetEdge', 'lookDirection', 'lookTiltedPole', 'lookArcPx', 'lookMeridianPx', 'lookHashU', 'lookHash'],
  };
  for (const [name, functions] of Object.entries(promised)) {
    const chunk = (GLSL as Record<string, string>)[name]!;
    for (const each of functions) assert.match(chunk, new RegExp(`\\b${each}\\s*\\(`), `${name} defines ${each}`);
    assert.equal(chunk.match(/#ifndef LOOK_/g)?.length, chunk.match(/#endif/g)?.length, `${name}: every guard closes`);
  }
});

test('no chunk loops over data or reads a texture', () => {
  assert.doesNotMatch(lookGlsl, /\b(for|while|do)\s*[({]/);
  assert.doesNotMatch(lookGlsl, /texture\w*\s*\(|texelFetch\s*\(|sampler/);
});

test('the hash in TypeScript: 32 bits, the same for the same input, spread over 0 to 1', () => {
  assert.equal(hashU(0), 0, 'the mixer keeps 0');
  assert.equal(hashU(1), hashU(1));
  assert.notEqual(hashU(1), hashU(2));
  for (const x of [1, 2, 20261204, 2 ** 32 - 1, -1]) assert.ok(Number.isInteger(hashU(x)) && hashU(x) >= 0 && hashU(x) < 2 ** 32, String(x));
  assert.equal(hashU(-1), hashU(2 ** 32 - 1), 'inputs are read as unsigned 32-bit');
  const values = Array.from({ length: 1000 }, (_, n) => hashOf(n, 20261204));
  assert.ok(values.every((value) => value >= 0 && value < 1));
  assert.equal(new Set(values).size, 1000);
  const mean = values.reduce((sum, value) => sum + value, 0) / values.length;
  assert.ok(Math.abs(mean - 0.5) < 0.03, `mean ${mean}`);
  for (let decile = 0; decile < 10; decile += 1) {
    const held = values.filter((value) => Math.floor(value * 10) === decile).length;
    assert.ok(held > 60 && held < 140, `decile ${decile} holds ${held} of 1000`);
  }
  assert.notEqual(hashOf(3, 20261204), hashOf(3, 20261205), 'another seed, another family');
});
