/**
 * The look's colour science (oklab.ts), in plain Node, against values published elsewhere: the
 * sRGB transfer function, relative luminance, OKLab and OKLCH (the values CSS Color 4 gives for
 * the sRGB primaries), CIE L*, and the lighter-at-the-same-hue rule the gem edges are derived by
 * (spec D4, D7).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  cieLightness, hexToLinear, hexToSrgb, hueDistance, inGamut, lighterAtHue, linearToOklab, linearToSrgb, luminance, oklab, oklabLightness, oklabToLinear,
  oklch, oklchToHex, srgbToLinear,
} from './oklab.ts';
import { lab } from './lab.ts';

const near = (a: number, b: number, by: number) => Math.abs(a - b) <= by;

test('a hex colour reads as sRGB and as linear light; anything but six hex digits is refused', () => {
  assert.deepEqual(hexToSrgb('#FF8000'), [1, 128 / 255, 0]);
  assert.deepEqual(hexToLinear('#000000'), [0, 0, 0]);
  assert.deepEqual(hexToLinear('#FFFFFF'), [1, 1, 1]);
  // sRGB mid grey 128 is 21.6% linear light
  assert.ok(near(hexToLinear('#808080')[0], 0.2158, 5e-4));
  for (const bad of ['#FFF', 'FFFFFF', '#GGGGGG', '#FFFFFF00', '']) assert.throws(() => hexToSrgb(bad), /not a six-digit hex colour/, bad);
  // 1e-7: the published two-piece curve does not quite meet itself at the join
  for (const c of [0, 0.001, 0.04045, 0.2, 0.5, 1]) assert.ok(near(linearToSrgb(srgbToLinear(c)), c, 1e-7), `the transfer function inverts at ${c}`);
});

test('relative luminance is the Rec. 709 weighting of linear light', () => {
  assert.equal(luminance('#000000'), 0);
  assert.ok(near(luminance('#FFFFFF'), 1, 1e-12));
  assert.ok(near(luminance('#FF0000'), 0.2126, 1e-12));
  assert.ok(near(luminance('#00FF00'), 0.7152, 1e-12));
  assert.ok(near(luminance('#0000FF'), 0.0722, 1e-12));
});

test('OKLab agrees with the published values for white, black and the sRGB primaries', () => {
  const white = oklab('#FFFFFF');
  assert.ok(near(white[0], 1, 1e-6) && near(white[1], 0, 1e-6) && near(white[2], 0, 1e-6), white.join(' '));
  assert.deepEqual(oklab('#000000').map((v) => Math.abs(v)), [0, 0, 0]);
  // the sRGB primaries, as CSS Color 4 gives them in oklch()
  for (const [hex, L, C, h] of [['#FF0000', 0.628, 0.2577, 29.23], ['#00FF00', 0.8664, 0.2948, 142.5], ['#0000FF', 0.452, 0.3132, 264.05]] as const) {
    const got = oklch(hex);
    assert.ok(near(got.L, L, 5e-4) && near(got.C, C, 5e-4) && near(got.h, h, 0.05), `${hex}: ${got.L} ${got.C} ${got.h}`);
  }
  assert.equal(oklabLightness('#FF0000'), oklab('#FF0000')[0]);
  for (const rgb of [[0.2, 0.5, 0.9], [1, 1, 1], [0.01, 0.02, 0.03]] as const) {
    const back = oklabToLinear(linearToOklab(rgb));
    assert.ok(back.every((c, i) => near(c, rgb[i]!, 1e-6)), `${rgb} came back as ${back}`);
  }
});

test('OKLCH is the polar form: hue in 0 to 360, and a hex colour survives the round trip', () => {
  for (const hex of ['#E62AA0', '#8A2468', '#A6FF4D', '#29F0FF', '#030307', '#C2A8FF', '#FFFFFF', '#000000']) {
    const lch = oklch(hex);
    assert.ok(lch.h >= 0 && lch.h < 360 && lch.C >= 0, hex);
    assert.equal(oklchToHex(lch), hex);
    assert.ok(inGamut(lch, 1e-6), hex);
  }
  assert.equal(inGamut({ L: 0.7, C: 0.4, h: 350 }), false, 'no sRGB colour is that saturated');
  assert.throws(() => oklchToHex({ L: 0.7, C: 0.4, h: 350 }), /outside the sRGB gamut/);
});

test('CIE L* is lab.ts\'s, and the hue distance wraps', () => {
  assert.equal(cieLightness('#FF0000'), lab('#FF0000')[0]);
  assert.ok(near(cieLightness('#FFFFFF'), 100, 1e-3) && cieLightness('#000000') === 0);
  assert.ok(near(cieLightness('#777777'), 50, 0.5));
  assert.equal(hueDistance(350, 10), 20);
  assert.equal(hueDistance(10, 350), 20);
  assert.equal(hueDistance(90, 270), 180);
  assert.equal(hueDistance(725, 5), 0);
});

test('lighterAtHue keeps hue and chroma and raises CIE L* by what is asked, or by what the gamut holds', () => {
  const garnet = lighterAtHue('#8A2468', 14);
  assert.equal(garnet.clamped, false);
  assert.ok(near(garnet.lift, 14, 1e-6), String(garnet.lift));
  assert.ok(near(garnet.lch.h, oklch('#8A2468').h, 1e-9) && near(garnet.lch.C, oklch('#8A2468').C, 1e-12));
  assert.ok(near(cieLightness(garnet.hex) - cieLightness('#8A2468'), 14, 0.3), 'the rounded hex holds the lift');

  // sRGB holds no colour at this rose's hue and chroma 18 L* lighter: the lift stops at the gamut's edge
  const rose = lighterAtHue('#E62AA0', 18);
  assert.equal(rose.clamped, true);
  assert.ok(rose.lift > 7 && rose.lift < 9, String(rose.lift));
  assert.ok(near(rose.lch.C, oklch('#E62AA0').C, 1e-12), 'chroma is never traded for lightness');
  assert.ok(inGamut(rose.lch, 1e-6));
  assert.equal(inGamut({ ...rose.lch, L: rose.lch.L + 0.005 }), false, 'and it is the lightest the gamut holds');
  assert.equal(lighterAtHue('#8A2468', 0).hex, '#8A2468', 'no lift, no change');
});
