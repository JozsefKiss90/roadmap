/**
 * How the meta prototype draws each registry asset. Pure three.js, no DOM, so Node tests it.
 *
 * - `resolveMode` decides, per registry record: drawn for real (approved, at the approved version,
 *   with a factory), by a grey stand-in (anything else in the 3D scene), or not in the scene at all
 *   (DOM overlays and effects, which the shell carries over in the current look).
 * - The test-only override (`approve`) treats the named ids or codes as approved. The page reads it
 *   only from the build-time variable VITE_META_APPROVE, which the shipped build never sets.
 * - `COMPOSITION` is the one list of what the scene draws: one entry per 3D asset of the spec, in
 *   layer order. An asset ticket that needs data for its real factory adds `props` to its own entry
 *   and nothing else; approval in its `meta.ts` is what swaps the stand-in for the real thing.
 */
import type { AssetHandle, SharedLook, Theme } from '../contract.ts';
import { resolveAsset } from '../registry.ts';
import type { AssetRecord } from '../registry.ts';
import type { MetaContext } from './context.ts';
import { STAND_INS as I } from './standins.ts';
import type { StandIn } from './standins.ts';
import { arcProps, cartoucheProps } from '../assets/l4-cluster-cartouche/compose.ts';
import { livenessProps } from '../assets/l6-liveness/compose.ts';
import { overlayProps } from '../assets/l8-hover-reticle/compose.ts';
import { relatedOf } from '../assets/l7-focus-beams/hood.ts';

export type { MetaState } from './standins.ts';
export type DrawMode = 'real' | 'stand-in' | 'dom' | 'effect';

export function resolveMode(record: AssetRecord, approve: readonly string[] = []): DrawMode {
  if (record.drawnBy === 'dom') return 'dom';
  if (record.drawnBy === 'effect') return 'effect';
  if (!record.factory || !record.version) return 'stand-in';
  if (approve.includes(record.id) || approve.includes(record.code)) return 'real';
  return record.status === 'approved' && record.approvedVersion === record.version ? 'real' : 'stand-in';
}

export interface CompositionEntry {
  /** The spec's code; resolved through the registry. */
  code: string;
  /** Background (L0): added to the scene itself, so it does not lean with the disc, and exempt from the centre rule. */
  background?: true;
  /** What is drawn while the asset is not approved. */
  standIn: StandIn;
  /**
   * Other assets whose look this entry's real factory also draws (the tool star's shader draws the
   * implemented, catalogued, faint and retired looks). The entry is drawn for real only once it and
   * every asset it carries are approved, so no unapproved look ships inside an approved one.
   */
  carries?: readonly string[];
  /** Extra props the real factory is built with, from the data and layout (positions, ids, edges). */
  props?: (ctx: MetaContext) => Record<string, unknown>;
}

// One line per 3D asset. To plug in an approved asset that needs data, add `props: (ctx) => ({ ... })`
// to its own line; leave every other line alone.
export const COMPOSITION: readonly CompositionEntry[] = [
  // L0 void
  { code: 'L0.1', background: true, standIn: I.voidBackdrop },
  // L0.2 far-starfield and L0.3 nebula-veils: removed (spec revision 3, D2; ticket 32)
  { code: 'L0.4', background: true, standIn: I.shootingStar },
  // L1 galactic atmosphere
  // L1.2 galaxy-fog: removed (spec revision 3, D2; ticket 32)
  { code: 'L1.3', standIn: I.ambientGlow, props: (ctx) => ({ specimen: false, wedges: ctx.layout.wedges }) }, // the wedges: for the redesign's floor contours (spec D10)
  { code: 'L1.4', standIn: I.rimGlow, props: (ctx) => ({ wedges: ctx.wedges, tools: ctx.data.tools, implemented: ctx.data.tools.filter((t) => ctx.status(t.id, 'mock') === 'implemented').map((t) => t.id) }) }, // the stacks count the data (ticket 34)
  // L2 ground
  { code: 'L2.1', standIn: I.tierPlate, props: (ctx) => ({ wedges: ctx.layout.wedges }) },
  { code: 'L2.2', standIn: I.meanderBorder, props: (ctx) => ({ wedges: ctx.layout.wedges }) },
  { code: 'L2.3', standIn: I.sigilRing, props: (ctx) => ({ sigils: ctx.sigils, wedges: ctx.layout.wedges, tools: ctx.data.tools, implemented: ctx.data.tools.filter((t) => ctx.status(t.id, 'mock') === 'implemented').map((t) => t.id) }) }, // the bars count the data (ticket 34)
  // L3 reference rings and the Galaxy Centre
  { code: 'L3.1', standIn: I.authorityRings },
  { code: 'L3.2', standIn: I.orbitHalos },
  { code: 'L3.3', standIn: I.centreBoundary },
  { code: 'L3.4', standIn: I.galaxyCentre },
  // L4 constellations at the rim
  { code: 'L4.1', standIn: I.clusterCartouche, props: cartoucheProps },
  { code: 'L4.2', standIn: I.constellationArc, props: arcProps },
  // L5 kinds
  { code: 'L5.1', standIn: I.toolStar, carries: ['L6.1', 'L6.3', 'L6.4', 'L6.5'], props: (ctx) => ({ stars: ctx.elements(ctx.sceneNodes('mock', 'dim', '')).filter((e) => e.kind === 'tool').map(({ id, a, r, spread }) => ({ id, a, r, spread })), parts: ['stars'], related: relatedOf(ctx) }) },
  { code: 'L5.2', standIn: I.needGlyph, props: (ctx) => ({ needs: ctx.elements(ctx.sceneNodes('mock', 'dim', '')).filter((e) => e.kind === 'need').map(({ id, a, r, spread }) => ({ id, a, r, spread })) }) },
  { code: 'L5.3', standIn: I.clusterIcon, props: () => ({ sharedWith: 'L4.1' }) },
  { code: 'L5.4', standIn: I.tierIcon, props: () => ({ sharedWith: 'L2.1' }) },
  { code: 'L5.5', standIn: I.freeNote, props: (ctx) => ({ notes: ctx.elements(ctx.sceneNodes('mock', 'dim', '')).filter((e) => e.kind === 'note').map(({ id, a, r, spread }) => ({ id, a, r, spread })) }) },
  // L6 status overlays
  { code: 'L6.1', standIn: I.implemented, props: () => ({ sharedWith: 'L5.1' }) },
  { code: 'L6.2', standIn: I.raised, props: (ctx) => ({ stars: ctx.elements(ctx.sceneNodes('mock', 'dim', '')).filter((e) => e.kind === 'tool').map(({ id, a, r, spread }) => ({ id, a, r, spread })), parts: ['pillars'], related: relatedOf(ctx) }) },
  { code: 'L6.3', standIn: I.catalogued, props: () => ({ sharedWith: 'L5.1' }) },
  { code: 'L6.4', standIn: I.faint, props: () => ({ sharedWith: 'L5.1' }) },
  { code: 'L6.5', standIn: I.retired, props: (ctx) => ({ stars: ctx.elements(ctx.sceneNodes('mock', 'dim', '')).filter((e) => e.kind === 'tool').map(({ id, a, r, spread }) => ({ id, a, r, spread })), parts: ['strikes'], related: relatedOf(ctx) }) },
  { code: 'L6.6', standIn: I.inAttention, props: livenessProps('attention') },
  { code: 'L6.7', standIn: I.active, props: livenessProps('active') },
  { code: 'L6.8', standIn: I.idle, props: livenessProps('idle') },
  // L7 cross-references
  { code: 'L7.1', standIn: I.serveArcs, props: (ctx) => ({ pairs: ctx.serveEdges, worldOf: ctx.worldOf, nodes: ctx.sceneNodes('mock', 'dim', ''), clusterOf: (id: string) => ctx.data.tools.find((t) => t.id === id)?.cluster ?? null }) },
  { code: 'L7.2', standIn: I.focusBeams, props: (ctx) => ({ neighbourhood: ctx.neighbourhood, worldOf: ctx.worldOf, nodes: ctx.sceneNodes('mock', 'dim', '') }) },
  // L7.3 constellation-ribbons: removed (spec revision 3, D2 and R5; ticket 32)
  // L8 interaction overlays drawn in 3D
  { code: 'L8.1', standIn: I.hoverReticle, props: overlayProps },
  { code: 'L8.2', standIn: I.focusHalo, props: overlayProps },
];

