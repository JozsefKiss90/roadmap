import { test } from 'node:test';
import assert from 'node:assert/strict';
import mock from '../../data/mock.json' with { type: 'json' };
import { galaxyLayout, sigilRing, type MockData } from '../../layout/index.ts';
import { look } from '../../look/index.ts';
import { sigilGlyphs } from './glyphs.ts';

const glyphs = sigilGlyphs(sigilRing(galaxyLayout(mock as unknown as MockData)));

test('each of the eight tiers carries its numeral and its zodiac sign; T0 reads N', () => {
  assert.equal(glyphs.length, 16);
  const of = (tier: string) => glyphs.filter((g) => g.tier === tier).map((g) => g.glyph);
  assert.deepEqual(of('T0'), ['N', 'Aries']);
  assert.deepEqual(of('T3'), ['III', 'Cancer']);
  assert.deepEqual(of('T7'), ['VII', 'Scorpio']);
  for (const g of glyphs) assert.doesNotThrow(() => look.glyph(g.glyph), g.glyph);
});

test('every glyph sits on y = 0 on the bezel ring, its top turned toward the centre', () => {
  for (const g of glyphs) {
    assert.equal(g.world[1], 0);
    assert.ok(Math.abs(Math.hypot(g.world[0], g.world[2]) - 4.62) < 1e-9);
    // the quad's local up (-z) turned by `turn` about y points from the glyph to the centre
    const up = [-Math.sin(g.turn), -Math.cos(g.turn)];
    const toCentre = [-g.world[0] / 4.62, -g.world[2] / 4.62];
    assert.ok(Math.abs(up[0]! - toCentre[0]!) < 1e-9 && Math.abs(up[1]! - toCentre[1]!) < 1e-9, `${g.tier} ${g.glyph}`);
  }
});
