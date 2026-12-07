/**
 * The material families of the cyberspace redesign (spec D6): M01 to M08 as named parameter sets,
 * the rules common to all of them, and which family the spec files each of the 47 entries under
 * (D14). Factories read their numbers from here (through `look.materials`) and never hard-code them.
 *
 * Every tunable number is a Param (param.ts): `g(value)` for one the spec tags [G], grounded in
 * today's code, `p(value, min, max)` for one it tags [P], proposed in a range. A number the spec
 * gives with no tag and no range is `p(value)`: proposed, with no room to tune. A Node test fails
 * on any value outside its range, and on any colour role the palette does not hold.
 *
 * Plain data: no three.js, no React, no DOM. Nothing draws with these until an asset adopts them.
 */
import { EMISSIVE, LAYERS } from './levels.ts';
import { emit, frozen, g, p, tuned } from './param.ts';
import type { Emission, Param, Tuned } from './param.ts';
import type { PaletteName } from './palette.ts';
import type { FamilyId } from './report.ts';

/** depthTest and depthWrite of one pass. */
export interface DepthRule {
  test: boolean;
  write: boolean;
  /** True where D6 tags the pair [G]. */
  grounded: boolean;
}

/** How a family's passes blend (D6 "Blend"). */
export interface BlendRule {
  /** 'css' for the DOM family; 'asToday' keeps each asset's own. */
  mode: 'normal' | 'additive' | 'css' | 'asToday';
  /** True where the family draws premultiplied colour with normal blending. */
  premultiplied?: boolean;
  /** True where D6 tags the blend [G]. */
  grounded: boolean;
}

export interface MaterialFamily {
  id: FamilyId;
  name: string;
  /** The registry codes D6 names for the family, in its order. ASSET_FAMILIES is the per-asset list (D14). */
  assets: readonly string[];
  /** D6 "Approach". */
  approach: string;
  /** D6 "Base / edge colour": the family's colour roles, each a palette key. */
  colours: Readonly<Record<string, PaletteName>>;
  /** D6 "Face α" and "Edge α", by part. Absent where the family leaves it to the asset's status or relation. */
  alpha: Readonly<Record<string, Param>>;
  /** D6 "Face emit" and "Edge emit", by part: a level of the look, scaled. 'none' is D6's 0: the colour as it is. */
  emission: Readonly<Record<string, Emission | 'none'>>;
  /** D6 "Fresnel". */
  fresnel: Readonly<Record<string, Param>>;
  /** D6 "Blend". */
  blending: Readonly<BlendRule>;
  /** D6 "depthTest / depthWrite", by pass. 'asToday' keeps each asset's own; 'none' for the DOM family. */
  depth: Readonly<Record<string, DepthRule>> | 'asToday' | 'none';
  /** D6 "Render order": the rule in words, and the numbers where the family fixes them. */
  renderOrder: Readonly<{ rule: string; values?: Readonly<Record<string, number>>; grounded: boolean }>;
  /**
   * D6 "Bloom": 'none' never on the bloom layer; 'all' on it whole; 'edges' on it, drawing only its
   * edges into the bloom source (a LookPass says 'partial'); 'contour' only the contour line's own
   * mesh; 'asToday' keeps each asset's own.
   */
  bloom: Readonly<{ members: 'none' | 'all' | 'edges' | 'contour' | 'asToday'; rule: string; grounded: boolean }>;
  /** The family's other numbers (D6 "Notes", and the section D6 points to), each with its range. */
  params: Readonly<Record<string, Param | Tuned>>;
  /** Colours the family is measured against and does not draw with, each a palette key (D8's luminance cap). */
  references?: Readonly<Record<string, PaletteName>>;
  /** Limits the family must hold that are not tuned (D7's edge rule). */
  rules?: Readonly<Record<string, number>>;
  notes: readonly string[];
}

/**
 * The rules common to every family (spec D6, the list above its table), as data.
 * Each is grounded in today's code except the last, which the redesign adds.
 */
export const MATERIAL_RULES = frozen({
  /** `toneMapped: false` on every material: colour grading is done by the palette. */
  toneMapped: { value: false, grounded: true },
  /** The renderer's tone mapping: three.js NoToneMapping. */
  toneMapping: { value: 'NoToneMapping', grounded: true },
  /**
   * What blooms is decided by membership of the bloom layer; an object on it that blooms only in
   * part sets `userData.bloomSource(on)`. No pass masks by depth.
   */
  bloom: { layer: LAYERS.bloom, partial: 'userData.bloomSource(on)', depthMask: false, grounded: true },
  /** Emission uses the look's three levels; a family names a level and may scale it within its range. */
  emission: { levels: { ...EMISSIVE }, grounded: true },
  /**
   * No family uses MeshPhysicalMaterial transmission: it needs a transmission render target and an
   * extra scene pass, and it fights the half-size bloom source. Volume is faked in the shader (D7).
   */
  transmission: { allowed: false, grounded: false },
} as const);

