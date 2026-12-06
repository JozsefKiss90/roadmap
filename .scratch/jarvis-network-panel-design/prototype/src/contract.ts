/**
 * The asset contract, written once (spec: "The asset contract"). Every asset factory returns an
 * AssetHandle; the R3F asset prototypes wrap `handle.group` as a <primitive>, the vanilla meta
 * prototype adds it to its scene. Nothing here imports React or the DOM, so Node runs it.
 *
 * Besides the types, this module holds the runtime half of the contract: `checkHandle`, which says
 * what a handle lacks, and two measures the contract checks share in Node and in the browser:
 * `motionSignature` (what update() changed) and `disposables` (what dispose() must free).
 */
import type * as THREE from 'three';
import type { GLSL } from './look/glsl.ts';
import type { LINES } from './look/lines.ts';
import type { MATERIALS, MATERIAL_RULES } from './look/materials.ts';
import type {
  attachLook, lookPeak, lookReport, luminanceLimits, LuminanceMark, LuminanceRow, luminanceRow, LUMINANCE_REF, measurePasses, withinLuminance,
} from './look/report.ts';

export type Theme = 'light' | 'dark';
export type EffectsTier = 'high' | 'low';

/** One node as the existing galaxy module's sceneState() encodes it. */
export interface NodeState {
  /** 0 catalogued, 1 implemented, 2 retired. */
  status: 0 | 1 | 2;
  /** 0 none, 1 active, 2 idle, 3 attention. */
  live: 0 | 1 | 2 | 3;
  hidden?: boolean;
}

export interface AssetState {
  /** Reduced motion: every animation is replaced by a static or instant equivalent. */
  reduced: boolean;
  /** The effects tier. */
  tier: EffectsTier;
  hover?: string | null;
  focus?: string | null;
  isolate?: string | null;
  nodes?: Record<string, NodeState>;
}

export interface AssetHandle {
  /** Added to a scene by R3F (<primitive>) or by vanilla three. */
  group: THREE.Group;
  /** Per frame; a pure function of dt (seconds) and state. Under `state.reduced` it changes nothing over time. */
  update(dt: number, state: AssetState): void;
  setTheme?(theme: Theme): void;
  /** Raycast targets, if the asset is functional. */
  pick?: THREE.Object3D[];
  /**
   * True while the asset is mid-transient (L8.1's snap, the tier light settling in L1.4 and L2.3) and
   * needs the panel to keep drawing frames though it has no motion of its own. Read after update().
   */
  busy?(): boolean;
  /** Frees every geometry, material and texture the factory made. Shared-look textures are not the asset's to free. */
  dispose(): void;
}

/** What every factory is given. An asset may ask for more by extending this. */
export interface AssetProps {
  theme: Theme;
  /** For anything random: the same seed gives the same asset. */
  seed?: number;
}

/** The shared look (src/look/): the only place colours are named. */
export interface SharedLook {
  /** Named colours per theme, as CSS hex strings. Both themes name the same keys. */
  palette: Readonly<Record<Theme, Readonly<Record<string, string>>>>;
  /** A palette colour by name. Throws on a name the palette does not hold. */
  colour(theme: Theme, name: string): THREE.Color;
  /** Emissive strengths, from faint to the neon icons (above 1 blooms). */
  emissive: Readonly<{ faint: number; glow: number; neon: number }>;
  /** Render layers: what blooms is on `bloom`. */
  layers: Readonly<{ base: number; bloom: number }>;
  /** Bloom settings for the high tier (the low tier has none). */
  bloom: Readonly<{ threshold: number; smoothing: number; intensity: number }>;
  /** The defaults a page starts from before the reader's preference and the fragment apply. */
  defaults: Readonly<{ reduced: boolean; tier: EffectsTier; theme: Theme }>;
  /** Generated textures (meander strip, glyph atlas, star sprite), owned by the look, never disposed by an asset. */
  textures: Readonly<Record<string, THREE.Texture>>;
  /** What each effects tier switches on (added by the direction pass, ticket 03). */
  effects: Readonly<Record<EffectsTier, EffectsBudget>>;
  /** Where a glyph (a zodiac sign by name, or a numeral N, I to VII) sits in `textures.glyphAtlas`. Throws on an unknown glyph. */
  glyph(name: string): GlyphCell;

