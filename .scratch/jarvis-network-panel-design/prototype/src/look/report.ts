/**
 * The look report (spec "The one seam, extended", D12): what an asset that adopted a material
 * family says about how it is drawn. Its passes are measured from the asset's real three.js objects
 * on every call; what an object cannot say of itself (a shader's effective alpha, an fwidth edge
 * width) the asset's author states beside it. An asset reports through `group.userData.probe()`,
 * which gains a `look` field (attachLook) beside whatever it returns today.
 *
 * Also here, as one copy for every check and agent: the D12 luminance index (one function), the
 * mark it is measured against (LUMINANCE_REF), and the D12 table as data (LUMINANCE_TABLE).
 *
 * No React, no DOM: Node runs it, and so does a page.
 */
import { AdditiveBlending, BackSide, DoubleSide, FrontSide, NoBlending, NormalBlending } from 'three';
import type { Material, Object3D } from 'three';
import type { Theme } from '../contract.ts';
import { EMISSIVE, LAYERS, SCENE_THEME } from './levels.ts';
import { oklabLightness } from './oklab.ts';
import { PALETTE } from './palette.ts';
import type { PaletteName } from './palette.ts';

// ───────────────────────────── the contract: field names are fixed ─────────────────────────────

export type FamilyId = 'M01' | 'M02' | 'M03' | 'M04' | 'M05' | 'M06' | 'M07' | 'M08';
export const FAMILY_IDS: readonly FamilyId[] = ['M01', 'M02', 'M03', 'M04', 'M05', 'M06', 'M07', 'M08'];

/** One drawable of the asset, as three.js will draw it. */
export interface LookPass {
  /** The object's name (its type, when it has none). */
  name: string;
  /**
   * 'host' for every drawable but the two second draws of a mesh's own geometry that spec D1
   * allows: the gem's back-face pass ('back') and the fat line's halo ('halo'). Such an object
   * carries `userData.pass`.
   */
  role: 'host' | 'back' | 'halo';
  side: 'front' | 'back' | 'double';
  blending: 'normal' | 'additive';
  transparent: boolean;
  opacity: number;
  depthTest: boolean;
  depthWrite: boolean;
  renderOrder: number;
  /** 'all': on the bloom layer. 'partial': on it, drawing only a part into the bloom source (userData.bloomSource). */
  bloom: 'none' | 'all' | 'partial';
  /** A line's width in CSS pixels, where it is known: a fat line's, or one the author states. */
  lineWidthPx?: number;
}

/** The brightest mark of an asset, or of one of its states. */
export interface LookPeak {
  /** Which part of the asset it is, in the author's words: 'edge', 'core', 'ring'. */
  role: string;
  /** A palette key. */
  colour: string;
  hex: string;
  /** The emissive intensity it is drawn at (a level of the look times the asset's scale). */
  emission: number;
  alpha: number;
  /** The D12 luminance index: 1.00 is the implemented star's edge. */
  index: number;
}

export interface LookReport {
  family: FamilyId;
  alsoFamily?: FamilyId;
  passes: LookPass[];
  /** Colour roles, each as a palette key. */
  colours: Record<string, string>;
  peak: LookPeak;
  peakIndex: number;
  states?: Record<string, LookPeak>;
  /** Which line path is active (spec D9): three's fat lines, or 1 px basic lines with the weight in alpha. */
  linePath?: 'fat' | 'basic';
  facts?: Record<string, number | string | boolean>;
}

// ───────────────────────────── the D12 luminance index ─────────────────────────────

/** A palette colour's hex in a theme. Throws on a name the palette does not hold. */
function hexOf(colour: string, theme: Theme): string {
  const hex = (PALETTE[theme] as Record<string, string | undefined>)[colour];
  if (hex === undefined) throw new Error(`The shared look names no colour "${colour}" for the ${theme} theme.`);
  return hex;
}

/** What the index reads of a mark: its emissive intensity, its alpha and its palette colour. */
export interface LuminanceMark {
  emission: number;
  alpha: number;
  /** A palette key. */
  colour: string;
}

/**
 * The mark every index is measured against: the implemented star's edge as it is drawn today
 * (toolGreenEdge at the neon level, alpha 1). Its own index is 1.00 by construction.
 */
export const LUMINANCE_REF = Object.freeze({
  mark: "the implemented star's edge (L6.1), as drawn today",
  colour: 'toolGreenEdge' satisfies PaletteName,
  level: 'neon',
  emission: EMISSIVE.neon,
  alpha: 1,
});