/** Types a family against MaterialFamily, keeps each key's own type, and freezes it all the way down. */
const family = <const T extends MaterialFamily>(each: T): T => frozen(each);

/** M01 Void: the L0.1 backdrop sphere. */
const M01 = family({
  id: 'M01',
  name: 'Void',
  assets: ['L0.1'],
  approach: 'The existing BackSide sphere ShaderMaterial.',
  colours: { base: 'cyberVoid', horizon: 'cyberVoidViolet', glow: 'voidGlow' },
  alpha: { face: g(1) },
  emission: { face: 'none' },
  fresnel: {},
  blending: { mode: 'normal', grounded: false },
  depth: { host: { test: false, write: false, grounded: true } },
  renderOrder: { rule: 'Behind everything.', values: { host: -1000 }, grounded: true },
  bloom: { members: 'none', rule: 'Never on the bloom layer.', grounded: true },
  params: {
    /** The far-side glow's share of the mix: 0.4 today. */
    glow: tuned(0.4, 0.15, 0.08, 0.25),
    /** D6 "Base / edge colour" writes the glow colour as voidGlow × 0.35. */
    glowTint: p(0.35),
    /** The hue drift, in radians, and its period in seconds: kept. */
    hueDrift: g(0.05),
    hueDriftPeriod: g(90),
  },
  notes: [
    'cyberVoid at the poles to cyberVoidViolet at the horizon.',
    'D6 names two glow factors: "voidGlow × 0.35" in the colour column (glowTint) and "Glow ×0.4 → ×0.15" in the notes (glow).',
    'D14 also filed L0.3 nebula-veils and L1.2 galaxy-fog under M01; both were removed in spec revision 3 (D2, ticket 32).',
  ],
});

/** M02 Environment wireframe: the analytic curves inside the L0.1 shader (D8). */
const M02 = family({
  id: 'M02',
  name: 'Environment wireframe',
  assets: ['L0.1'],
  approach: 'Analytic curves in the fragment shader, antialiased with fwidth (glsl.ts: lineGlsl, curveGlsl, hashGlsl). L0.1 draws them (L0.3, once re-tinted, was removed in spec revision 3, D2).',
  colours: { line: 'cyberWire', nearest: 'cyberWireHot' },
  alpha: { line: p(0.18, 0.08, 0.28) },
  emission: { line: emit('faint', p(1)) },
  fresnel: {},
  blending: { mode: 'normal', grounded: false },
  depth: { host: { test: false, write: false, grounded: false } },
  renderOrder: { rule: 'As the host asset: the curves are mixed into the void, with no draw of their own.', grounded: false },
  bloom: { members: 'none', rule: 'Never.', grounded: false },
  params: {
    /** The line's core, in CSS px (times the device pixel ratio), and the smooth falloff beyond it (D8). */
    lineWidthPx: p(1.0, 0.75, 1.5),
    lineFeatherPx: p(1.5),
    /** D8 family A: latitude-like arcs, their poles' tilt from the world up axis in degrees, the spacing seed. */
    arcs: p(5, 3, 7),
    poleTiltDegrees: p(18, 10, 30),
    seed: g(20261204),
    /** D8 family B: meridian-like curves converging on a point below and behind the disc (degrees). */
    meridians: p(3, 2, 5),
    convergeAzimuthDegrees: p(200),
    convergeElevationDegrees: p(-35),
    /** D8: no more than this many curves in all. */
    maxCurves: p(10),
    /** D8: two curves within this many px lift toward cyberWireHot, by at most this factor. */
    crossingPx: p(3),
    crossingLift: p(1.5),
    /** D8 attenuation: the horizon fade smoothstep(-0.55, 0.1, d.y). */
    horizonFrom: p(-0.55),
    horizonTo: p(0.1),
    /** D8 attenuation: 1 − 0.85·smoothstep(0.55, 0.95, dot(d, discAxisView)). */
    discFade: p(0.85),
    discFrom: p(0.55),
    discTo: p(0.95),
    /** D8 attenuation: the zenith fade 1 − smoothstep(0.6, 1.0, d.y). */
    zenithFrom: p(0.6),
    zenithTo: p(1.0),
    /** D8 motion: the curves turn with the void's hue-drift clock by at most this many radians. */
    drift: p(0.02),
    /**
     * D8 luminance cap: a wireframe pixel is at most this share of a faint catalogued star, which D8
     * names as toolGreenFaint (references.cap) at alpha 0.4 (LUMINANCE_TABLE backgroundWireframe).
     */
    luminanceCap: p(0.4, 0.25, 0.5),
    capAlpha: g(0.4),
  },
  references: { cap: 'toolGreenFaint' },
  notes: [
    'Normal blending, mixed into the void.',
    'No family is periodic across the whole sphere, so no checkerboard or tunnel can form (D8).',
    'D6 listed L0.3 nebula-veils here for its re-tint, and D14 L0.2 far-starfield as "M02-adjacent"; both were removed in spec revision 3 (D2, ticket 32).',
  ],
});

