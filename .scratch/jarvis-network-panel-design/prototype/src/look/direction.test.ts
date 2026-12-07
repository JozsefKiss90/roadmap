/**
 * The direction's palette rules, held at the shared look's public face (src/look/index.ts).
 * The four decision-class colours below are copied from the repo's DESIGN.md (Colors, Tertiary),
 * the source ADR 0005 names; they are the independent truth the palette is held against.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CYBER_NAMES, D6_ROLES, DIRECTION_NAMES, look, PALETTE, PALETTE_GROUPS, RETIRED_STRUCTURE_KEYS } from './index.ts';
import { cieLightness, hueDistance, inGamut, lighterAtHue, luminance, oklabLightness, oklch } from './oklab.ts';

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

// ───────────────────────────── the cyberspace redesign (spec D3, D4, D7, D11) ─────────────────────────────

/** The D4 table: key and value, in the spec's order. The two gem edges are derived (see below). */
const D4_VALUES = {
  cyberVoid: '#030307',
  cyberVoidViolet: '#0B0618',
  cyberSurface: '#141024',
  cyberWire: '#514080',
  cyberWireHot: '#7A63C2',
  cyberViolet: '#905CFF',
  cyberLavender: '#C2A8FF',
  cyberText: '#DCD7F4',
  cyberTextMute: '#8F88B3',
  cyberGlass: '#07050F',
} as const;
const GEM_EDGES = [
  // [the edge, the face tint it belongs to, the CIE L* rise D4 names for it]
  ['gemEdgeTrue', 'gemRose', 18],
  ['gemEdgeTrueUnlit', 'gemGarnet', 14],
] as const;
/** The keys the environment and the structure draw with (D3): never near a status colour. */
const ENVIRONMENT_KEYS = ['cyberVoid', 'cyberVoidViolet', 'cyberSurface', 'cyberWire', 'cyberWireHot', 'cyberViolet', 'cyberLavender'] as const;

test('the cyber group is the palette\'s heading before the direction frame\'s (spec revision 3, D6), with the D4 keys in the spec\'s order', () => {
  const names = [...Object.keys(D4_VALUES), 'gemEdgeTrue', 'gemEdgeTrueUnlit'];
  assert.deepEqual([...CYBER_NAMES], names);
  for (const theme of ['dark', 'light'] as const) assert.deepEqual(Object.keys(PALETTE[theme]).slice(-names.length - DIRECTION_NAMES.length, -DIRECTION_NAMES.length), names, theme);
  const group = PALETTE_GROUPS[PALETTE_GROUPS.length - 2]!;
  assert.deepEqual([...group.names], names);
  assert.match(group.title, /Cyberspace redesign/);
  assert.equal(PALETTE_GROUPS.filter((each) => each.names.some((name) => name.startsWith('cyber'))).length, 1, 'one group holds them all');
});

/** The cyber keys the light scene paints (L9.7, the owner's request of 2026-12-07): the fog, the veils and the starfield's tint. */
const LIGHT_SCENE_CYBER = ['cyberVoidViolet', 'cyberWire', 'cyberViolet', 'cyberLavender'];

test('every cyber key holds the same value in both themes (D11), but the four the light scene paints (L9.7), and the D4 values are the spec\'s', () => {
  for (const name of CYBER_NAMES) if (!LIGHT_SCENE_CYBER.includes(name)) assert.equal(PALETTE.light[name], PALETTE.dark[name], name);
  for (const name of LIGHT_SCENE_CYBER) assert.notEqual(PALETTE.light[name as keyof typeof PALETTE.light], PALETTE.dark[name as keyof typeof PALETTE.dark], name);
  for (const [name, hex] of Object.entries(D4_VALUES)) assert.equal(PALETTE.dark[name as keyof typeof D4_VALUES], hex, name);
});

