// Ticket 12: needs and free notes can be told apart from tools, and from each other, by silhouette
// alone. Each kind's geometry is projected face-on (the way its billboard, or the star's spin, shows
// it) onto an occupancy grid over its own bounding square; the measured facts are its aspect
// (height over width), its enclosed holes and its overlap with the other kinds' silhouettes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { crystalGeometry } from '../l5-tool-star/factory.ts';
import { scrollFacets } from '../l5-free-note/form.ts';
import { facetedGeometry, overlap, silhouette } from './facets.ts';
import { ankhFacets } from './form.ts';

const star = silhouette(crystalGeometry());
const hollow = silhouette(facetedGeometry(ankhFacets()), 64, (part) => part === 0);
const filled = silhouette(facetedGeometry(ankhFacets()));
const note = silhouette(facetedGeometry(scrollFacets()));

test('the three kinds differ in aspect: the ankh tall, the star a diamond, the scroll wide and low', () => {
  assert.ok(hollow.aspect > 1.45, `need ${hollow.aspect.toFixed(2)}`);
  assert.ok(star.aspect > 1.1 && star.aspect < 1.4, `star ${star.aspect.toFixed(2)}`);
  assert.ok(note.aspect < 0.6, `note ${note.aspect.toFixed(2)}`);
});

test('only the need has a hole in its silhouette, hollow or filled', () => {
  assert.equal(hollow.holes, 1);
  assert.ok(filled.holes >= 1, `filled: ${filled.holes} hole(s)`);
  assert.equal(star.holes, 0);
  assert.equal(note.holes, 0);
});

test('no two kinds share their outline (overlap of the face-on silhouettes under 0.6)', () => {
  const pairs = { 'star/need': overlap(star, hollow), 'star/note': overlap(star, note), 'need/note': overlap(hollow, note), 'star/filled need': overlap(star, filled) };
  for (const [pair, iou] of Object.entries(pairs)) assert.ok(iou < 0.6, `${pair}: ${iou.toFixed(2)}`);
});
