/**
 * The look's generated textures, rasterised in plain code (raster.ts): no canvas, no font, no
 * network. Each is white with its coverage in alpha, so an asset tints it with a palette colour.
 *
 *   - glyphAtlas: the 12 zodiac signs and the numerals N, I to VII, one 128 px cell each, in an
 *     8 × 4 grid (1024 × 512). Find a cell with `look.glyph(name)` (its UV rect, v up).
 *   - meander: one period of a Greek-key meander, tiling along u (RepeatWrapping on S).
 *   - starSprite: a soft radial star with faint four-point spikes, 64 × 64.
 *
 * The textures are made lazily, on first read of `look.textures.<name>`, and once: every asset
 * shares them and none disposes them, so an asset that never reads one never uploads it.
 */
import * as THREE from 'three';
import type { GlyphCell } from '../contract.ts';
import { ZODIAC } from '../layout/rings.ts';
import { NUMERALS, ZODIAC_PATHS, numeralPaths } from './glyphs.ts';
import { blank, stroke } from './raster.ts';
import type { Path, Raster } from './raster.ts';

/** The atlas grid. */
export const ATLAS = { cell: 128, cols: 8, rows: 4, width: 1024, height: 512 } as const;

/** Every glyph in the atlas, in cell order: the signs from Aries, then N, I to VII. */
export const GLYPH_NAMES: readonly string[] = [...ZODIAC.map(([sign]) => sign), ...NUMERALS];

/** The stroke width of a glyph, as a share of its cell. */
const GLYPH_STROKE = 0.05;

export function glyphCell(name: string): GlyphCell {
  const index = GLYPH_NAMES.indexOf(name);
  if (index < 0) throw new Error(`The glyph atlas holds no glyph "${name}"; it holds ${GLYPH_NAMES.join(', ')}.`);
  const col = index % ATLAS.cols;
  const row = Math.floor(index / ATLAS.cols);
  return {
    name,
    index,
    col,
    row,
    u0: col / ATLAS.cols,
    u1: (col + 1) / ATLAS.cols,
    v0: 1 - (row + 1) / ATLAS.rows,
    v1: 1 - row / ATLAS.rows,
  };
}

function pathsOf(name: string): readonly Path[] {
  return ZODIAC_PATHS[name] ?? numeralPaths(name);
}

let atlasRaster: Raster | null = null;
/** The glyph atlas, rows top-down. Made once. */
export function glyphAtlasRaster(): Raster {
  if (atlasRaster) return atlasRaster;
  const raster = blank(ATLAS.width, ATLAS.height);
  for (const name of GLYPH_NAMES) {
    const { col, row } = glyphCell(name);
    const x0 = col * ATLAS.cell;
    const y0 = row * ATLAS.cell;
    const scaled = pathsOf(name).map((path) => path.map(([x, y]) => [x0 + x * ATLAS.cell, y0 + y * ATLAS.cell] as const));
    stroke(raster, scaled, GLYPH_STROKE * ATLAS.cell, { x0, y0, x1: x0 + ATLAS.cell, y1: y0 + ATLAS.cell });
  }
  atlasRaster = raster;
  return raster;
}

/** The meander's grid: one period is 5 units wide; the key is 5 units tall inside a 7-unit strip. */
const MEANDER_UNIT = 24;
/** One period of a running Greek key, in grid units (y down), from the bottom-left back to the bottom. */
const MEANDER_KEY: Path = [[0, 5], [0, 0], [4, 0], [4, 3], [2, 3], [2, 2], [3, 2], [3, 1], [1, 1], [1, 5], [5, 5]];

let meanderMade: Raster | null = null;
/** One period of the meander strip, 120 × 168 px, rows top-down. Tiles along x. */
export function meanderRaster(): Raster {
  if (meanderMade) return meanderMade;
  const width = 5 * MEANDER_UNIT;
  const height = 7 * MEANDER_UNIT;
  const raster = blank(width, height);
  // The key's lines sit on unit centres, one unit of margin above and below.
  const path = MEANDER_KEY.map(([x, y]) => [(x + 0.5) * MEANDER_UNIT, (y + 1.5) * MEANDER_UNIT] as const);
  stroke(raster, [path], MEANDER_UNIT * 0.42, undefined, width);
  meanderMade = raster;
  return raster;
}

const STAR_SIZE = 64;
let starMade: Raster | null = null;
/** The starfield sprite, 64 × 64: a gaussian core, a soft halo and faint four-point spikes. */
export function starSpriteRaster(): Raster {
  if (starMade) return starMade;
  const raster = blank(STAR_SIZE, STAR_SIZE);
  const c = STAR_SIZE / 2;
  const edge = c - 1;
  for (let y = 0; y < STAR_SIZE; y += 1) {
    for (let x = 0; x < STAR_SIZE; x += 1) {
      // Pixel centres measured from the grid's centre, so the sprite is exactly four-fold symmetric.
      const dx = x + 0.5 - c;
      const dy = y + 0.5 - c;
      const r = Math.hypot(dx, dy) / edge;
      if (r >= 1) continue;
      const core = Math.exp(-(r * r) / 0.006);
      const halo = 0.35 * Math.exp(-(r * r) / 0.06);
      const spikes = 0.25 * (Math.exp(-Math.abs(dx) / 0.9) + Math.exp(-Math.abs(dy) / 0.9)) * (1 - r);
      const fade = 1 - r * r;
      const alpha = Math.min(1, (core + halo + spikes) * fade);
      const at = (y * STAR_SIZE + x) * 4;
      raster.data.set([255, 255, 255, Math.round(alpha * 255)], at);
    }
  }
  // The four centre pixels share the peak; lift them to full.
  for (const [x, y] of [[c - 1, c - 1], [c, c - 1], [c - 1, c], [c, c]] as const) raster.data[(y * STAR_SIZE + x) * 4 + 3] = 255;
  starMade = raster;
  return raster;
}

/** A raster as a three.js texture: rows flipped to GL order (v up), white, coverage in alpha. */
function toTexture(raster: Raster, name: string): THREE.DataTexture {
  const flipped = new Uint8Array(raster.data.length);
  const row = raster.width * 4;
  for (let y = 0; y < raster.height; y += 1) flipped.set(raster.data.subarray(y * row, (y + 1) * row), (raster.height - 1 - y) * row);
  const texture = new THREE.DataTexture(flipped, raster.width, raster.height, THREE.RGBAFormat, THREE.UnsignedByteType);
  texture.name = `look:${name}`;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

const made = new Map<string, THREE.Texture>();
const makers: Record<string, () => THREE.Texture> = {
  glyphAtlas: () => toTexture(glyphAtlasRaster(), 'glyphAtlas'),
  meander: () => {
    const texture = toTexture(meanderRaster(), 'meander');
    texture.wrapS = THREE.RepeatWrapping;
    return texture;
  },
  starSprite: () => toTexture(starSpriteRaster(), 'starSprite'),
};

/** The names of the textures made so far (for the laziness check). */
export function madeTextures(): string[] {
  return [...made.keys()];
}

/** `look.textures`: one lazy getter per texture, each made on first read and shared after. */
export const sharedTextures: Readonly<Record<string, THREE.Texture>> = Object.defineProperties(
  {},
  Object.fromEntries(
    Object.entries(makers).map(([name, make]) => [
      name,
      {
        enumerable: true,
        get() {
          let texture = made.get(name);
          if (!texture) {
            texture = make();
            made.set(name, texture);
          }
          return texture;
        },
      },
    ]),
  ),
);
