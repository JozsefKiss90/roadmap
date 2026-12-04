/**
 * The direction's palette rules, held at the shared look's public face (src/look/index.ts).
 * The four decision-class colours below are copied from the repo's DESIGN.md (Colors, Tertiary),
 * the source ADR 0005 names; they are the independent truth the palette is held against.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { look, PALETTE, PALETTE_GROUPS } from './index.ts';

const DESIGN_MD_DECISION_CLASSES = {
  classCommitted: '#00EE1B',
  classPlanned: '#33CAFF',
  classOptional: '#A49BC4',
  classGuarded: '#FF537C',
} as const;

/** sRGB hex to CIE L*a*b* (D65), written here independently of the look. */
function lab(hex: string): [number, number, number] {
  const n = Number.parseInt(hex.slice(1), 16);
  const lin = [n >> 16, (n >> 8) & 255, n & 255].map((c) => {
    const s = c / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  const [r, g, b] = lin;
  const x = (0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047;
  const y = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  const z = (0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883;
  const f = (t: number) => (t > 216 / 24389 ? Math.cbrt(t) : (24389 / 27) * t / 116 + 16 / 116);
  return [116 * f(y) - 16, 500 * (f(x) - f(y)), 200 * (f(y) - f(z))];
}
const deltaE = (a: string, b: string) => Math.hypot(...lab(a).map((v, i) => v - lab(b)[i]!));

/** The smallest CIE76 distance a node-kind colour may sit from a decision-class colour. */
const MIN_DELTA_E = 20;

test('the lab conversion agrees with known values (so the distance rule measures something)', () => {
  assert.ok(deltaE('#FFFFFF', '#FFFFFF') < 1e-9);
  const [l, a, b] = lab('#FF0000');
  assert.ok(Math.abs(l - 53.24) < 0.1 && Math.abs(a - 80.09) < 0.2 && Math.abs(b - 67.2) < 0.2);
  assert.ok(deltaE('#000000', '#FFFFFF') > 99.9);
});

test('the four decision-class colours are recorded as DESIGN.md has them, the same in both themes', () => {
  for (const theme of ['dark', 'light'] as const) {
    for (const [name, hex] of Object.entries(DESIGN_MD_DECISION_CLASSES)) {
      assert.equal((PALETTE[theme] as Record<string, string>)[name]?.toUpperCase(), hex, `${theme} ${name}`);
    }
  }
});

test('every node kind has named colours in both themes', () => {
  for (const kind of ['Tool', 'Need', 'Cluster', 'Tier', 'Note']) {
    const names = Object.keys(PALETTE.dark).filter((name) => name.startsWith(`kind${kind}`));
    assert.ok(names.length >= 2, `kind${kind}: a core or body and a neon edge`);
  }
});

test('no node-kind colour reuses a decision-class colour (ADR 0005), in either theme', () => {
  const near: string[] = [];
  for (const theme of ['dark', 'light'] as const) {
    for (const [name, hex] of Object.entries(PALETTE[theme])) {
      // the tool star and tier plate v2 colours (ticket 19) are node-kind colours too
      if (!/^(kind|toolGreen|tierGold)/.test(name)) continue;
      for (const [cls, classHex] of Object.entries(DESIGN_MD_DECISION_CLASSES)) {
        const d = deltaE(hex, classHex);
        if (d < MIN_DELTA_E) near.push(`${theme} ${name} ${hex} is ΔE ${d.toFixed(1)} from ${cls} ${classHex}`);
      }
    }
  }
  assert.deepEqual(near, []);
});

test('the five kinds read apart from each other by their neon edge colour too', () => {
  for (const theme of ['dark', 'light'] as const) {
    const edges = ['kindToolEdge', 'kindNeedEdge', 'kindClusterEdge', 'kindTierEdge', 'kindNoteEdge'].map((n) => [n, (PALETTE[theme] as Record<string, string>)[n]!] as const);
    for (const [i, [a, ha]] of edges.entries()) {
      for (const [b, hb] of edges.slice(i + 1)) assert.ok(deltaE(ha, hb) >= MIN_DELTA_E, `${theme} ${a} and ${b}`);
    }
  }
});

test('the green tool star (ticket 19) reads apart from the violet scene, the liveness marks and the needs', () => {
  for (const theme of ['dark', 'light'] as const) {
    const p = PALETTE[theme] as Record<string, string>;
    for (const other of ['kindToolEdge', 'kindNeedEdge', 'statusIdle', 'statusActive', 'statusAttention', 'tierGoldEdge', 'dustViolet', 'fogViolet']) {
      assert.ok(deltaE(p.toolGreenEdge!, p[other]!) >= MIN_DELTA_E, `${theme} toolGreenEdge and ${other}: ΔE ${deltaE(p.toolGreenEdge!, p[other]!).toFixed(1)}`);
    }
  }
});

test('the palette names an entry for every status, structure element and atmosphere layer in the spec', () => {
  const required = [
    // L0 void and L1 atmosphere
    'voidDeep', 'voidHorizon', 'voidGlow', 'voidVignette', 'starWhite', 'starCyan', 'starMagenta', 'nebulaMagenta', 'nebulaTeal',
    'shootingStar', 'dustViolet', 'dustOrange', 'fogViolet', 'lightSky', 'lightGround', 'lightKey', 'lightRim', 'rimGlowMagenta', 'rimGlowCyan',
    // L2 to L4 structure
    'plateGlass', 'plateGlassAlt', 'plateEdge', 'plateGlow', 'notesPlate', 'meanderGold', 'bezelIvory', 'bezelGold', 'sigilNeon',
    'ringIvory', 'orbitHalo', 'centreBoundary', 'cartoucheStone', 'cartoucheOutline', 'cartoucheLit', 'constellationTint',
    // L6 statuses
    'statusImplemented', 'statusRaisedBeam', 'statusCatalogued', 'statusFaint', 'statusRetired', 'statusRetiredStrike',
    'statusAttention', 'statusActive', 'statusIdle',
    // L7 cross-references, L8 overlays, L9 grade
    'serveArc', 'beamOne', 'beamNear', 'ribbon', 'reticle', 'focusHalo', 'focusHaloAccent', 'gradeVignette', 'gradeFringeWarm', 'gradeFringeCool',
  ];
  for (const theme of ['dark', 'light'] as const) {
    const missing = required.filter((name) => !(name in PALETTE[theme]));
    assert.deepEqual(missing, [], theme);
  }
});

test('every palette value is a six-digit hex colour', () => {
  for (const theme of ['dark', 'light'] as const) {
    for (const [name, hex] of Object.entries(PALETTE[theme])) assert.match(hex, /^#[0-9A-Fa-f]{6}$/, `${theme} ${name}`);
  }
});

test('emissive levels rise from faint to neon, and only glow and neon clear the bloom threshold', () => {
  const { faint, glow, neon } = look.emissive;
  assert.ok(faint < glow && glow < neon);
  assert.ok(faint < look.bloom.threshold, 'faint never blooms');
  assert.ok(glow > look.bloom.threshold && neon > glow * 1.5, 'glow blooms softly, neon strongly');
  assert.notEqual(look.layers.bloom, look.layers.base);
  assert.ok(look.layers.bloom > 0 && look.layers.bloom < 32, 'a three.js layer is 0 to 31');
});

test('the palette groups list every colour exactly once, so the direction sheet shows the whole palette', () => {
  const listed = PALETTE_GROUPS.flatMap((group) => group.names);
  assert.equal(new Set(listed).size, listed.length, 'no colour listed twice');
  assert.deepEqual([...listed].sort(), Object.keys(PALETTE.dark).sort());
});

test('the effects tiers:the low tier drops bloom and keeps fewer layers', () => {
  assert.equal(look.effects.high.bloom, true);
  assert.equal(look.effects.low.bloom, false);
  assert.ok(look.effects.low.starShells < look.effects.high.starShells);
  assert.equal(look.effects.low.nebula, false);
  assert.deepEqual(look.defaults, { reduced: false, tier: 'high', theme: 'dark' });
});