/**
 * The D12 on-screen peak luminance index of a mark, relative to an implemented star (1.00):
 *
 *   index = (emission × alpha × L(colour)) / (REF.emission × REF.alpha × L(REF.colour))
 *
 * L is the OKLab lightness of the palette colour, not its linear luminance Y. This is the lead's
 * decision for the redesign: linear luminance under-weights saturated red, magenta and blue marks
 * by three to four times against how bright they read at equal emission (statusAttention has Y
 * 0.25 against the star edge's 0.80, a ratio of 0.31; its OKLab lightness is 0.66 against 0.91, a
 * ratio of 0.72), which puts most D12 ranges out of reach, while OKLab lightness keeps every rank
 * reachable. The mark and the reference are read in the same theme: the scene theme unless said.
 *
 * This is the only place the index is computed: every check and every asset reads it from here.
 */
export function luminanceIndex(mark: LuminanceMark, theme: Theme = SCENE_THEME): number {
  const lightness = (colour: string) => oklabLightness(hexOf(colour, theme));
  return (mark.emission * mark.alpha * lightness(mark.colour)) / (LUMINANCE_REF.emission * LUMINANCE_REF.alpha * lightness(LUMINANCE_REF.colour));
}

/** One row of the D12 table: a state or mark, the asset that draws it, and its index budget. */
export interface LuminanceRow {
  /** A stable key, for checks and for the state names of a look report. */
  id: string;
  /** D12's rank: 1 is the brightest thing in the panel, 7 the dimmest. */
  rank: 1 | 2 | 3 | 4 | 5 | 6 | 7;
  /** The state or mark, in D12's words. */
  mark: string;
  /** The registry code of the asset that draws it; '*' for the focused mark, which is whichever kind is focused. */
  code: string;
  /** The index to aim for. */
  target: number;
  /** The index must stay within min and max (both times `relativeTo`'s index, when that is set). */
  min: number;
  max: number;
  /** How D12 states the target: a value to hit, a floor, a ceiling, or the reference itself. */
  aim: 'at' | 'atLeast' | 'atMost' | 'reference';
  /** When set, target, min and max multiply the index of that row (D12 rank 6: "≤ 0.4 × faint"). */
  relativeTo?: string;
  /** Whether the mark's own pass blooms, as a LookPass says it; 'kind' is D12's "as its kind". */
  bloom: LookPass['bloom'] | 'kind';
  /** D12's own words for the bloom cell, where they say more than yes or no. */
  bloomNote?: string;
  /** True where D12 tags the bloom membership [G]: today's, and unchanged. */
  bloomGrounded: boolean;
}

const row = (
  id: string, rank: LuminanceRow['rank'], mark: string, code: string, aim: LuminanceRow['aim'], target: number, min: number, max: number,
  bloom: LuminanceRow['bloom'], more: Partial<Pick<LuminanceRow, 'relativeTo' | 'bloomNote' | 'bloomGrounded'>> = {},
): LuminanceRow => Object.freeze({ id, rank, mark, code, target, min, max, aim, bloom, bloomGrounded: false, ...more });

/**
 * The D12 table (spec "State luminance hierarchy"), one row per mark and asset: a D12 line that
 * names two assets is two rows with the same numbers. Every index target is proposed [P]; where
 * D12 gives a ceiling and no range, the range runs from 0 to the ceiling. The implemented star is
 * the reference: its range is its target, 1.00.
 */