  // ── The cyberspace redesign (spec D6, D11, D12): added, nothing above changed ──
  /**
   * The theme the 3D scene is built and painted in, whatever theme the page is in (spec D11; owner
   * decision O5, provisional). The page chrome around the scene still follows the page theme.
   */
  sceneTheme: Theme;
  /** The material families M01 to M08 (spec D6): named parameter sets a factory reads its numbers from. */
  materials: typeof MATERIALS;
  /** The rules common to every material family (spec D6). */
  materialRules: typeof MATERIAL_RULES;
  /**
   * The D12 luminance index of a mark: emission × alpha × the OKLab lightness of its palette colour,
   * over the same for the implemented star's edge, which is 1.00. Read in the scene theme unless said.
   */
  index(mark: LuminanceMark, theme?: Theme): number;
  /**
   * The mark the index is measured against, and the D12 table as data: `row` a row by its id,
   * `limits` its target and range as plain indices, `within` whether an index sits inside its range.
   */
  luminance: Readonly<{
    ref: typeof LUMINANCE_REF; table: readonly LuminanceRow[]; row: typeof luminanceRow; limits: typeof luminanceLimits; within: typeof withinLuminance;
  }>;
  /**
   * The look report (src/look/report.ts): `attach` gives an asset's `userData.probe()` its `look`
   * field, computed on each call; `build` makes a report now; `passes` measures the passes from the
   * real three.js objects; `peak` resolves a stated peak's hex and index.
   */
  report: Readonly<{ attach: typeof attachLook; build: typeof lookReport; passes: typeof measurePasses; peak: typeof lookPeak }>;
  /** Shared GLSL chunks (src/look/glsl.ts): the pixel-width line, Fresnel, the facet edge, the wireframe curves, the seeded hash. */
  glsl: typeof GLSL;

  // ── Spec revision 3 (ticket 32): added, nothing above changed ──
  /** The fat-line renderer (src/look/lines.ts): `create` makes a weighted vector line; `floorPx` is the thinnest core drawn, device px. */
  lines: typeof LINES;
}

/** What one effects tier allows. */
export interface EffectsBudget {
  bloom: boolean;
  /** Far-starfield point shells. */
  starShells: number;
  nebula: boolean;
  /** Galaxy-fog cards. */
  fogCards: number;
  /** Disc-dust sprites. */
  dustSprites: number;
  /** The scanline grade (L9.2). */
  grade: boolean;
  /** The frame-time budget at the Jarvis region size (808 × 640), in ms per frame (ticket 17). */
  frameMs: number;
  /** Auto tier only: a frame slower than this, for most of 180 frames in a row, drops the page to the low tier (ticket 17). */
  fallbackMs: number;
}

/** A cell of the glyph atlas: its grid place and its UV rectangle (v up, as three.js samples it). */
export interface GlyphCell {
  name: string;
  index: number;
  col: number;
  row: number;
  u0: number;
  v0: number;
  u1: number;
  v1: number;
}

export type AssetFactory<P extends AssetProps = AssetProps> = (props: P, look: SharedLook) => AssetHandle;

/** What a handle lacks against the contract; empty when it honours it. */
export function checkHandle(handle: unknown): string[] {
  const problems: string[] = [];
  if (typeof handle !== 'object' || handle === null) return ['the factory returned no object'];
  const h = handle as Record<string, unknown>;
  const group = h.group as { isGroup?: boolean } | undefined;
  if (!group || group.isGroup !== true) problems.push('group is not a THREE.Group');
  if (typeof h.update !== 'function') problems.push('update is not a function');
  else if ((h.update as (...args: unknown[]) => unknown).length > 2) problems.push('update takes more than (dt, state)');
  if (typeof h.dispose !== 'function') problems.push('dispose is not a function');
  if (h.setTheme !== undefined && typeof h.setTheme !== 'function') problems.push('setTheme is set but not a function');
  if (h.pick !== undefined) {
    if (!Array.isArray(h.pick)) problems.push('pick is set but not an array');
    else if (h.pick.some((each) => (each as { isObject3D?: boolean })?.isObject3D !== true)) problems.push('pick holds something that is not an Object3D');
  }
  return problems;
}

