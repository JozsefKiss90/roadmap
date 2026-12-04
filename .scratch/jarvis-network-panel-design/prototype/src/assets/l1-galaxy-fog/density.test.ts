/** L1.2 galaxy-fog: the density profile the shader draws is zero inside the reserved centre and densest mid-disc. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CENTRE_RADIUS, RADII } from '../../layout/index.ts';
import { FOG_BREATH_PERIOD_S, breathOf, fogDensity } from './density.ts';

test('zero density everywhere inside the reserved centre radius, at any breath', () => {
  for (const breath of [0, 0.5, 1, 1.5]) {
    for (let r = 0; r <= CENTRE_RADIUS; r += 0.5) assert.equal(fogDensity(r, breath), 0, `r=${r}, breath=${breath}`);
  }
});

test('densest mid-disc: the peak lies between the inner and outer guide rings, and the rim is thin', () => {
  let peakR = 0, peak = 0;
  for (let r = 0; r <= 600; r += 1) {
    const d = fogDensity(r, 1);
    if (d > peak) { peak = d; peakR = r; }
  }
  assert.ok(peakR > RADII.guideRings[0] && peakR < RADII.guideRings[2], `peak at r=${peakR}`);
  assert.ok(peak > 0.9 && peak <= 1);
  assert.ok(fogDensity(RADII.plateOuter, 1) < 0.35 * peak);
  assert.equal(fogDensity(520, 1), 0);
});

test('the breath swings once every 12 seconds around 1, and holds at 1 under reduced motion', () => {
  assert.equal(FOG_BREATH_PERIOD_S, 12);
  assert.ok(Math.abs(breathOf(0, false) - breathOf(12, false)) < 1e-12);
  assert.notEqual(breathOf(3, false), breathOf(9, false));
  assert.equal(breathOf(3, true), 1);
  assert.equal(breathOf(7.7, true), 1);
});
