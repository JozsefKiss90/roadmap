/**
 * The asset registry: every asset of the spec's full list, L0.1 to L9.7, with its id, layer,
 * version, approval status, approved version and factory. The meta prototype and the asset pages
 * resolve assets only through here.
 *
 * The list of assets (ASSETS) is fixed by the spec and never changes, except where the owner removes
 * an asset (L1.1 disc-dust, 2026-12-04; L0.2 far-starfield, L0.3 nebula-veils, L1.2 galaxy-fog and
 * L7.3 constellation-ribbons, 2026-12-06, spec revision 3 D2; L3.3 centre-boundary, 2026-12-07: the spec
 * keeps each row, marked removed).
 * A removed asset's folder may stay on disk, unregistered and undrawn, until a later ticket deletes it. What an asset says about
 * itself lives in its own folder, `src/assets/<id>/meta.ts`. To register a built asset, add two lines,
 * each under its layer's heading below: its meta import and its name in BUILT. Nothing else here
 * changes, so asset tickets working in parallel do not collide.
 */
import { APPROVAL_STATUSES, DEFAULT_VIEWS } from './asset-meta.ts';
import type { AssetMeta, ApprovalStatus, CameraView, PreviewState } from './asset-meta.ts';
import type { AssetFactory, AssetProps } from './contract.ts';

// ---- built assets: one import per asset, under its layer ----
// L0
import { meta as l0VoidBackdrop } from './assets/l0-void-backdrop/meta.ts';
import { meta as l0ShootingStar } from './assets/l0-shooting-star/meta.ts';
// L1
import { meta as l1AmbientGlow } from './assets/l1-ambient-glow/meta.ts';
import { meta as l1RimGlow } from './assets/l1-rim-glow/meta.ts';
// L2
import { meta as l2TierPlate } from './assets/l2-tier-plate/meta.ts';
import { meta as l2MeanderBorder } from './assets/l2-meander-border/meta.ts';
import { meta as l2SigilRing } from './assets/l2-sigil-ring/meta.ts';
// L3
import { meta as l3AuthorityRings } from './assets/l3-authority-rings/meta.ts';
import { meta as l3OrbitHalos } from './assets/l3-orbit-halos/meta.ts';
import { meta as l3GalaxyCentre } from './assets/l3-galaxy-centre/meta.ts';
import { meta as l3RezBipyramid } from './assets/l3-rez-bipyramid/meta.ts';
// L4
import { meta as l4ClusterCartouche } from './assets/l4-cluster-cartouche/meta.ts';
import { meta as l4ConstellationArc } from './assets/l4-constellation-arc/meta.ts';
// L5
import { meta as l5ToolStar } from './assets/l5-tool-star/meta.ts';
import { meta as l5NeedGlyph } from './assets/l5-need-glyph/meta.ts';
import { meta as l5ClusterIcon } from './assets/l5-cluster-icon/meta.ts';
import { meta as l5TierIcon } from './assets/l5-tier-icon/meta.ts';
import { meta as l5FreeNote } from './assets/l5-free-note/meta.ts';
// L6
import { meta as l6Implemented } from './assets/l6-implemented/meta.ts';
import { meta as l6Raised } from './assets/l6-raised/meta.ts';
import { meta as l6Catalogued } from './assets/l6-catalogued/meta.ts';
import { meta as l6Faint } from './assets/l6-faint/meta.ts';
import { meta as l6Retired } from './assets/l6-retired/meta.ts';
import { meta as l6InAttention } from './assets/l6-in-attention/meta.ts';
import { meta as l6Active } from './assets/l6-active/meta.ts';
import { meta as l6Idle } from './assets/l6-idle/meta.ts';
// L7
import { meta as l7ServeArcs } from './assets/l7-serve-arcs/meta.ts';
import { meta as l7FocusBeams } from './assets/l7-focus-beams/meta.ts';
// L8
import { meta as l8HoverReticle } from './assets/l8-hover-reticle/meta.ts';
import { meta as l8FocusHalo } from './assets/l8-focus-halo/meta.ts';
// L9
import type { EffectMeta } from './effects/define.ts';
import { meta as l9SelectiveBloom } from './effects/l9-selective-bloom/meta.ts';
import { meta as l9ScanlineGrade } from './effects/l9-scanline-grade/meta.ts';
import { meta as l9RevealSequence } from './effects/l9-reveal-sequence/meta.ts';
import { meta as l9CameraFlight } from './effects/l9-camera-flight/meta.ts';
import { meta as l9IdleDrift } from './effects/l9-idle-drift/meta.ts';
import { meta as l9LegendFloat } from './effects/l9-legend-float/meta.ts';
import { meta as l9LightScene } from './effects/l9-light-scene/meta.ts';