/** M03 Holographic substrate: the dark structure and its violet and lavender lines. */
const M03 = family({
  id: 'M03',
  name: 'Holographic substrate',
  assets: ['L1.3', 'L1.4', 'L2.1', 'L2.2', 'L2.3', 'L4.2'],
  approach: 'Existing ShaderMaterials with new uniforms.',
  colours: { surface: 'cyberSurface', contour: 'cyberViolet', core: 'cyberLavender' },
  alpha: {
    /** D6 gives the range only ("0 to 0.06"); 0.03 is its middle, and the at-rest value D10 and D14 use. */
    face: p(0.03, 0, 0.06),
    edge: p(0.55, 0.35, 0.8),
  },
  emission: { face: 'none', edge: emit('glow', p(0.6, 0.4, 1.0)) },
  fresnel: {
    /** The rim term, on the L1.4 body only. */
    rim: p(0.25, 0, 0.4),
  },
  blending: { mode: 'normal', grounded: false },
  depth: { host: { test: true, write: false, grounded: true } },
  renderOrder: { rule: 'As today.', grounded: true },
  bloom: { members: 'contour', rule: 'The contour only, where noted: today the L1.4 edge line.', grounded: false },
  params: {},
  notes: [
    'Never a colour surface (owner decision O3).',
    'No new grid mesh: grid character is derived in the shader from existing radii and wedge angles (D10).',
    'In D6: L1.3 floor, L1.4 body, L2.1 lit state, L2.2, the L2.3 bezel, L4.2. D14 also files L3.1, L3.2 and L3.3 here (ASSET_FAMILIES).',
    'D6 tags depth true / false [G], but two members write depth today: the L1.4 arch body and the L1.3 floor are opaque.',
    'D10 keeps the L1.3 floor opaque (alpha 1), and D14 gives L4.2 a focused fill of 0.18: both lie outside the face range above, by the spec.',
  ],
});