export interface ComposedPart {
  entry: CompositionEntry;
  record: AssetRecord;
  mode: 'real' | 'stand-in';
  background: boolean;
  handle: AssetHandle;
}

/**
 * How one composition entry is drawn: for real only when its own record and every record it carries
 * resolve real (approved at their version, or named in the test-only override). `resolve` is the
 * registry lookup, a parameter so a test can hand in records the registry does not hold.
 */
export function entryMode(entry: Pick<CompositionEntry, 'code' | 'carries'>, approve: readonly string[] = [], resolve: (code: string) => AssetRecord = resolveAsset): 'real' | 'stand-in' {
  const isReal = (r: AssetRecord) => resolveMode(r, approve) === 'real';
  return isReal(resolve(entry.code)) && (entry.carries ?? []).every((code) => isReal(resolve(code))) ? 'real' : 'stand-in';
}

/**
 * Builds every entry of the composition, each real or stand-in as the registry (and the override) says.
 * `options.theme` is the page's theme. The scene is not built in it: every factory and stand-in is
 * handed the look's scene theme, so the 3D scene is the same in both page themes (spec D11, owner
 * decision O5).
 */
/**
 * THROWAWAY, test-only (spec revision 2, stage S0): a direction replaces some entries' drawings on the
 * same map, drops removed ones (null), and patches a real factory's look after it is built (re-applied
 * after every setTheme). Only the fragment `#direction=s0` sets it; without it nothing changes.
 */
export interface Direction {
  drawings: Readonly<Record<string, ((ctx: MetaContext, look: SharedLook) => AssetHandle) | null>>;
  patch?: Readonly<Record<string, (group: AssetHandle['group']) => void>>;
}

export function composeScene(ctx: MetaContext, look: SharedLook, options: { theme: Theme; approve?: readonly string[]; direction?: Direction }): ComposedPart[] {
  const theme: Theme = look.sceneTheme;
  const direction = options.direction;
  return COMPOSITION.flatMap((entry) => {
    const record = resolveAsset(entry.code);
    const drawing = direction && entry.code in direction.drawings ? direction.drawings[entry.code] : undefined;
    if (drawing === null) return [];
    const mode = drawing ? 'real' : entryMode(entry, options.approve);
    const handle = drawing
      ? drawing(ctx, look)
      : mode === 'real'
        ? record.factory!({ ...record.props, ...entry.props?.(ctx), theme }, look)
        : entry.standIn(ctx, look, theme, record.code);
    const patch = direction?.patch?.[entry.code];
    if (patch) {
      patch(handle.group);
      const setTheme = handle.setTheme?.bind(handle);
      handle.setTheme = (next) => { setTheme?.(next); patch(handle.group); };
    }
    handle.group.userData.code = record.code;
    return [{ entry, record, mode, background: !!entry.background, handle }];
  });
}
