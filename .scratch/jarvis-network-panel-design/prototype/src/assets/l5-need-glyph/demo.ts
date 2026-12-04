/**
 * What the need glyph's asset page shows: the mock dataset's 33 needs at their layout places, each
 * filled exactly when an implemented tool serves it (servedNeeds on the mock data), and close views
 * on the constellation with the most needs.
 */
import type { CameraView } from '../../asset-meta.ts';
import type { NodeState } from '../../contract.ts';
import mock from '../../data/mock.json' with { type: 'json' };
import { freeElements, galaxyLayout, polar, type MockData } from '../../layout/index.ts';
import type { NeedPlace } from './factory.ts';
import { servedNeeds } from './form.ts';

type Data = MockData & { edges: { s: string; t: string; k: string }[]; mock: { status: Record<string, string> } };
const data = mock as unknown as Data;
const layout = galaxyLayout(data);

/** The needs an implemented tool serves in the mock data. */
export const SERVED = servedNeeds(data, (id) => data.mock.status[id] === 'implemented');

/** Every need of the mock dataset, placed by the layout maths with its y-spread. */
export const MOCK_NEEDS: NeedPlace[] = freeElements(data, layout, () => 0)
  .filter((e) => e.kind === 'need')
  .map((e) => ({ id: e.id, a: e.a, r: e.r, spread: e.spread, served: SERVED.has(e.id) }));

/** The scene state with every need at one status, or (no argument) as the mock data serves it. */
export function needNodes(status?: 0 | 1): Record<string, NodeState> {
  return Object.fromEntries(MOCK_NEEDS.map((x) => [x.id, { status: status ?? (x.served ? 1 : 0), live: 0 } as NodeState]));
}

export const SAMPLE = {
  served: MOCK_NEEDS.find((x) => x.served)!.id,
  hollow: MOCK_NEEDS.find((x) => !x.served)!.id,
};

/** The constellation with the most needs: where the close views look. */
const byCluster = new Map<string, NeedPlace[]>();
for (const x of MOCK_NEEDS) {
  const c = data.needs.find((d) => d.id === x.id)!.cluster;
  byCluster.set(c, [...(byCluster.get(c) ?? []), x]);
}
const busiest = [...byCluster.values()].sort((a, b) => b.length - a.length)[0]!;
const centre = (() => {
  const pts = busiest.map((x) => polar(x.a, x.r));
  return [pts.reduce((s, q) => s + q[0], 0) / pts.length, pts.reduce((s, q) => s + q[2], 0) / pts.length] as const;
})();
const out = (() => { const l = Math.hypot(centre[0], centre[1]) || 1; return [centre[0] / l, centre[1] / l] as const; })();

/** The panel's home camera, then close and level on the busiest constellation of needs. */
export const NEED_VIEWS: readonly CameraView[] = [
  { name: 'panel', position: [0, 10.32, 13.0], target: [0, 0, 0] },
  { name: 'close', position: [centre[0] + out[0] * 0.9, 0.75, centre[1] + out[1] * 0.9], target: [centre[0], 0.1, centre[1]] },
  { name: 'level', position: [centre[0] + out[0] * 0.8, 0.14, centre[1] + out[1] * 0.8], target: [centre[0], 0.12, centre[1]] },
];
