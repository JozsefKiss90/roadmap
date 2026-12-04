/**
 * What the L8 asset pages point at: one star, one need, one cluster cartouche and one tier plate of the
 * mock dataset, placed by the layout maths exactly as the meta prototype places them. The pages draw
 * only the overlay itself, so these targets are where the brackets and the halo sit, not drawn marks.
 */
import type { CameraView } from '../../asset-meta.ts';
import mock from '../../data/mock.json' with { type: 'json' };
import { clusterCartouches, freeElements, galaxyLayout, polar, RADII, type MockData, type Vec3 } from '../../layout/index.ts';
import type { Locate, TargetKind } from './factory.ts';

const data = mock as unknown as MockData & { tiers: { id: string }[] };
const layout = galaxyLayout(data);
const free = freeElements(data, layout, () => 0);
const cartouches = clusterCartouches(data, layout);

const star = free.find((e) => e.kind === 'tool')!;
const need = free.find((e) => e.kind === 'need')!;
const cluster = cartouches[0]!;
const wedge = layout.wedges.find((w) => !w.notes)!;

/** The demo targets by kind: their ids and world positions. */
export const DEMO: Record<Exclude<TargetKind, 'note'>, { id: string; at: Vec3 }> = {
  tool: { id: star.id, at: star.world },
  need: { id: need.id, at: need.world },
  cluster: { id: cluster.id, at: cluster.world },
  tier: { id: wedge.id, at: polar((wedge.a0 + wedge.a1) / 2, RADII.tierAnchor, 0) },
};

const byId = new Map(Object.entries(DEMO).map(([kind, t]) => [t.id, { at: t.at, kind: kind as TargetKind }]));

/** The pages' locate: a demo target's place and kind, or null. */
export const demoLocate: Locate = (id) => byId.get(id) ?? null;

const s = DEMO.tool.at;
/** The panel's home camera, then close on the demo star, then straight down on it. */
export const DEMO_VIEWS: readonly CameraView[] = [
  { name: 'panel', position: [0, 10.32, 13.0], target: [0, 0, 0] },
  { name: 'close', position: [s[0] * 1.35, 1.6, s[2] * 1.35 + 0.01], target: [s[0], s[1], s[2]] },
  { name: 'top', position: [s[0], 2.4, s[2] + 0.01], target: [s[0], s[1], s[2]] },
];