type Disposable = { dispose(): void; addEventListener(type: 'dispose', listener: () => void): void; uuid: string };

/** Every geometry, material and texture under the group: what the asset's dispose() must free. */
export function disposables(group: THREE.Object3D, shared: Iterable<THREE.Texture> = []): Disposable[] {
  const found = new Map<string, Disposable>();
  const skip = new Set([...shared].map((texture) => texture.uuid));
  const add = (thing: unknown) => {
    const each = thing as Partial<Disposable> & { isTexture?: boolean };
    if (!each || typeof each.dispose !== 'function' || !each.uuid || skip.has(each.uuid)) return;
    found.set(each.uuid, each as Disposable);
  };
  group.traverse((object) => {
    const drawn = object as THREE.Object3D & { geometry?: unknown; material?: unknown };
    add(drawn.geometry);
    for (const material of [drawn.material].flat()) {
      if (!material) continue;
      add(material);
      for (const value of Object.values(material as object)) if ((value as { isTexture?: boolean })?.isTexture) add(value);
      const uniforms = (material as { uniforms?: Record<string, { value: unknown }> }).uniforms;
      for (const uniform of Object.values(uniforms ?? {})) if ((uniform.value as { isTexture?: boolean })?.isTexture) add(uniform.value);
    }
  });
  return [...found.values()];
}

/**
 * Everything update() may change, as one string: each object's matrix and visibility, and each
 * material's uniforms, opacity and colour. Two equal signatures a while apart mean nothing moved.
 */
export function motionSignature(group: THREE.Object3D): string {
  const parts: string[] = [];
  const value = (v: unknown): unknown => {
    if (typeof v === 'number' || typeof v === 'boolean') return v;
    const o = v as Record<string, unknown> | null;
    if (!o || typeof o !== 'object') return null;
    if ('isColor' in o) return [o.r, o.g, o.b];
    if ('isVector2' in o || 'isVector3' in o || 'isVector4' in o || 'isQuaternion' in o) return Object.values(o).filter((x) => typeof x === 'number');
    if ('isMatrix3' in o || 'isMatrix4' in o) return [...(o.elements as number[])];
    if ('isTexture' in o) return [o.uuid, ...((o.offset as { x: number; y: number }) ? [(o.offset as { x: number }).x, (o.offset as { y: number }).y] : [])];
    if (Array.isArray(o)) return o.map(value);
    return null;
  };
  group.traverse((object) => {
    object.updateMatrix();
    parts.push(`${object.uuid}:${object.visible}:${object.matrix.elements.join(',')}`);
    const drawn = object as THREE.Object3D & { material?: THREE.Material | THREE.Material[]; count?: number };
    if (typeof drawn.count === 'number') parts.push(`count=${drawn.count}`);
    // a vector line (look.lines) animates through its per-segment styles: width, alpha, halo alpha (ticket 38)
    const styles = (object as THREE.Object3D & { geometry?: THREE.BufferGeometry }).geometry?.getAttribute?.('instanceStyle');
    if (styles) parts.push(`styles=${Array.from(styles.array as ArrayLike<number>).reduce((sum, v, i) => sum + v * ((i % 97) + 1), 0)}`);
    for (const material of [drawn.material ?? []].flat()) {
      const m = material as THREE.Material & { uniforms?: Record<string, { value: unknown }>; color?: unknown; emissive?: unknown };
      parts.push(`${m.uuid}:${m.opacity}:${m.visible}:${JSON.stringify(value(m.color))}:${JSON.stringify(value(m.emissive))}`);
      for (const [name, uniform] of Object.entries(m.uniforms ?? {})) parts.push(`${name}=${JSON.stringify(value(uniform.value))}`);
    }
  });
  return parts.join('\n');
}
