import { test } from 'node:test';
import assert from 'node:assert/strict';
import mock from '../../data/mock.json' with { type: 'json' };
import { galaxyLayout, RADII, S, type MockData } from '../../layout/index.ts';
import { meanderStrips } from './strips.ts';

const layout = galaxyLayout(mock as unknown as MockData);
const strips = meanderStrips(layout.wedges, 0.1);
const angleOf = (x: number, z: number) => { const a = Math.atan2(x, -z); return a < 0 ? a + 2 * Math.PI : a; };

test('two strips per wedge, the notes wedge included, each naming its wedge', () => {
  assert.equal(strips.length, 18);
  for (const w of layout.wedges) assert.equal(strips.filter((s) => s.wedge === w.id).length, 2, w.id);
});

test('every strip lies flat on y = 0, inside its own wedge, from the plate inner radius to the outer', () => {
  for (const s of strips) {
    const w = layout.wedges.find((x) => x.id === s.wedge)!;
    for (const [x, y, z] of s.corners) {
      assert.equal(y, 0);
      const a = angleOf(x, z), r = Math.hypot(x, z) / S;
      assert.ok(a >= w.a0 - 1e-9 && a <= w.a1 + 1e-9, `${s.wedge} corner at angle ${a} outside ${w.a0}..${w.a1}`);
      assert.ok(r >= RADII.plateInner - 1e-6 && r <= RADII.plateOuter + 1e-6, `${s.wedge} corner at r ${r}`);
    }
  }
});

test('a strip is as wide as asked and its pattern repeats along it in whole key periods (5 by 7)', () => {
  for (const s of strips) {
    const [p0, p1, , p3] = s.corners;
    const along = Math.hypot(p1[0] - p0[0], p1[2] - p0[2]);
    const across = Math.hypot(p3[0] - p0[0], p3[2] - p0[2]);
    assert.ok(Math.abs(across - 0.1) < 1e-9, `width ${across}`);
    assert.equal(s.periods, Math.round(along / (0.1 * 5 / 7)));
  }
});
