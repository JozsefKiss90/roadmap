/**
 * Ticket 39 (spec revision 3, D12): the HUD in the direction frame's language, in plain Node. The
 * tier chip's label (a digit, the code-free short name, the code kept for assistive tech only) and
 * the HUD's colour roles and numbers as the frame draws them.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { D6_ROLES, valueOf } from '../look/index.ts';
import { HEADER_ROLES, HUD_LOOKS, HUD_ROLES, SWATCH_ROLES, hudNumbers, paletteCss } from './theme.ts';
import { tierDigit, wedgeLabel } from './overlays.ts';
import type { MetaContext } from './context.ts';

test('a tier chip leads with its digit: T0 is 0, T7 is 7; anything else has none', () => {
  assert.deepEqual(['T0', 'T1', 'T5', 'T7'].map(tierDigit), ['0', '1', '5', '7']);
  assert.equal(tierDigit('notes'), '');
  assert.equal(tierDigit('Tx'), '');
});

const ctx = { notes: [{}, {}], data: { tiers: [{ id: 'T7', label: 'Autonomous experimentation and research loops' }] } } as unknown as MetaContext;

test('the tier label: the digit (hidden from assistive tech), the code for assistive tech only, then the short name; no Roman numeral', () => {
  const html = wedgeLabel(ctx, 'T7');
  assert.match(html, /^<i class="num" aria-hidden="true">7<\/i>/);
  assert.match(html, /<b class="code">T7<\/b>/, 'the code stays in the accessible name');
  assert.match(html, /<span class="nm">Autonomous experimentat…<\/span>$/);
  assert.doesNotMatch(html, />VII</);
  assert.equal(wedgeLabel(ctx, 'notes'), 'notes <b>2</b>');
});

test('the HUD roles are the D6 hud.* roles, the tier digit is tier.amber and the galaxy word pale (D6, D12)', () => {
  assert.equal(HUD_ROLES['hud-glass'], D6_ROLES['hud.glass']);
  assert.equal(HUD_ROLES['hud-edge'], D6_ROLES['hud.edge']);
  assert.equal(HUD_ROLES['hud-neon'], D6_ROLES['hud.neon']);
  assert.equal(HUD_ROLES['hud-text'], D6_ROLES['hud.text']);
  assert.equal(HUD_ROLES['hud-mute'], D6_ROLES['hud.mute']);
  assert.equal(HUD_ROLES['hud-code'], D6_ROLES['hud.mute']);
  assert.equal(HUD_ROLES['hud-numeral'], D6_ROLES['tier.amber']);
  assert.equal(HUD_ROLES['hud-word'], D6_ROLES['hud.text']);
  assert.equal(HUD_ROLES['hud-value'], D6_ROLES['hud.text']);
});

test('the swatches are the new scene\'s colours: voxel tool, wire need, crystal cluster, amber tier, ice note (D6, tickets 34 to 37)', () => {
  assert.equal(SWATCH_ROLES['k-tool'], D6_ROLES['voxel.lit']);
  assert.equal(SWATCH_ROLES['k-need'], D6_ROLES['need.vivid']);
  assert.equal(SWATCH_ROLES['k-cluster'], D6_ROLES['crystal.edge']);
  assert.equal(SWATCH_ROLES['k-tier'], D6_ROLES['tier.amber']);
  assert.equal(SWATCH_ROLES['k-note'], D6_ROLES['hud.text']);
  assert.equal(SWATCH_ROLES['k-attention'], D6_ROLES['tier.amber']);
  assert.equal(SWATCH_ROLES['k-active'], D6_ROLES['tile.hot']);
  assert.equal(SWATCH_ROLES['k-idle'], D6_ROLES['tile.base']);
  assert.equal(SWATCH_ROLES['k-retired'], D6_ROLES['structure.dim']);
});

test('the frame\'s numbers (D12): chip and key rims at 45 %, glass at 88 %, no bracket arm, a 6 px clipped corner; the galaxy word tracked 0.12 em with no glow', () => {
  const n = hudNumbers();
  for (const prefix of ['chip', 'ctl']) {
    assert.equal(n[`${prefix}-rim-alpha`], '45%', prefix);
    assert.equal(n[`${prefix}-glass-alpha`], '88%', prefix);
    assert.equal(n[`${prefix}-bracket-arm`], '0px', prefix);
    assert.equal(n[`${prefix}-corner-clip`], '6px', prefix);
  }
  assert.equal(n['word-tracking'], '0.12em');
  assert.deepEqual(Object.keys(n).filter((k) => k.startsWith('word-glow')), [], 'the word has no glow numbers: no text shadow');
  assert.equal(n['chip-edge-inset'], '2px');
  assert.ok(Object.values(HUD_LOOKS).every((own) => own.fixed.face === 'JetBrains Mono'), 'every HUD overlay, the galaxy word included, is mono');
  assert.ok(valueOf(HUD_LOOKS.chip.params.textPx) >= 11);
});

test('the header (L8.8, ruling R4): the HUD glass and edge in the dark page theme; the page\'s own roles in the light one', () => {
  assert.equal(HEADER_ROLES.dark['rh-glass'], D6_ROLES['hud.glass']);
  assert.equal(HEADER_ROLES.dark['rh-edge'], D6_ROLES['hud.edge']);
  assert.equal(HEADER_ROLES.dark['rh-ink'], D6_ROLES['hud.text']);
  assert.equal(HEADER_ROLES.dark['rh-mute'], D6_ROLES['hud.mute']);
  assert.deepEqual(HEADER_ROLES.light, { 'rh-glass': 'metaPanel', 'rh-edge': 'metaPanel', 'rh-ink': 'metaInk', 'rh-mute': 'metaMute', 'rh-dot': 'metaMark' });
  const css = paletteCss();
  assert.match(css, /\[data-theme=light\]\{[^}]*--rh-glass:/);
  assert.match(css, /\[data-theme=dark\],\.hud,\.g-labels\{[^}]*--rh-glass:/);
});
