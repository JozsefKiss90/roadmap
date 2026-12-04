/**
 * The generated textures, held at the shared look's public face: the glyph atlas holds every
 * sign and numeral, each in its own clean cell; the meander strip tiles; the star sprite is a
 * centred radial glow; and all three are made lazily, once, in code, with no network and no font.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { ZODIAC, roman } from '../layout/index.ts';
import { ATLAS, GLYPH_NAMES, glyphAtlasRaster, look, madeTextures, meanderRaster, starSpriteRaster } from './index.ts';
import type { Raster } from './index.ts';

const alphaAt = (r: Raster, x: number, y: number) => r.data[(y * r.width + x) * 4 + 3]!;

/** A cell's coverage, as a list of alpha values, read top-down from the raster. */
function cellAlpha(r: Raster, name: string): number[] {
  const { col, row } = look.glyph(name);
  const out: number[] = [];
  for (let y = 0; y < ATLAS.cell; y += 1) for (let x = 0; x < ATLAS.cell; x += 1) out.push(alphaAt(r, col * ATLAS.cell + x, row * ATLAS.cell + y));
  return out;
}

test('the atlas holds the 12 zodiac signs and the numerals for T0 to T7 (N, I to VII), nothing else', () => {
  const expected = [...ZODIAC.map(([sign]) => sign), ...Array.from({ length: 8 }, (_, k) => roman(`T${k}`))];
  assert.deepEqual([...GLYPH_NAMES].sort(), [...expected].sort());
  assert.deepEqual(expected.slice(12), ['N', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII']);
});

test('a glyph lookup gives its cell and a UV rect inside [0, 1], one cell big, v up', () => {
  const aries = look.glyph('Aries');
  assert.deepEqual([aries.col, aries.row, aries.index], [0, 0, 0]);
  // Row 0 is the top of the image, so its UV rect is at the top of v.
  assert.equal(aries.v1, 1);
  assert.equal(aries.u0, 0);
  assert.equal(aries.u1 - aries.u0, ATLAS.cell / ATLAS.width);
  assert.equal(aries.v1 - aries.v0, ATLAS.cell / ATLAS.height);
  const seven = look.glyph('VII');
  assert.ok(seven.u0 >= 0 && seven.u1 <= 1 && seven.v0 >= 0 && seven.v1 <= 1);
  assert.throws(() => look.glyph('Ophiuchus'), /no glyph/);
  assert.throws(() => look.glyph('♈'), /no glyph/);
});

test('every glyph cell holds a mark of its own: inked, clear of its cell edge, and unlike every other', () => {
  const atlas = glyphAtlasRaster();
  assert.equal(atlas.width, ATLAS.width);
  assert.equal(atlas.height, ATLAS.height);
  const cells = GLYPH_NAMES.map((name) => [name, cellAlpha(atlas, name)] as const);
  for (const [name, alpha] of cells) {
    const inked = alpha.filter((a) => a > 128).length;
    assert.ok(inked > ATLAS.cell * ATLAS.cell * 0.02, `${name} has ink (${inked} px)`);
    const margin = 4;
    const bleed = alpha.filter((a, i) => {
      const x = i % ATLAS.cell;
      const y = Math.floor(i / ATLAS.cell);
      return a > 0 && (x < margin || y < margin || x >= ATLAS.cell - margin || y >= ATLAS.cell - margin);
    }).length;
    assert.equal(bleed, 0, `${name} stays inside its cell`);
  }
  for (const [i, [a, pa]] of cells.entries()) {
    for (const [b, pb] of cells.slice(i + 1)) {
      const differ = pa.filter((v, k) => Math.abs(v - pb[k]!) > 128).length;
      assert.ok(differ > ATLAS.cell * 2, `${a} and ${b} differ (${differ} px)`);
    }
  }
  // Unused cells are empty.
  const used = new Set(GLYPH_NAMES.map((n) => look.glyph(n).index));
  for (let index = 0; index < ATLAS.cols * ATLAS.rows; index += 1) {
    if (used.has(index)) continue;
    const col = index % ATLAS.cols;
    const row = Math.floor(index / ATLAS.cols);
    for (let y = 0; y < ATLAS.cell; y += 4) for (let x = 0; x < ATLAS.cell; x += 4) assert.equal(alphaAt(atlas, col * ATLAS.cell + x, row * ATLAS.cell + y), 0);
  }
});

test('the numerals are built from strokes: VII has more ink than V, and III more than II more than I', () => {
  const atlas = glyphAtlasRaster();
  const ink = (n: string) => cellAlpha(atlas, n).reduce((s, a) => s + a, 0);
  assert.ok(ink('VII') > ink('VI') && ink('VI') > ink('V'));
  assert.ok(ink('III') > ink('II') && ink('II') > ink('I'));
});

test('the meander strip tiles: its first and last columns join, and it is inked in a band with clear rails', () => {
  const strip = meanderRaster();
  let seam = 0;
  let inked = 0;
  for (let y = 0; y < strip.height; y += 1) {
    seam = Math.max(seam, Math.abs(alphaAt(strip, 0, y) - alphaAt(strip, strip.width - 1, y)));
    for (let x = 0; x < strip.width; x += 1) if (alphaAt(strip, x, y) > 128) inked += 1;
  }
  // Adjacent columns inside the strip differ by up to this much too; the seam is no worse.
  let inner = 0;
  for (let y = 0; y < strip.height; y += 1) for (let x = 0; x + 1 < strip.width; x += 1) inner = Math.max(inner, Math.abs(alphaAt(strip, x, y) - alphaAt(strip, x + 1, y)));
  assert.ok(seam <= inner, `seam ${seam} against inner ${inner}`);
  assert.ok(inked > strip.width * strip.height * 0.15 && inked < strip.width * strip.height * 0.6, `ink ${inked}`);
  for (let x = 0; x < strip.width; x += 1) assert.equal(alphaAt(strip, x, 0), 0, 'top row clear');
});

test('the star sprite is a centred radial glow: bright core, clear corners, four-fold symmetric, falling off outward', () => {
  const star = starSpriteRaster();
  const n = star.width;
  assert.equal(star.height, n);
  const c = n / 2;
  assert.ok(alphaAt(star, c, c) > 240);
  assert.equal(alphaAt(star, 0, 0), 0);
  assert.equal(alphaAt(star, n - 1, n - 1), 0);
  for (let y = 0; y < n; y += 3) for (let x = 0; x < n; x += 3) {
    // Rotation by 90° about the centre of the pixel grid: (x, y) -> (n-1-y, x).
    assert.ok(Math.abs(alphaAt(star, x, y) - alphaAt(star, n - 1 - y, x)) <= 1, `${x},${y}`);
  }
  let last = 256;
  for (let x = c; x < n; x += 1) {
    const a = alphaAt(star, x, c);
    assert.ok(a <= last, 'falls off along the ray');
    last = a;
  }
});

test('the look serves the three textures lazily, once each, as three.js textures with no image fetched', () => {
  assert.deepEqual(madeTextures(), [], 'nothing is made before it is asked for');
  const names = Object.keys(look.textures).sort();
  assert.deepEqual(madeTextures(), [], 'listing the names makes nothing');
  assert.deepEqual(names, ['glyphAtlas', 'meander', 'starSprite']);
  const atlas = look.textures.glyphAtlas!;
  assert.equal(atlas, look.textures.glyphAtlas, 'the same texture every time');
  assert.ok(atlas instanceof THREE.DataTexture);
  assert.equal((atlas.image as { width: number }).width, ATLAS.width);
  const meander = look.textures.meander!;
  assert.equal(meander.wrapS, THREE.RepeatWrapping);
  assert.ok(look.textures.starSprite instanceof THREE.DataTexture);
  assert.deepEqual(madeTextures().sort(), ['glyphAtlas', 'meander', 'starSprite']);
});
