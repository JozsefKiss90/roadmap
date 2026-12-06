// L5.5: the free note's form `[designed: 37]`: a flat wire square tile with one folded corner,
// squared to the disc's radius at its place, and the note's style mapping.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { noteStyle, noteTileSegments } from './form.ts';
import own from '../../look/assets/l5-free-note.ts';

const at = [3, 0.05, 4] as const; // radial direction (0.6, 0.8)
const key = (p: readonly number[]) => p.map((v) => v.toFixed(6)).join(',');

test('the tile is flat: every segment lies at the note height', () => {
  const segs = noteTileSegments(at, 0.035, 0.35);
  for (const [a, b] of segs) assert.ok(Math.abs(a[1] - at[1]) < 1e-12 && Math.abs(b[1] - at[1]) < 1e-12);
});

test('the outline is a closed square with one corner cut; the fold is a triangle on that cut', () => {
  const segs = noteTileSegments(at, 0.035, 0.35);
  assert.equal(segs.length, 7, 'five outline edges and two fold edges');
  const degree = new Map<string, number>();
  for (const [a, b] of segs) for (const p of [a, b]) degree.set(key(p), (degree.get(key(p)) ?? 0) + 1);
  // the two ends of the cut carry the fold too (degree 3); the fold's inner corner has degree 2, as the three whole corners
  const counts = [...degree.values()].sort();
  assert.deepEqual(counts, [2, 2, 2, 2, 3, 3]);
  // squared to the radius: its extent along the radial and the tangent is the half-size each way
  const R = [0.6, 0.8], T = [-0.8, 0.6];
  const pts = segs.flatMap(([a, b]) => [a, b]);
  const along = (d: number[]) => pts.map((p) => (p[0] - at[0]) * d[0]! + (p[2] - at[2]) * d[1]!);
  for (const d of [R, T]) {
    assert.ok(Math.abs(Math.max(...along(d)) - 0.035) < 1e-9 && Math.abs(Math.min(...along(d)) + 0.035) < 1e-9);
  }
  // the cut is on the outer corner: no point reaches both the outer edge and the tangent's far edge
  assert.ok(!pts.some((p) => {
    const r = (p[0] - at[0]) * R[0]! + (p[2] - at[2]) * R[1]!, t = (p[0] - at[0]) * T[0]! + (p[2] - at[2]) * T[1]!;
    return Math.abs(r - 0.035) < 1e-9 && Math.abs(t - 0.035) < 1e-9;
  }));
});

test('style: the D10 alpha at rest; hover lifts it; the legend recedes and dims it', () => {
  const P = own.params;
  const rest = noteStyle(false, 0, P);
  assert.equal(rest.alpha, 0.8);
  assert.equal(rest.widthPx, 1);
  assert.ok(noteStyle(true, 0, P).alpha > rest.alpha && noteStyle(true, 0, P).haloAlpha > rest.haloAlpha);
  assert.ok(noteStyle(false, 1, P).alpha < rest.alpha && noteStyle(false, 2, P).alpha < noteStyle(false, 1, P).alpha);
});