/** M04 Holographic obsidian: the cluster gem, in two passes (D7). */
const M04 = family({
  id: 'M04',
  name: 'Holographic obsidian',
  assets: ['L4.1', 'L5.3'],
  approach: 'A two-pass translucent ShaderMaterial on the existing InstancedMesh, with facet edges from the existing barycentric attribute (glsl.ts: facetEdgeGlsl, fresnelGlsl).',
  colours: {
    interiorLit: 'gemDeep', interiorUnlit: 'gemGarnetDeep',
    faceLit: 'gemRose', faceUnlit: 'gemGarnet',
    edgeLit: 'gemEdgeTrue', edgeUnlit: 'gemEdgeTrueUnlit',
    fire: 'gemFire',
  },
  alpha: { front: p(0.62, 0.5, 0.8), back: p(0.35, 0.2, 0.5), edge: p(1) },
  emission: {
    faceLit: emit('faint', p(0.6, 0.3, 1.0)),
    faceUnlit: emit('faint', p(0.15)),
    edgeLit: emit('neon', p(0.55, 0.35, 0.8)),
    edgeUnlit: emit('glow', p(0.35)),
  },
  fresnel: { strength: p(0.6, 0.3, 0.9), power: p(2.5, 1.5, 4) },
  blending: { mode: 'normal', premultiplied: true, grounded: false },
  depth: { back: { test: true, write: false, grounded: false }, front: { test: true, write: true, grounded: false } },
  renderOrder: { rule: 'back = base; front = base + 1, where base is the gem\'s own order.', values: { back: 0, front: 1 }, grounded: false },
  bloom: { members: 'edges', rule: 'Edges only, through userData.bloomSource(on): in the bloom source the faces output zero. Faces are never on the bloom layer; an unlit gem does not bloom.', grounded: false },
  params: {
    /** D7.1: the back pass draws its facet edges at this share of the front's. */
    backEdge: p(0.4, 0.25, 0.6),
    /** D7.2: face colour is mix(interior, faceTint, faceMix + faceMixFresnel · fresnel). */
    faceMix: p(0.35),
    faceMixFresnel: p(0.65),
    /** D7.2: the facet edge's width in px, constant on screen. */
    edgeWidthPx: p(0.9, 0.6, 1.4),
    /** D7.3: the glint's amplitude over today's, and its period in seconds (kept). */
    glint: p(0.5, 0.3, 0.8),
    glintPeriod: g(9),
    /** D7.6: the focus sweep's trace in seconds and the dim factor, both kept, on both passes. */
    focusTrace: g(0.9),
    dim: g(0.3),
  },
  rules: {
    /** D7 edge hue rule, in OKLCH: the edge hue within this many degrees of the face tint's. */
    edgeHueDegrees: 6,
    /** D7: edge chroma at least this share of the face chroma. */
    edgeChromaShare: 0.8,
    /** D7: white (a chroma below this) is forbidden on gems. */
    minChroma: 0.04,
    /** D7.5: a lit gem's edge luminance over an unlit one's, at least. */
    litToUnlitEdge: 2.5,
    /** D7.3: specular is capped so that no channel exceeds this before emission. */
    specularCap: 1,
    /** D7.7: the camera's polar angle range, in radians, over which no two gems may overlap on screen. */
    polarFrom: 0.18,
    polarTo: 1.2,
  },
  notes: [
    'Interior glints keep the colour gemFire, never white; specular is capped so no channel exceeds 1.0 before emission (D7.3).',
    'Hover, the focus sweep and dim apply to both passes (D7.6).',
    'L5.3 wraps the L4.1 factory and inherits all of it; the legend icon renderer draws both passes.',
    'Owner decision O1 applies: L4.1 v2 was approved as an opaque gem.',
  ],
});

/** M05 Semantic glyph: the kind and status marks, which keep their semantic colours (D3). */
const M05 = family({
  id: 'M05',
  name: 'Semantic glyph',
  assets: ['L5.1', 'L5.2', 'L5.4', 'L5.5', 'L6.1', 'L6.2', 'L6.3', 'L6.4', 'L6.5', 'L6.6', 'L6.7', 'L6.8'],
  approach: 'Existing shaders; the face and edge balance is re-tuned.',
  colours: {
    toolCore: 'toolGreenCore', toolEdge: 'toolGreenEdge', toolCatalogued: 'toolGreenCatalogued', toolFaint: 'toolGreenFaint', toolBeam: 'toolGreenBeam',
    tierEdge: 'tierGoldEdge', tierHot: 'tierGoldHot', tierNeon: 'sigilNeon',
    needEdge: 'kindNeedEdge', needCore: 'kindNeedCore',
    noteEdge: 'kindNoteEdge', noteCore: 'kindNoteCore',
    attention: 'statusAttention', active: 'statusActive', idle: 'statusIdle',
    retired: 'statusRetired', retiredStrike: 'statusRetiredStrike',
  },
  alpha: {},
  emission: {},
  fresnel: { edgeOn: p(0.3, 0, 0.5) },
  blending: { mode: 'asToday', grounded: true },
  depth: 'asToday',
  renderOrder: { rule: 'As today.', grounded: true },
  bloom: { members: 'asToday', rule: 'As today.', grounded: true },
  params: {},
  notes: [
    'Face and edge alpha and emission are set per status, to the D12 index (report.ts LUMINANCE_TABLE).',
    'Must not adopt M04.',
    'In D6, L5.4 is its glyphs only; D14 files L5.4 under M03 and M05, and L2.3\'s glyphs under M05 (ASSET_FAMILIES).',
  ],
});