export const LUMINANCE_TABLE: readonly LuminanceRow[] = Object.freeze([
  row('focusHalo', 1, 'Focused object: the focus halo', 'L8.2', 'atLeast', 1.15, 1.1, 1.4, 'none', { bloomNote: 'halo no' }),
  row('focusedMark', 1, 'Focused object: the focused mark', '*', 'atLeast', 1.15, 1.1, 1.4, 'kind', { bloomNote: 'mark as its kind' }),
  row('activeRing', 2, 'Active ring', 'L6.7', 'at', 1.05, 0.95, 1.2, 'all'),
  row('attentionBrackets', 2, 'Attention brackets', 'L6.6', 'at', 1.05, 0.95, 1.2, 'all'),
  row('implementedStar', 2, 'Implemented star', 'L6.1', 'reference', 1, 1, 1, 'all'),
  row('raisedStar', 2, 'Raised star', 'L6.2', 'reference', 1, 1, 1, 'all'),
  row('litGemEdge', 3, 'Lit gem edge', 'L4.1', 'at', 0.7, 0.55, 0.85, 'partial', { bloomNote: 'edges' }),
  row('tierGlyphIgnited', 3, 'Tier glyph, ignited (the sigil ring)', 'L2.3', 'at', 0.75, 0.6, 0.9, 'partial', { bloomNote: 'yes, ignited only', bloomGrounded: true }),
  // the tier icon always shows its glyph ignited, so its glyph mesh is on the bloom layer whole
  row('tierIconIgnited', 3, 'Tier glyph, ignited (the tier icon)', 'L5.4', 'at', 0.75, 0.6, 0.9, 'all', { bloomNote: 'yes, ignited only', bloomGrounded: true }),
  row('servedNeed', 3, 'Served need', 'L5.2', 'at', 0.8, 0.65, 0.95, 'all'),
  row('authorityRing160', 4, 'Authority ring r 160', 'L3.1', 'at', 0.4, 0.3, 0.5, 'none'),
  row('rimArchContour', 4, 'Rim arch contour', 'L1.4', 'at', 0.35, 0.25, 0.45, 'all', { bloomNote: 'line only', bloomGrounded: true }),
  row('idleHalo', 5, 'Idle halo', 'L6.8', 'at', 0.3, 0.22, 0.4, 'all', { bloomGrounded: true }),
  row('unservedNeed', 5, 'Unserved need', 'L5.2', 'at', 0.45, 0.35, 0.6, 'all'),
  row('note', 5, 'Note', 'L5.5', 'at', 0.45, 0.35, 0.6, 'all'),
  row('cataloguedStar', 5, 'Catalogued star', 'L6.3', 'at', 0.25, 0.18, 0.32, 'all', { bloomGrounded: true }),
  row('retiredStar', 5, 'Retired star', 'L6.5', 'at', 0.22, 0.15, 0.3, 'all', { bloomNote: 'crystal yes, strike no', bloomGrounded: true }),
  row('faintStar', 5, 'Faint star', 'L6.4', 'at', 0.12, 0.08, 0.16, 'all', { bloomGrounded: true }),
  row('backgroundWireframe', 6, 'Background wireframe', 'L0.1', 'atMost', 0.4, 0, 0.4, 'none', { relativeTo: 'faintStar' }),
  row('fog', 7, 'Fog', 'L1.2', 'atMost', 0.04, 0, 0.04, 'none'),
  row('nebula', 7, 'Nebula', 'L0.3', 'atMost', 0.04, 0, 0.04, 'none'),
  row('starfield', 7, 'Starfield', 'L0.2', 'atMost', 0.04, 0, 0.04, 'none'),
  row('voidGlow', 7, 'Void glow', 'L0.1', 'atMost', 0.04, 0, 0.04, 'none'),
]);

/** A D12 row by its id. Throws on an id the table does not hold. */
export function luminanceRow(id: string): LuminanceRow {
  const found = LUMINANCE_TABLE.find((each) => each.id === id);
  if (!found) throw new Error(`The D12 table has no row "${id}".`);
  return found;
}

/** The D12 rows an asset answers for, by its registry code. */
export const luminanceRowsFor = (code: string): LuminanceRow[] => LUMINANCE_TABLE.filter((each) => each.code === code);

/**
 * A row's target and range as plain indices. A relative row (the wireframe: "≤ 0.4 × faint") is
 * scaled by the index of the row it names: the one in `measured` (by row id) when given, else that
 * row's own target.
 */
export function luminanceLimits(id: string, measured: Readonly<Record<string, number>> = {}): { target: number; min: number; max: number } {
  const each = luminanceRow(id);
  const scale = each.relativeTo === undefined ? 1 : (measured[each.relativeTo] ?? luminanceLimits(each.relativeTo, measured).target);
  return { target: each.target * scale, min: each.min * scale, max: each.max * scale };
}

/** Whether an index sits inside a D12 row's range (see luminanceLimits for `measured`). */
export function withinLuminance(id: string, index: number, measured: Readonly<Record<string, number>> = {}): boolean {
  const { min, max } = luminanceLimits(id, measured);
  return index >= min && index <= max;
}

// ───────────────────────────── measuring the passes ─────────────────────────────

/** What an object cannot say of itself, stated by the asset's author for the object of that name. */
export interface PassOverride {
  /** The pass's effective alpha, where a shader sets it (a ShaderMaterial does not read material.opacity). */
  opacity?: number;
  /** A line's width in CSS pixels, where a shader draws it (an fwidth edge). */
  lineWidthPx?: number;
}

type Drawn = Object3D & { geometry?: unknown; material?: Material | Material[] };
type LineLike = { isLineMaterial?: boolean; linewidth?: number; worldUnits?: boolean };