test('the redesign renamed and reordered no existing key, and the colours the spec keeps (D3) hold their values', () => {
  for (const theme of ['dark', 'light'] as const) {
    const before = Object.keys(PALETTE[theme]).slice(0, -CYBER_NAMES.length - DIRECTION_NAMES.length);
    assert.deepEqual([before[0], before[before.length - 1]], ['stage', 'archEdgeLine'], theme);
    assert.ok(!before.some((name) => name.startsWith('cyber') || name.startsWith('gemEdgeTrue')), theme);
  }
  const kept = {
    toolGreenCore: '#EAFFD9', toolGreenEdge: '#A6FF4D', toolGreenCatalogued: '#4F6B45', toolGreenFaint: '#344530', toolGreenBeam: '#9DFF6E',
    tierGoldEdge: '#FFC94A', tierGoldHot: '#FFE08A', sigilNeon: '#FFC23D', hudNumeral: '#E2BE6A',
    gemRose: '#E62AA0', gemGarnet: '#8A2468', gemFire: '#FF4FB8', gemEdge: '#FF9CD9',
    kindNeedEdge: '#1F8FFF', kindNeedCore: '#C9D6FF', kindNoteEdge: '#F2B3C6', kindNoteCore: '#F2E4CC',
    statusAttention: '#FF2E7E', statusActive: '#29F0FF', statusIdle: '#3FB8A4', statusRetired: '#7D838F', statusRetiredStrike: '#B3303F',
    serveArc: '#8F6BFF', beamOne: '#3CF4FF', beamNear: '#FF4FD8', ribbon: '#7A5CFF', reticle: '#E6FFFF', focusHaloAccent: '#3CF4FF',
  } as const;
  for (const [name, hex] of Object.entries(kept)) assert.equal(PALETTE.dark[name as keyof typeof kept], hex, name);
});

test('the gem edge rule (D7), in OKLCH: the edge within 6 degrees of its face tint\'s hue, at least 0.8 of its chroma, never white, in gamut', () => {
  for (const theme of ['dark', 'light'] as const) {
    for (const [edgeName, faceName] of GEM_EDGES) {
      // the edges are the same in both themes; each is held to the DARK face tint, the one the scene draws (D11)
      const edge = oklch(PALETTE[theme][edgeName]), face = oklch(PALETTE.dark[faceName]);
      const hue = hueDistance(edge.h, face.h);
      assert.ok(hue <= 6, `${theme} ${edgeName}: hue ${edge.h.toFixed(2)} is ${hue.toFixed(2)} degrees from ${faceName} ${face.h.toFixed(2)}`);
      assert.ok(edge.C >= 0.8 * face.C, `${theme} ${edgeName}: chroma ${edge.C.toFixed(4)} is under 0.8 of ${faceName}'s ${face.C.toFixed(4)}`);
      assert.ok(edge.C >= 0.04, `${theme} ${edgeName}: chroma ${edge.C.toFixed(4)} reads as white`);
      assert.ok(inGamut(edge, 0.5 / 255), `${theme} ${edgeName} is outside sRGB`);
    }
  }
});

test('each gem edge is its face tint\'s own colour, lighter: derived by the look\'s rule, at the same or a higher chroma (D4)', () => {
  for (const [edgeName, faceName, lift] of GEM_EDGES) {
    const derived = lighterAtHue(PALETTE.dark[faceName], lift);
    assert.equal(PALETTE.dark[edgeName], derived.hex, `${edgeName} is lighterAtHue(${faceName}, ${lift})`);
    const edge = oklch(PALETTE.dark[edgeName]), face = oklch(PALETTE.dark[faceName]);
    assert.ok(cieLightness(PALETTE.dark[edgeName]) > cieLightness(PALETTE.dark[faceName]) + 7, `${edgeName} is lighter than ${faceName}`);
    assert.ok(edge.C >= face.C, `${edgeName}: chroma ${edge.C.toFixed(4)} against ${faceName}'s ${face.C.toFixed(4)}`);
  }
  // The unlit edge reaches the whole CIE L* +14. The lit edge cannot reach +18: sRGB holds no
  // colour at gemRose's hue and chroma that light, so it stops at the gamut's edge, about +8.
  assert.equal(lighterAtHue(PALETTE.dark.gemGarnet, 14).clamped, false);
  const lit = lighterAtHue(PALETTE.dark.gemRose, 18);
  assert.equal(lit.clamped, true);
  assert.ok(lit.lift > 7.5 && lit.lift < 8.5, `the lit edge rises by CIE L* ${lit.lift.toFixed(2)}`);
});

test('no gem colour role is white: every colour the obsidian gem draws with has a chroma of 0.04 or more (D7)', () => {
  for (const [role, key] of Object.entries(look.materials.M04.colours)) {
    const { C } = oklch(PALETTE.dark[key]);
    assert.ok(C >= look.materials.M04.rules.minChroma, `${role} ${key}: chroma ${C.toFixed(4)}`);
  }
});