// DOM overlays
import type { OverlayMeta } from './overlays/define.ts';
import { meta as l2TierLabel } from './overlays/l2-tier-label/meta.ts';
import { meta as l2NotesWedgeLabel } from './overlays/l2-notes-wedge-label/meta.ts';
import { meta as l8HoverCard } from './overlays/l8-hover-card/meta.ts';
import { meta as l8Legend } from './overlays/l8-legend/meta.ts';
import { meta as l8Controls } from './overlays/l8-controls/meta.ts';
import { meta as l8GalaxyWord } from './overlays/l8-galaxy-word/meta.ts';
import { meta as l8Hint } from './overlays/l8-hint/meta.ts';
import { meta as l8PanelHeader } from './overlays/l8-panel-header/meta.ts';

/** DOM overlays with a record (no factory: built by the meta prototype's page). */
const OVERLAYS: readonly OverlayMeta[] = [l2TierLabel, l2NotesWedgeLabel, l8HoverCard, l8Legend, l8Controls, l8GalaxyWord, l8Hint, l8PanelHeader];

/** Built L9 effects (no factory: drawn by the meta prototype's composer and loop). One name per effect. */
const EFFECTS: readonly EffectMeta[] = [l9SelectiveBloom, l9ScanlineGrade, l9RevealSequence, l9CameraFlight, l9IdleDrift, l9LegendFloat, l9LightScene];

// Any asset's meta; each one is typed against its own props where it is defined (defineAsset).
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyAssetMeta = AssetMeta<any>;

const BUILT: readonly AnyAssetMeta[] = [
  // L0
  l0VoidBackdrop,
  l0ShootingStar,
  // L1
  l1AmbientGlow,
  l1RimGlow,
  // L2
  l2TierPlate,
  l2MeanderBorder,
  l2SigilRing,
  // L3
  l3AuthorityRings,
  l3OrbitHalos,
  l3GalaxyCentre,
  // L4
  l4ClusterCartouche,
  l4ConstellationArc,
  // L5
  l5ToolStar,
  l5NeedGlyph,
  l5ClusterIcon,
  l5TierIcon,
  l5FreeNote,
  // L6
  l6Implemented,
  l6Raised,
  l6Catalogued,
  l6Faint,
  l6Retired,
  l6InAttention,
  l6Active,
  l6Idle,
  // L7
  l7ServeArcs,
  l7FocusBeams,
  // L8
  l8HoverReticle,
  l8FocusHalo,
  // L9
];

export { APPROVAL_STATUSES };

/**
 * The assets the owner removed: the spec keeps each row, marked removed, and nothing registers or
 * draws them. A removed asset's folder and look file may stay on disk, unregistered, until a later
 * ticket deletes them (L0.2, L0.3, L1.2 and L7.3 still have theirs; ticket 32 could not delete files).
 */
export const REMOVED: readonly { code: string; id: string; when: string }[] = [
  { code: 'L0.2', id: 'l0-far-starfield', when: '2026-12-06, spec revision 3 D2 (ticket 32)' },
  { code: 'L0.3', id: 'l0-nebula-veils', when: '2026-12-06, spec revision 3 D2 (ticket 32)' },
  { code: 'L1.1', id: 'l1-disc-dust', when: '2026-12-04 (ticket 19)' },
  { code: 'L1.2', id: 'l1-galaxy-fog', when: '2026-12-06, spec revision 3 D2 (ticket 32)' },
  { code: 'L3.3', id: 'l3-centre-boundary', when: '2026-12-07, the owner: the centre keeps only the L3.4 sphere' },
  { code: 'L7.3', id: 'l7-constellation-ribbons', when: '2026-12-06, spec revision 3 D2 and R5 (ticket 32)' },
];
export type { ApprovalStatus };

/** How an asset is drawn: a three.js factory, a DOM overlay, or a pass or motion of the whole scene. */
export type DrawnBy = 'three' | 'dom' | 'effect';