/** M06 Relation vector: the ribbons and beams between marks. */
const M06 = family({
  id: 'M06',
  name: 'Relation vector',
  assets: ['L7.1', 'L7.2'], // L7.3 constellation-ribbons: removed in spec revision 3 (D2, R5; ticket 32)
  approach: 'The existing ribbon shader.',
  colours: { serve: 'serveArc', oneHop: 'beamOne', twoHop: 'beamNear', ribbon: 'ribbon' },
  alpha: {},
  emission: {},
  fresnel: {},
  blending: { mode: 'additive', grounded: true },
  depth: { host: { test: true, write: false, grounded: true } },
  renderOrder: { rule: 'As today.', grounded: true },
  bloom: { members: 'all', rule: 'On the bloom layer, as today.', grounded: true },
  params: {},
  notes: [
    'Edge alpha is set per relation (D14).',
    'Edge emission stays the glow or the neon level, as today.',
    'Core width is at most today\'s; the soft falloff is tightened (D14).',
    'D14 also files L0.4 shooting-star here, and L6.2\'s pillar (ASSET_FAMILIES).',
  ],
});

/** M07 Instrumentation: the DOM overlays, drawn by CSS from palette roles (D11). */
const M07 = family({
  id: 'M07',
  name: 'Instrumentation',
  assets: ['L2.4', 'L2.5', 'L8.3', 'L8.4', 'L8.5', 'L8.6', 'L8.7', 'L8.8'],
  approach: 'CSS from palette roles.',
  colours: { glass: 'cyberGlass', edge: 'hudEdge', hot: 'hudNeon', text: 'cyberText', textMute: 'cyberTextMute' },
  alpha: { glass: p(0.86, 0.78, 0.92), rim: p(0.5) },
  emission: {},
  fresnel: {},
  blending: { mode: 'css', grounded: false },
  depth: 'none',
  renderOrder: { rule: 'None: DOM.', grounded: false },
  bloom: { members: 'none', rule: 'Never: DOM.', grounded: false },
  params: {
    /** D4: cyberTextMute may move by CIE L* ±8 about its value (58.7). */
    textMuteLightness: p(58.7, 50.7, 66.7),
    /** D11: a clipped corner of at most this many px, on chips and controls only. */
    cornerClipPx: p(6, 0, 8),
    /** D11 frames: the rim's width in px (its alpha is alpha.rim), and the corner brackets' (today's, on the card and the legend). */
    rimPx: p(1),
    bracketPx: g(2),
    /** D11: the backdrop blur in px, kept on the card only. */
    blurPx: g(6),
    /** D11 hover states: the hot rim's alpha (hudNeon), the timing in ms, and the chip's lift in px: all kept. */
    hotRim: g(0.85),
    hoverMs: g(180),
    chipLiftPx: g(3),
    /** D11: the text floor in px, kept. */
    textFloorPx: g(11),
    /** D14 (L8.6): the galaxy word's text-shadow glow over today's. */
    wordGlow: p(0.6),
  },
  notes: [
    'cyberGlass replaces the hudGlass role.',
    'D6 lists L8.3 to L8.8; D14 keeps L8.8 panel-header unchanged, with no family: it follows the page theme.',
    'See D11 for the frames, the typography and the angled treatment: no border radius, and no perspective transform on anything that bears text.',
  ],
});

/** M08 Targeting: the hover reticle and the focus halo. */
const M08 = family({
  id: 'M08',
  name: 'Targeting',
  assets: ['L8.1', 'L8.2'],
  approach: 'Existing shaders and materials.',
  colours: { reticle: 'reticle', ring: 'cyberText', ticks: 'focusHaloAccent' },
  alpha: { edge: g(0.95) },
  emission: {},
  fresnel: {},
  blending: { mode: 'normal', grounded: false },
  depth: { host: { test: false, write: false, grounded: true } },
  renderOrder: { rule: 'Over the scene: the reticle over the halo.', values: { reticle: 20, halo: 19 }, grounded: true },
  bloom: { members: 'none', rule: 'Never on the bloom layer.', grounded: true },
  params: {
    /** The bracket line, in CSS px (times the device pixel ratio): 1.6 today. */
    lineWidthPx: tuned(1.6, 1.25, 1.0, 1.6),
  },
  notes: [
    'The L8.2 ring moves from ivory focusHalo to cyberText; its cyan key ticks stay (D5).',
    'Edge alpha 0.95 is the reticle\'s today in the dark theme; the focus halo draws at 0.92 there. Both draw at 1 in the light theme, which the scene no longer uses (D11).',
  ],
});

/** The eight material families, by id: `look.materials`. */
export const MATERIALS = Object.freeze({ M01, M02, M03, M04, M05, M06, M07, M08 }) satisfies Readonly<Record<FamilyId, MaterialFamily>>;

/** Which family the spec files an entry under (D14 "Family"); `also` where it names two. */
export interface AssetFamily {
  family: FamilyId | null;
  also?: FamilyId;
  /** D14's own words, where they say more than the ids. */
  note?: string;
}