test('the two gem edges keep ΔE 20 from the four decision classes (ADR 0005)', () => {
  for (const [edgeName] of GEM_EDGES) {
    for (const [cls, classHex] of Object.entries(DESIGN_MD_DECISION_CLASSES)) {
      const d = deltaE(PALETTE.dark[edgeName], classHex);
      assert.ok(d >= MIN_DELTA_E, `${edgeName} is ΔE ${d.toFixed(1)} from ${cls}`);
    }
  }
});

test('no environment or structure key is near a reserved status colour: ΔE 20 from active and attention, ΔE 15 from idle (D3)', () => {
  const near: string[] = [];
  // the cyber keys are the same in both themes; the status colours are not, so both are held
  for (const theme of ['dark', 'light'] as const) {
    for (const name of ENVIRONMENT_KEYS) {
      for (const [status, least] of [['statusActive', 20], ['statusAttention', 20], ['statusIdle', 15]] as const) {
        const d = deltaE(PALETTE.dark[name], PALETTE[theme][status]);
        if (d < least) near.push(`${name} is ΔE ${d.toFixed(1)} from the ${theme} ${status} (at least ${least})`);
      }
    }
  }
  assert.deepEqual(near, []);
});

test('cyberWireHot is at most 1.5 times cyberWire in OKLab lightness, and lighter than it', () => {
  // Which lightness: OKLab L, the lightness of the D12 luminance index (report.ts), so that the
  // crossing lift D8 allows ("toward cyberWireHot at most 1.5×") is 1.5 at most on the very scale
  // the wireframe's cap is checked on. D4 writes "luminance": in linear luminance Y the pair is
  // 2.43 apart and in CIE L* 1.52, both over 1.5 (the failure message prints all three).
  const hot = PALETTE.dark.cyberWireHot, wire = PALETTE.dark.cyberWire;
  const ratio = oklabLightness(hot) / oklabLightness(wire);
  const others = `linear luminance ${(luminance(hot) / luminance(wire)).toFixed(3)}, CIE L* ${(cieLightness(hot) / cieLightness(wire)).toFixed(3)}`;
  assert.ok(ratio > 1 && ratio <= 1.5, `OKLab lightness ratio ${ratio.toFixed(3)} (${others})`);
  assert.equal(look.materials.M02.params.crossingLift.value, 1.5);
  // and the lift, as the index sees it at equal emission and alpha, is the same ratio
  const index = (colour: string) => look.index({ colour, emission: look.emissive.faint, alpha: 0.18 });
  assert.ok(Math.abs(index('cyberWireHot') / index('cyberWire') - ratio) < 1e-12);
});

test('the scene theme is dark (D11, owner decision O5)', () => {
  assert.equal(look.sceneTheme, 'dark');
});

// ───────────────────────────── spec revision 3: the direction frame's roles (D6, ticket 32) ─────────────────────────────

/** The D6 table: role and the frame's hex. tier.amber is tierGoldEdge [G], held by its own test above. */
const D6_VALUES: Record<string, string> = {
  'space.void': '#030307', 'space.gridFar': '#1B2633', 'space.gridNear': '#2C3B4B', 'platform.face': '#06090D', 'structure.dim': '#55687A',
  'tile.base': '#1A6F80', 'tile.hot': '#3FE0F0', 'pixel.line': '#2FB8D0', 'authority.core': '#6E52D8', 'authority.edge': '#3E2C8C',
  'crystal.interior': '#0E0820', 'crystal.tint': '#3B2380', 'crystal.edge': '#C9B6FF', 'crystal.edgeUnlit': '#5E4E98',
  'crystal.node': '#F0EAFF', 'crystal.speck': '#9A84FF', 'orbit.speck': '#D8CCFF',
  'voxel.lit': '#A4FF3E', 'voxel.edge': '#7FF6FF', 'voxel.catalogued': '#2C7F66', 'bar.off': '#16323A', 'need.wire': '#5FA8FF',
  'hud.glass': '#04070B', 'hud.edge': '#A9BACB', 'hud.neon': '#DCE6EF', 'hud.text': '#D6E0EA', 'hud.mute': '#8494A4',
  // the owner's recolour (2026-12-07): spokes, dial and needs in the authority ring's violets and an electric blue, brackets amber
  'spoke.base': '#4636A8', 'spoke.hot': '#9C86FF', 'dial.lit': '#C455FF', 'dial.off': '#251A5E', 'dial.edge': '#EBB8FF', 'dial.lift': '#4A34B0',
  'bracket.violet': '#C455FF', 'need.vivid': '#3DB4FF',
  // recolour 2 (the owner's second request, 2026-12-07): the brackets in the lit dial's violet; the unlit crystals deeper and more saturated
  'crystal.edgeUnlitVivid': '#6234E6', 'crystal.interiorUnlit': '#0A0318', 'crystal.tintUnlit': '#3C14A8',
  // the centre sphere (L3.4 v3, the owner's request of 2026-12-07): the brief's cyan-teal and electric aqua, and white
  'sphere.teal': '#1CE8B5', 'sphere.aqua': '#00F0FF', 'sphere.hot': '#FFFFFF',
};

