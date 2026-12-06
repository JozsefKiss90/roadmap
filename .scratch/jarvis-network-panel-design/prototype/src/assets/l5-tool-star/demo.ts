/**
 * What the tool star's asset pages show: the mock dataset's 850 tools at their layout places (L5.1),
 * and, for the status pages (L6.1 to L6.5), one constellation of the mock data with all its stars in
 * one status at a time. Every status page steps through every status, its own first, so any one of
 * them compares all five by form.
 */
import type { CameraView, PreviewState } from '../../asset-meta.ts';
import type { NodeState } from '../../contract.ts';
import mock from '../../data/mock.json' with { type: 'json' };
import { authority, freeElements, galaxyLayout, polar, type MockData } from '../../layout/index.ts';
import type { StarPlace, ToolStarProps } from './factory.ts';
import type { StarStatus } from './form.ts';

const data = mock as unknown as MockData & { mock: { status: Record<string, 'implemented' | 'retired' | 'catalogued'> } };
const layout = galaxyLayout(data);
const CODE = { catalogued: 0, implemented: 1, retired: 2 } as const;
const statusOf = (id: string): StarStatus => CODE[data.mock.status[id] ?? 'catalogued'];

/** Every tool of the mock dataset, placed by the layout maths with its y-spread. */
export const MOCK_STARS: StarPlace[] = freeElements(data, layout, () => 0)
  .filter((e) => e.kind === 'tool')
  .map((e) => ({ id: e.id, a: e.a, r: e.r, spread: e.spread, authority: authority(data, e.id), status: statusOf(e.id) }));

/** The scene state of the mock data: under Hide, catalogued stars are hidden except the focus. */
export function mockNodes(cat: 'dim' | 'hide', focus = ''): Record<string, NodeState> {
  const out: Record<string, NodeState> = {};
  for (const s of MOCK_STARS) out[s.id] = { status: s.status!, live: 0, hidden: cat === 'hide' && s.status === 0 && s.id !== focus };
  return out;
}

const firstOf = (status: StarStatus) => MOCK_STARS.find((s) => s.status === status)!.id;
export const SAMPLE = { implemented: firstOf(1), retired: firstOf(2), catalogued: firstOf(0) };

/** The demo constellation: the first cluster, by id, with 10 to 16 tools. */
const clusterIds = [...new Set(data.tools.map((t) => t.cluster))].sort();
const DEMO_CLUSTER = clusterIds.find((c) => {
  const k = data.tools.filter((t) => t.cluster === c).length;
  return k >= 10 && k <= 16;
})!;
export const DEMO_STARS: StarPlace[] = MOCK_STARS.filter((s) => data.tools.find((t) => t.id === s.id)!.cluster === DEMO_CLUSTER);

const centre = (() => {
  const pts = DEMO_STARS.map((s) => polar(s.a, s.r));
  return [pts.reduce((x, p) => x + p[0], 0) / pts.length, pts.reduce((z, p) => z + p[2], 0) / pts.length] as const;
})();

/** Close to the demo constellation, from the panel's side of it, and level with the plane (shows the lift). */
export const DEMO_VIEWS: readonly CameraView[] = [
  { name: 'close', position: [centre[0] * 1.55, 1.4, centre[1] * 1.55], target: [centre[0], 0.08, centre[1]] },
  { name: 'level', position: [centre[0] * 1.6, 0.16, centre[1] * 1.6], target: [centre[0], 0.12, centre[1]] },
];

/** The L5.1 page's views: the panel's home camera, then close and level on the demo constellation. */
export const STAR_VIEWS: readonly CameraView[] = [{ name: 'panel', position: [0, 10.32, 13.0], target: [0, 0, 0] }, ...DEMO_VIEWS];

const all = (status: StarStatus, hidden: (id: string) => boolean = () => false) =>
  Object.fromEntries(DEMO_STARS.map((s) => [s.id, { status, live: 0, hidden: hidden(s.id) } as NodeState]));
const LINE_UP: StarStatus[] = [1, 0, 2];
const HIDE_FOCUS = DEMO_STARS[Math.floor(DEMO_STARS.length / 2)]!.id;

/** Every standing status of the demo constellation, by name. */
export const STATUS_STATES: Record<string, PreviewState<ToolStarProps>> = {
  implemented: { name: 'implemented', label: 'L6.1 implemented: the lit voxel with its outline (on the plane)', state: { nodes: all(1) }, props: { raise: false } },
  ignite: { name: 'ignite', label: 'L6.1 implemented: the ignite, replayed every 2.4 s', state: { nodes: all(1) }, props: { raise: false, replayIgnite: 2.4 } },
  raised: { name: 'raised', label: 'L6.2 raised: lifted on 1 px stems', state: { nodes: all(1) } },
  catalogued: { name: 'catalogued', label: 'L6.3 catalogued: the bare status, a solid small voxel', state: { nodes: all(0) }, props: { catalogued: 'plain' } },
  faint: { name: 'faint', label: 'L6.4 faint: catalogued under Dim, the frame\'s small see-through voxel', state: { nodes: all(0) } },
  hidden: { name: 'hidden', label: 'L6.4 under Hide: only the focused star stays', state: { nodes: all(0, (id) => id !== HIDE_FOCUS), focus: HIDE_FOCUS } },
  retired: { name: 'retired', label: 'L6.5 retired: a grey hollow cube outline', state: { nodes: all(2) } },
  'line-up': {
    name: 'line-up', label: 'Every status side by side: raised, faint, retired',
    state: { nodes: Object.fromEntries(DEMO_STARS.map((s, i) => [s.id, { status: LINE_UP[i % 3]!, live: 0 } as NodeState])) },
  },
};

/** A status page's states: its own first, then every other status. */
export function statusStates(...first: string[]): PreviewState<ToolStarProps>[] {
  return [...first, ...Object.keys(STATUS_STATES).filter((k) => !first.includes(k))].map((k) => STATUS_STATES[k]!);
}
