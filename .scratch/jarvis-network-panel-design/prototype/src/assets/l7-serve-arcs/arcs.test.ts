// L7.1 and L7.2 v2 (ticket 38): which serve arcs a hover or focus draws, and how an arc's segments are styled.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { arcSegmentStyles, servedArcsOf, type PulseShape } from './arcs.ts';
import { valueOf } from '../../look/index.ts';
import beams from '../../look/assets/l7-focus-beams.ts';

const PAIRS: [string, string][] = [['tool:a', 'N1'], ['tool:a', 'N2'], ['tool:b', 'N2'], ['tool:c', 'N3']];
const CLUSTER: Record<string, string> = { 'tool:a': '1A', 'tool:b': '1A', 'tool:c': '2B' };
const clusterOf = (id: string) => CLUSTER[id] ?? null;

test('at rest (no hover, no focus) no serve arc is drawn', () => {
  assert.deepEqual(servedArcsOf(PAIRS, [null, undefined, ''], clusterOf), []);
});

test('a tool draws its own serve arcs, a need the arcs of the tools that serve it', () => {
  assert.deepEqual(servedArcsOf(PAIRS, ['tool:a'], clusterOf), [['tool:a', 'N1'], ['tool:a', 'N2']]);
  assert.deepEqual(servedArcsOf(PAIRS, ['N2'], clusterOf), [['tool:a', 'N2'], ['tool:b', 'N2']]);
});

test('a cluster draws the serve arcs of its member tools', () => {
  assert.deepEqual(servedArcsOf(PAIRS, ['1A'], clusterOf), [['tool:a', 'N1'], ['tool:a', 'N2'], ['tool:b', 'N2']]);
});

test('a hover and a focus together draw both sets, each arc once, in the data order', () => {
  assert.deepEqual(servedArcsOf(PAIRS, ['N2', 'tool:c'], clusterOf), [['tool:a', 'N2'], ['tool:b', 'N2'], ['tool:c', 'N3']]);
  assert.deepEqual(servedArcsOf(PAIRS, ['tool:a', 'N2'], clusterOf), [['tool:a', 'N1'], ['tool:a', 'N2'], ['tool:b', 'N2']]);
});

const BASE = { segments: 4, alpha: 0.8, haloAlpha: 0.1 };
/** The pulse shape L7.2 draws with, from its look file. */
const SHAPE: PulseShape = {
  span: valueOf(beams.params.pulse.span), speed: valueOf(beams.params.pulse.speed),
  riseFrom: valueOf(beams.params.pulse.riseFrom), peak: valueOf(beams.params.pulse.peak),
};

test('a fully grown solid arc draws every segment at its alpha and halo', () => {
  assert.deepEqual(arcSegmentStyles({ ...BASE, grow: 1, dashed: false, pulse: 0, time: 0, seed: 0, pulseGain: 1 }),
    [{ alpha: 0.8, haloAlpha: 0.1 }, { alpha: 0.8, haloAlpha: 0.1 }, { alpha: 0.8, haloAlpha: 0.1 }, { alpha: 0.8, haloAlpha: 0.1 }]);
});

test('a dashed arc draws every other segment: on, off, on, off', () => {
  const s = arcSegmentStyles({ ...BASE, grow: 1, dashed: true, pulse: 0, time: 0, seed: 0, pulseGain: 1 });
  assert.deepEqual(s.map((x) => x.alpha), [0.8, 0, 0.8, 0]);
});

test('a growing arc draws only the segments up to how far it has grown from its start', () => {
  assert.deepEqual(arcSegmentStyles({ ...BASE, grow: 0.5, dashed: false, pulse: 0, time: 0, seed: 0, pulseGain: 1 }).map((x) => x.alpha), [0.8, 0.8, 0, 0]);
  assert.deepEqual(arcSegmentStyles({ ...BASE, grow: 0, dashed: false, pulse: 0, time: 0, seed: 0, pulseGain: 1 }).map((x) => x.alpha), [0, 0, 0, 0]);
});

test('a pulse brightens some segment above the base and never dims one; with pulses off it is the base', () => {
  const lit = arcSegmentStyles({ segments: 20, alpha: 0.5, haloAlpha: 0, grow: 1, dashed: false, pulse: 1, time: 0.3, seed: 0.2, pulseGain: 1, shape: SHAPE });
  assert.ok(lit.some((x) => x.alpha > 0.5) && lit.every((x) => x.alpha >= 0.5 && x.alpha <= 1));
  const off = arcSegmentStyles({ segments: 20, alpha: 0.5, haloAlpha: 0, grow: 1, dashed: false, pulse: 0, time: 0.3, seed: 0.2, pulseGain: 1, shape: SHAPE });
  assert.ok(off.every((x) => x.alpha === 0.5));
});
