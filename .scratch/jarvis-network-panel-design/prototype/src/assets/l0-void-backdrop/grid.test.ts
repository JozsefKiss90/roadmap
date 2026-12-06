/**
 * L0.1 v3's ground grid (spec revision 3, D8; ticket 33), in plain Node through `gridAt`, the CPU
 * twin of the fragment shader's lattice: it shows only below the horizon, fades with distance, and
 * fades out before its cells get denser than a pixel can hold (no moiré). And its colour stays at
 * most half the catalogued voxel's in luminance (AC-8).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PALETTE } from '../../look/palette.ts';
import { gridAt } from './grid.ts';

const camera = [0, 10.32, 13] as const; // HOME: distance 16.6, polar 0.9
const toward = (x: number, y: number, z: number) => {
  const d = [x - camera[0], y - camera[1], z - camera[2]], n = Math.hypot(...d);
  return d.map((v) => v / n) as [number, number, number];
};
/** On a grid line (x = 0) of the ground plane y = −9, with a fine footprint (0.02 cells a pixel). */
const onLine = (z: number, cellsPerPx = 0.02) => gridAt(camera, toward(0, -9, z), cellsPerPx);

test('the grid shows on a line of the ground below the horizon, and not between lines', () => {
  assert.ok(onLine(-4).line > 0.9, 'on the line x = 0');
  assert.equal(gridAt(camera, toward(0.8, -9, -4), 0.02).line, 0, 'half a cell away');
  assert.ok(onLine(-4).strength > 0.3);
});

test('nothing above the horizon', () => {
  assert.equal(gridAt(camera, toward(0, 12, -40), 0.02).strength, 0);
  assert.equal(gridAt(camera, [0, 0.01, -1], 0.02).strength, 0);
});

test('it fades with distance: nearer lines are stronger, and the far ground shows none', () => {
  const near = onLine(0), mid = onLine(-12), far = onLine(-60);
  assert.ok(near.strength > mid.strength && mid.strength > 0, `${near.strength} > ${mid.strength} > 0`);
  assert.equal(far.strength, 0, 'beyond the far fade');
});

test('no moiré: once a pixel spans half a cell, the lattice is gone', () => {
  assert.ok(onLine(-4, 0.1).strength > 0);
  assert.equal(onLine(-4, 0.5).strength, 0);
  assert.equal(onLine(-4, 2).strength, 0);
});

test('the grid\'s nearest colour is at most half the catalogued voxel\'s luminance', () => {
  const lin = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  const Y = (hex: string) => { const n = parseInt(hex.slice(1), 16); return 0.2126 * lin((n >> 16) / 255) + 0.7152 * lin(((n >> 8) & 255) / 255) + 0.0722 * lin((n & 255) / 255); };
  assert.ok(Y(PALETTE.dark.spaceGridNear) <= 0.5 * Y(PALETTE.dark.voxelCatalogued), `${Y(PALETTE.dark.spaceGridNear)} against ${Y(PALETTE.dark.voxelCatalogued)}`);
});