test('every D6 role exists in both themes; the dark theme holds the direction frame\'s value', () => {
  assert.deepEqual(Object.keys(D6_ROLES).sort(), [...Object.keys(D6_VALUES), 'tier.amber'].sort());
  for (const [role, hex] of Object.entries(D6_VALUES)) {
    const key = D6_ROLES[role]!;
    assert.equal(PALETTE.dark[key], hex, `${role} (${key})`);
    assert.match(PALETTE.light[key], /^#[0-9A-F]{6}$/, `${role} (${key}), light`);
  }
  assert.equal(D6_ROLES['tier.amber'], 'tierGoldEdge');
});

test('L9.7 light scene: the void and what sat next to it turn to paper; every lit role keeps its hue, deeper, so it stands off the paper', () => {
  const L = (hex: string) => oklch(hex).L;
  assert.ok(L(PALETTE.light.spaceVoid) > 0.9, `the paper: ${PALETTE.light.spaceVoid}`);
  for (const key of DIRECTION_NAMES) {
    const dark = oklch(PALETTE.dark[key]), light = oklch(PALETTE.light[key]);
    // the void's neighbours (darker than L 0.32 on the void) are mirrored across it: pale on the paper (the crystal's body a violet tint of it)
    if (dark.L < 0.32) assert.ok(light.L >= 0.75, `${key}: ${PALETTE.light[key]} is a surface, mirrored to paper (L ${light.L.toFixed(2)})`);
    // what was lit on the void is deeper on paper, and never as pale as it
    if (dark.L >= 0.6) assert.ok(light.L < dark.L && light.L <= 0.55, `${key}: ${PALETTE.light[key]} is lit, deeper on paper (L ${dark.L.toFixed(2)} to ${light.L.toFixed(2)})`);
    if (dark.C > 0.04 && light.C > 0.04) assert.ok(hueDistance(dark.h, light.h) <= 15, `${key}: keeps its hue (${dark.h.toFixed(0)} to ${light.h.toFixed(0)})`);
  }
});

test('the direction frame\'s roles are the palette\'s last heading, in the spec\'s order, one group', () => {
  assert.deepEqual([...DIRECTION_NAMES], Object.keys(D6_VALUES).map((role) => D6_ROLES[role]));
  for (const theme of ['dark', 'light'] as const) assert.deepEqual(Object.keys(PALETTE[theme]).slice(-DIRECTION_NAMES.length), [...DIRECTION_NAMES], theme);
  const group = PALETTE_GROUPS[PALETTE_GROUPS.length - 1]!;
  assert.deepEqual([...group.names], [...DIRECTION_NAMES]);
  assert.match(group.title, /Direction frame/);
});

test('the retired structure keys stay in the palette (no factory reads them: check-21/00-coherence)', () => {
  assert.deepEqual(RETIRED_STRUCTURE_KEYS.slice(0, 5), ['meanderGold', 'bezelIvory', 'bezelGold', 'ringIvory', 'archEdgeLine']);
  assert.ok(RETIRED_STRUCTURE_KEYS.filter((k) => k.startsWith('cyber')).length === 10);
  for (const key of RETIRED_STRUCTURE_KEYS) assert.ok(key in PALETTE.dark && key in PALETTE.light, key);
});

test('the recolour (owner request 2026-12-07): spokes and dial read apart from the catalogued cubes, the plain spoke tile stays under the authority band', () => {
  const P = PALETTE.dark;
  for (const key of ['spokeBase', 'spokeHot', 'dialLit', 'dialOff', 'bracketViolet'] as const) {
    const d = deltaE(P[key], P.voxelCatalogued);
    assert.ok(d >= MIN_DELTA_E, `${key} is ΔE ${d.toFixed(1)} from voxel.catalogued (at least ${MIN_DELTA_E})`);
  }
  // the bands stay the dominant violet: a plain spoke tile is darker than authority.core
  assert.ok(luminance(P.spokeBase) < luminance(P.authorityCore), `spoke.base ${luminance(P.spokeBase).toFixed(4)} under authority.core ${luminance(P.authorityCore).toFixed(4)}`);
  // the lit dial is as vivid as the lime it replaces: an OKLCH chroma at least voxel.lit's
  assert.ok(oklch(P.dialLit).C >= oklch(P.voxelLit).C, `dial.lit chroma ${oklch(P.dialLit).C.toFixed(4)} against voxel.lit ${oklch(P.voxelLit).C.toFixed(4)}`);
  // the brighter need is more saturated than the frame's need.wire
  assert.ok(oklch(P.needVivid).C > oklch(P.needWire).C, `need.vivid chroma ${oklch(P.needVivid).C.toFixed(4)} over need.wire ${oklch(P.needWire).C.toFixed(4)}`);
});

test('recolour 2 (owner request 2026-12-07): the brackets are the lit dial\'s violet, kept apart from the catalogued cubes and the spokes they cross', () => {
  const P = PALETTE.dark;
  assert.equal(P.bracketViolet, '#C455FF', 'the owner\'s #C455FF');
  assert.equal(P.bracketViolet, P.dialLit, 'a role of its own, at the lit dial\'s value');
  for (const key of ['voxelCatalogued', 'spokeBase', 'authorityCore'] as const) {
    const d = deltaE(P.bracketViolet, P[key]);
    assert.ok(d >= MIN_DELTA_E, `bracket.violet is ΔE ${d.toFixed(1)} from ${key} (at least ${MIN_DELTA_E})`);
  }
});

test('recolour 2 (owner request 2026-12-07): the unlit crystal is more saturated and stands out more, and stays quieter than the lit one', () => {
  const P = PALETTE.dark;
  const ratio = (a: string, b: string) => { const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x); return (hi! + 0.05) / (lo! + 0.05); };
  // the unlit edge: a more saturated violet, at no more lightness than the frame's
  assert.ok(oklch(P.crystalEdgeUnlitVivid).C >= 1.8 * oklch(P.crystalEdgeUnlit).C, `edge chroma ${oklch(P.crystalEdgeUnlitVivid).C.toFixed(3)} against ${oklch(P.crystalEdgeUnlit).C.toFixed(3)}`);
  assert.ok(oklch(P.crystalEdgeUnlitVivid).L <= oklch(P.crystalEdgeUnlit).L + 0.03, 'deeper, not paler');
  assert.ok(hueDistance(oklch(P.crystalEdgeUnlitVivid).h, oklch(P.crystalEdge).h) < 20, 'still the crystal\'s violet');
  // the interior darker and the glass's tint more saturated, so the edges stand out
  assert.ok(luminance(P.crystalInteriorUnlit) < luminance(P.crystalInterior), 'a darker interior');
  assert.ok(oklch(P.crystalInteriorUnlit).C / oklch(P.crystalInteriorUnlit).L > oklch(P.crystalInterior).C / oklch(P.crystalInterior).L, 'a more tinted interior');
  assert.ok(oklch(P.crystalTintUnlit).C > oklch(P.crystalTint).C, 'a less washed-out glass');
  assert.ok(ratio(P.crystalEdgeUnlitVivid, P.crystalInteriorUnlit) > ratio(P.crystalEdgeUnlit, P.crystalInterior), 'the edge stands out more against its interior');
  // quieter than lit: the lit edge stays far brighter
  assert.ok(luminance(P.crystalEdge) > 3 * luminance(P.crystalEdgeUnlitVivid), `lit edge ${luminance(P.crystalEdge).toFixed(3)} over 3 x unlit ${luminance(P.crystalEdgeUnlitVivid).toFixed(3)}`);
});