const under = (family: FamilyId | null, also?: FamilyId, note?: string): AssetFamily =>
  Object.freeze({ family, ...(also === undefined ? {} : { also }), ...(note === undefined ? {} : { note }) });

/** D14's "Family" column for all 44 registry entries, by code (L0.2, L0.3, L1.2 and L7.3 removed in spec revision 3, D2; L3.3 by the owner, 2026-12-07). Null where D14 names none. */
export const ASSET_FAMILIES: Readonly<Record<string, AssetFamily>> = Object.freeze({
  'L0.1': under('M01', 'M02', 'M01 + M02'),
  'L0.4': under('M06'),
  'L1.3': under('M03'),
  'L1.4': under('M03'),
  'L2.1': under('M03'),
  'L2.2': under('M03'),
  'L2.3': under('M03', 'M05', 'M03 (bezel), M05 (glyphs)'),
  'L2.4': under('M07'),
  'L2.5': under('M07'),
  'L3.1': under('M03'),
  'L3.2': under('M03'),
  // L3.3 centre-boundary: removed by the owner, 2026-12-07
  'L3.4': under(null),
  'L4.1': under('M04'),
  'L4.2': under('M03'),
  'L5.1': under('M05'),
  'L5.2': under('M05'),
  'L5.3': under('M04'),
  'L5.4': under('M03', 'M05', 'M03/M05'),
  'L5.5': under('M05'),
  'L6.1': under('M05'),
  'L6.2': under('M05', 'M06', 'M05/M06'),
  'L6.3': under('M05'),
  'L6.4': under('M05'),
  'L6.5': under('M05'),
  'L6.6': under('M05'),
  'L6.7': under('M05'),
  'L6.8': under('M05'),
  'L7.1': under('M06'),
  'L7.2': under('M06'),
  'L8.1': under('M08'),
  'L8.2': under('M08'),
  'L8.3': under('M07'),
  'L8.4': under('M07'),
  'L8.5': under('M07'),
  'L8.6': under('M07'),
  'L8.7': under('M07'),
  'L8.8': under(null, undefined, 'KEEP: follows the page theme; D6 lists it under M07'),
  'L9.1': under(null),
  'L9.2': under(null),
  'L9.3': under(null),
  'L9.4': under(null),
  'L9.5': under(null),
  'L9.6': under(null),
  'L9.7': under(null),
});

/** The family the spec files an entry under, by its registry code. Throws on a code D14 does not list. */
export function familyOf(code: string): AssetFamily {
  const found = ASSET_FAMILIES[code];
  if (!found) throw new Error(`The spec's asset matrix (D14) lists no entry "${code}".`);
  return found;
}

/**
 * One asset's own parameters, apart from its family's: `src/look/assets/<asset-id>.ts`
 * default-exports one of these, one file per registry entry, so two agents restyling two assets
 * never edit the same file. `id` is the file's name and the entry's registry id; `params` holds its
 * numbers from the spec (D9, D12, D13, D14), each a Param with its range. The asset's factory (or
 * its effect, or its overlay's builder) imports its own file and reads its numbers from it:
 *
 *   import own from '../../look/assets/l3-authority-rings.ts';
 *   const width = valueOf(own.params.ring160.widthPx);
 *
 * A Node test (src/look/assets.test.ts) discovers every file in that folder by reading the
 * directory, and holds each to the registry, to ASSET_FAMILIES, to the palette and to its ranges.
 */
export interface AssetLook {
  /** The entry's registry id: the file's own name. */
  id: string;
  /** Its registry code. */
  code: string;
  /** The family it adopts, as ASSET_FAMILIES has it; null for an entry with none. */
  family: FamilyId | null;
  alsoFamily?: FamilyId;
  /** Its colour roles, each a palette key. */
  colours: Readonly<Record<string, PaletteName>>;
  /**
   * Its numbers, nested as the asset likes: Params (g, p), Tuned pairs (tuned: today's value and the
   * proposed one) and Emissions (emit). No bare number: the test fails on one, because no range holds it.
   */
  params: Readonly<Record<string, unknown>>;
  /** What is settled and is not a tunable number: a fixed setting D13 names in words. */
  fixed?: Readonly<Record<string, string | boolean>>;
  notes?: readonly string[];
}

/** Types an asset's parameter set, keeps each key's own type for the factory that reads it, and freezes it all the way down. */
export const defineAssetLook = <const T extends AssetLook>(each: T): T => frozen(each);