const SIDES = new Map<number, LookPass['side']>([[FrontSide, 'front'], [BackSide, 'back'], [DoubleSide, 'double']]);
// NoBlending draws the fragment as it is: the opaque case of normal.
const BLENDINGS = new Map<number, LookPass['blending']>([[NormalBlending, 'normal'], [NoBlending, 'normal'], [AdditiveBlending, 'additive']]);
const ROLES: readonly LookPass['role'][] = ['host', 'back', 'halo'];

/** Every drawable under `root` (it included) with each of its materials: [the pass's name, the object, the material]. */
function drawables(root: Object3D): Array<[name: string, object: Object3D, material: Material]> {
  const found: Array<[string, Object3D, Material]> = [];
  root.traverse((object) => {
    const drawn = object as Drawn;
    if (!drawn.geometry || !drawn.material) return;
    const materials = [drawn.material].flat();
    materials.forEach((material, i) => found.push([`${object.name || object.type}${materials.length > 1 ? `#${i}` : ''}`, object, material]));
  });
  return found;
}

/**
 * The passes of an asset, read from its real three.js objects: every drawable under `root`, drawn
 * or hidden, in traversal order. Read from the object: its name, userData.pass (the role),
 * renderOrder, bloom-layer membership and userData.bloomSource ('partial'). Read from its material:
 * side, blending, transparent, opacity, depthTest, depthWrite, and a fat line's linewidth.
 *
 * `overrides`, by pass name, state what cannot be read. A name that matches no pass throws, so an
 * override can never go stale. An object with several materials gives one pass per material, named
 * `name#0`, `name#1`. renderOrder is the object's own: an ancestor Group's order, which three.js
 * sorts by first, is not folded in.
 */
export function measurePasses(root: Object3D, overrides: Readonly<Record<string, PassOverride>> = {}): LookPass[] {
  const used = new Set<string>();
  const passes = drawables(root).map(([name, object, material]): LookPass => {
    const role = (object.userData.pass ?? 'host') as LookPass['role'];
    if (!ROLES.includes(role)) throw new Error(`"${name}" carries userData.pass = ${JSON.stringify(object.userData.pass)}; a second draw is 'back' or 'halo' (spec D1), anything else leaves it unset.`);
    const side = SIDES.get(material.side);
    const blending = BLENDINGS.get(material.blending);
    if (!side) throw new Error(`"${name}" has a material side three.js does not name: ${material.side}.`);
    if (!blending) throw new Error(`"${name}" uses blending ${material.blending}; the material families draw with normal or additive blending only (spec D6).`);
    const override = overrides[name];
    if (override) used.add(name);
    const line = material as LineLike;
    const lineWidthPx = override?.lineWidthPx ?? (line.isLineMaterial === true && line.worldUnits !== true ? line.linewidth : undefined);
    const onBloomLayer = object.layers.isEnabled(LAYERS.bloom);
    return {
      name,
      role,
      side,
      blending,
      transparent: material.transparent,
      opacity: override?.opacity ?? material.opacity,
      depthTest: material.depthTest,
      depthWrite: material.depthWrite,
      renderOrder: object.renderOrder,
      bloom: !onBloomLayer ? 'none' : typeof object.userData.bloomSource === 'function' ? 'partial' : 'all',
      ...(lineWidthPx === undefined ? {} : { lineWidthPx }),
    };
  });
  const stale = Object.keys(overrides).filter((name) => !used.has(name));
  if (stale.length > 0) throw new Error(`The look report has an override for ${stale.map((name) => `"${name}"`).join(', ')}, but no drawable of that name; the drawables are ${passes.map((pass) => `"${pass.name}"`).join(', ') || 'none'}.`);
  return passes;
}

/**
 * Which line path an asset is on (spec D9): 'fat' once any of its drawables has a LineMaterial,
 * 'basic' when it draws three.js lines with any other material, undefined when it draws no line.
 */
export function linePathOf(root: Object3D): 'fat' | 'basic' | undefined {
  const all = drawables(root);
  if (all.some(([, , material]) => (material as LineLike).isLineMaterial === true)) return 'fat';
  return all.some(([, object]) => (object as { isLine?: boolean }).isLine === true) ? 'basic' : undefined;
}

// ───────────────────────────── the peak, and the report ─────────────────────────────

/** A peak as its author states it: the part, its palette key, and the emission and alpha it is drawn at. */
export interface PeakSpec {
  role: string;
  colour: PaletteName;
  emission: number;
  alpha: number;
}

/** A stated peak, with its hex and its D12 index resolved in a theme (the scene theme unless said). */
export function lookPeak(spec: PeakSpec, theme: Theme = SCENE_THEME): LookPeak {
  return { role: spec.role, colour: spec.colour, hex: hexOf(spec.colour, theme), emission: spec.emission, alpha: spec.alpha, index: luminanceIndex(spec, theme) };
}

/** What the author of an asset states for its look report; the passes are measured, not stated. */
export interface LookAuthor {
  family: FamilyId;
  /** A second family, where the spec files the asset under two (D14: the sigil ring's bezel and glyphs). */
  alsoFamily?: FamilyId;
  /** The asset's colour roles, each a palette key. */
  colours: Readonly<Record<string, PaletteName>>;
  /** The brightest mark the asset draws. */
  peak: PeakSpec;
  /** The peak in each state the asset can show; a D12 row's id is the natural name (LUMINANCE_TABLE). */
  states?: Readonly<Record<string, PeakSpec>>;
  /** The line path, when the measured one (linePathOf) is not the whole truth. */
  linePath?: 'fat' | 'basic';
  facts?: Readonly<Record<string, number | string | boolean>>;
  /** By pass name: what the object cannot say of itself (see measurePasses). */
  passes?: Readonly<Record<string, PassOverride>>;
  /** The theme the asset is painted in: the scene theme unless said. */
  theme?: Theme;
}

/** Throws on a family the look does not have, or a colour the palette does not hold. */
function checkAuthor(author: LookAuthor): void {
  const theme = author.theme ?? SCENE_THEME;
  for (const family of [author.family, author.alsoFamily]) {
    if (family !== undefined && !FAMILY_IDS.includes(family)) throw new Error(`The look has no material family "${family}".`);
  }
  for (const key of [...Object.values(author.colours), author.peak.colour, ...Object.values(author.states ?? {}).map((state) => state.colour)]) hexOf(key, theme);
}

/** An asset's look report, now: its passes measured from `root`, the rest as its author states it. */
export function lookReport(root: Object3D, author: LookAuthor): LookReport {
  checkAuthor(author);
  const theme = author.theme ?? SCENE_THEME;
  const peak = lookPeak(author.peak, theme);
  const linePath = author.linePath ?? linePathOf(root);
  return {
    family: author.family,
    ...(author.alsoFamily === undefined ? {} : { alsoFamily: author.alsoFamily }),
    passes: measurePasses(root, author.passes),
    colours: { ...author.colours },
    peak,
    peakIndex: peak.index,
    ...(author.states === undefined ? {} : { states: Object.fromEntries(Object.entries(author.states).map(([state, spec]) => [state, lookPeak(spec, theme)])) }),
    ...(linePath === undefined ? {} : { linePath }),
    ...(author.facts === undefined ? {} : { facts: { ...author.facts } }),
  };
}

const attached = new WeakMap<Object3D, { author: LookAuthor | (() => LookAuthor); inner: unknown }>();

/**
 * Gives an asset its look report: `group.userData.probe()` keeps returning whatever it returns
 * today, with a `look` field beside it, computed on each call (so it follows a state change, a
 * theme change, a bloom toggle).
 *
 * `author` is the stated half of the report, or a function returning it for an asset whose peak
 * moves with its state. Call it anywhere in the factory: a probe the factory assigns later is still
 * kept, because `userData.probe` becomes an accessor that wraps whatever is assigned to it.
 * Attaching again to the same group replaces the author.
 */
export function attachLook(group: Object3D, author: LookAuthor | (() => LookAuthor)): void {
  if (typeof author !== 'function') checkAuthor(author);
  const before = attached.get(group);
  if (before) {
    before.author = author;
    return;
  }
  const slot = { author, inner: group.userData.probe as unknown };
  attached.set(group, slot);
  const probe = () => {
    const own = typeof slot.inner === 'function' ? (slot.inner as () => unknown)() : undefined;
    return {
      ...(typeof own === 'object' && own !== null ? own : own === undefined ? {} : { value: own }),
      look: lookReport(group, typeof slot.author === 'function' ? slot.author() : slot.author),
      // ── FINGERPRINT: for the lead ────────────────────────────────────────────────────────────
      // The geometry fingerprint joins the probe here, once the hooks agent's helper is merged in:
      //   fingerprint: fingerprintOf(group),
      // ─────────────────────────────────────────────────────────────────────────────────────────
    };
  };
  Object.defineProperty(group.userData, 'probe', {
    configurable: true,
    enumerable: true,
    get: () => probe,
    set: (next: unknown) => void (slot.inner = next),
  });
}