/** The spec's full asset list, in its order: [code, name, drawn by]. */
const ASSETS: readonly (readonly [string, string, DrawnBy])[] = [
  ['L0.1', 'void-backdrop', 'three'],
  // L0.2 far-starfield and L0.3 nebula-veils: removed by the owner, 2026-12-06 (spec revision 3, D2; ticket 32)
  ['L0.4', 'shooting-star', 'three'],
  // L1.1 disc-dust: removed by the owner, 2026-12-04 (ticket 19)
  // L1.2 galaxy-fog: removed by the owner, 2026-12-06 (spec revision 3, D2; ticket 32)
  ['L1.3', 'ambient-glow', 'three'], ['L1.4', 'rim-glow', 'three'],
  ['L2.1', 'tier-plate', 'three'], ['L2.2', 'meander-border', 'three'], ['L2.3', 'sigil-ring', 'three'], ['L2.4', 'tier-label', 'dom'], ['L2.5', 'notes-wedge-label', 'dom'],
  ['L3.1', 'authority-rings', 'three'], ['L3.2', 'orbit-halos', 'three'],
  // L3.3 centre-boundary: removed by the owner, 2026-12-07 (the centre keeps only the L3.4 sphere)
  ['L3.4', 'galaxy-centre', 'three'],
  ['L4.1', 'cluster-cartouche', 'three'], ['L4.2', 'constellation-arc', 'three'],
  ['L5.1', 'tool-star', 'three'], ['L5.2', 'need-glyph', 'three'], ['L5.3', 'cluster-icon', 'three'], ['L5.4', 'tier-icon', 'three'], ['L5.5', 'free-note', 'three'],
  ['L6.1', 'implemented', 'three'], ['L6.2', 'raised', 'three'], ['L6.3', 'catalogued', 'three'], ['L6.4', 'faint', 'three'],
  ['L6.5', 'retired', 'three'], ['L6.6', 'in-attention', 'three'], ['L6.7', 'active', 'three'], ['L6.8', 'idle', 'three'],
  ['L7.1', 'serve-arcs', 'three'], ['L7.2', 'focus-beams', 'three'],
  // L7.3 constellation-ribbons: removed by the owner, 2026-12-06 (spec revision 3, D2 and R5; ticket 32)
  ['L8.1', 'hover-reticle', 'three'], ['L8.2', 'focus-halo', 'three'], ['L8.3', 'hover-card', 'dom'], ['L8.4', 'legend', 'dom'],
  ['L8.5', 'controls', 'dom'], ['L8.6', 'galaxy-word', 'dom'], ['L8.7', 'hint', 'dom'], ['L8.8', 'panel-header', 'dom'],
  ['L9.1', 'selective-bloom', 'effect'], ['L9.2', 'scanline-grade', 'effect'], ['L9.3', 'reveal-sequence', 'effect'], ['L9.4', 'camera-flight', 'effect'], ['L9.5', 'idle-drift', 'effect'], ['L9.6', 'legend-float', 'effect'],
  ['L9.7', 'light-scene', 'effect'],
];

export interface AssetRecord {
  /** The spec's code, e.g. L0.1. */
  code: string;
  /** `l<layer>-<name>`, e.g. l0-void-backdrop: the asset's folder and its built page's name. */
  id: string;
  name: string;
  layer: number;
  drawnBy: DrawnBy;
  /** Null until the asset is built. */
  version: string | null;
  status: ApprovalStatus;
  approvedVersion: string | null;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  factory: AssetFactory<any> | null;
  props: AssetProps | null;
  states: readonly PreviewState[];
  views: readonly CameraView[];
  budget: { calls: number } | null;
  animated: boolean;
}

const built = new Map(BUILT.map((meta) => [meta.id, meta]));
// effects and DOM overlays: a record without a factory
const factoryless = new Map<string, EffectMeta | OverlayMeta>([...EFFECTS, ...OVERLAYS].map((meta) => [meta.id, meta]));

export const REGISTRY: readonly AssetRecord[] = ASSETS.map(([code, name, drawnBy]) => {
  const layer = Number(code[1]);
  const id = `l${layer}-${name}`;
  const meta = built.get(id);
  const effect = factoryless.get(id);
  return {
    code,
    id,
    name,
    layer,
    drawnBy,
    version: meta?.version ?? effect?.version ?? null,
    status: meta?.status ?? effect?.status ?? 'not started',
    approvedVersion: meta?.approvedVersion ?? effect?.approvedVersion ?? null,
    factory: meta?.factory ?? null,
    props: meta?.props ?? null,
    states: meta?.states ?? [],
    views: meta?.views ?? DEFAULT_VIEWS,
    budget: meta?.budget ?? null,
    animated: meta?.animated ?? false,
  };
});

{
  const unknown = [...built.keys(), ...factoryless.keys()].filter((id) => !REGISTRY.some((record) => record.id === id));
  if (unknown.length > 0) throw new Error(`Built assets the spec does not list: ${unknown.join(', ')}`);
}

// Previewable on its own, but not a second slot in the default panel inventory.
const rezBipyramid: AssetRecord = {
  ...l3RezBipyramid,
  views: l3RezBipyramid.views ?? DEFAULT_VIEWS,
  code: 'L3.5', name: 'rez-bipyramid', layer: 3, drawnBy: 'three',
};

/** An asset by its id (l0-void-backdrop) or its code (L0.1). Throws if there is no such asset. */
export function resolveAsset(idOrCode: string): AssetRecord {
  if (idOrCode === rezBipyramid.id || idOrCode === rezBipyramid.code) return rezBipyramid;
  const found = REGISTRY.find((record) => record.id === idOrCode || record.code === idOrCode);
  if (!found) throw new Error(`There is no asset "${idOrCode}" in the registry.`);
  return found;
}

/** The assets that have a factory: the ones an asset prototype page can be built for. */
export function builtAssets(): AssetRecord[] {
  return REGISTRY.filter((record) => record.factory !== null).concat(rezBipyramid);
}
