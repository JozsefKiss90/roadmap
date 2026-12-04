/** L1.4 rim-glow: which arc a hover tints, and the band's place beyond the cluster ring. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import mock from '../../data/mock.json' with { type: 'json' };
import { galaxyLayout, RADII, type MockData } from '../../layout/index.ts';
import { RIM_BAND, hoveredArc } from './arc.ts';

const { wedges } = galaxyLayout(mock as unknown as MockData);

test('hovering a tier tints exactly that tier wedge\'s arc', () => {
  const t3 = wedges.find((w) => w.id === 'T3')!;
  assert.deepEqual(hoveredArc(wedges, 'T3'), { id: 'T3', a0: t3.a0, a1: t3.a1 });
});

test('no arc is tinted with no hover, a node hover or the notes wedge', () => {
  assert.equal(hoveredArc(wedges, null), null);
  assert.equal(hoveredArc(wedges, undefined), null);
  assert.equal(hoveredArc(wedges, 'notes'), null);
  assert.equal(hoveredArc(wedges, 'some-tool-id'), null);
});

test('the band lies beyond the cluster ring and the plates, inside the outer orbit', () => {
  assert.ok(RIM_BAND.inner > RADII.cellOuter && RIM_BAND.inner >= RADII.plateOuter);
  assert.ok(RIM_BAND.outer < RADII.halos[1]);
});
