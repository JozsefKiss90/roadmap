/**
 * What the liveness overlays' asset pages (L6.6 to L6.8) show: the tool star's demo constellation
 * with every star in one liveness, all three side by side, the gate (only implemented standing tools
 * carry a liveness), and the whole mock dataset with its own liveness.
 */
import type { CameraView, PreviewState } from '../../asset-meta.ts';
import type { NodeState } from '../../contract.ts';
import mock from '../../data/mock.json' with { type: 'json' };
import { DEMO_STARS, DEMO_VIEWS, MOCK_STARS } from '../l5-tool-star/demo.ts';
import { STAR_VIEWS } from '../l5-tool-star/demo.ts';
import type { StarStatus } from '../l5-tool-star/form.ts';
import { LIVE_CODE, type LiveCode, type LiveKind, type LivenessProps, type LiveStar } from './factory.ts';

const data = mock as unknown as { tools: { id: string; presence: string }[]; mock: { live: Record<string, LiveKind> } };
const standing = new Set(data.tools.filter((t) => t.presence === 'standing').map((t) => t.id));

/** Every mock tool, with its presence, status and mock liveness. */
export const MOCK_LIVE_STARS: LiveStar[] = MOCK_STARS.map((s) => ({
  id: s.id, a: s.a, r: s.r, spread: s.spread, status: s.status ?? 0, standing: standing.has(s.id),
  live: data.mock.live[s.id] ? LIVE_CODE[data.mock.live[s.id]!] : 0,
}));

/** The demo constellation, every star taken as a standing tool (the page sets status and liveness per state). */
export const DEMO_LIVE_STARS: LiveStar[] = DEMO_STARS.map(({ id, a, r, spread }) => ({ id, a, r, spread, standing: true }));

const ALL: LiveKind[] = ['attention', 'active', 'idle'];
const nodesOf = (each: (i: number) => { status: StarStatus; live: LiveCode }) =>
  Object.fromEntries(DEMO_STARS.map((s, i) => [s.id, { ...each(i), hidden: false } as NodeState]));

/**
 * The gate, star by star round the constellation: every star claims a liveness, but only the
 * implemented standing ones carry it. The others are catalogued, retired, or implemented but triggered.
 */
const GATE: readonly { status: StarStatus; standing: boolean }[] = [
  { status: 1, standing: true }, { status: 0, standing: true }, { status: 2, standing: true }, { status: 1, standing: false },
];
const gateOf = (i: number) => GATE[Math.floor(i / 3) % GATE.length]!;

const LABEL: Record<LiveKind, string> = {
  attention: 'L6.6 in attention: four corner voxels pulsing, 1.2 s',
  active: 'L6.7 active: a ring of flat tiles orbiting, 2 s',
  idle: 'L6.8 idle: one dim tile breathing, 6 s',
};

/** A liveness page's states: its own overlay on the demo constellation first, then the line-up, the gate and the mock data. */
export function liveStates(kind: LiveKind): PreviewState<LivenessProps>[] {
  return [
    { name: kind, label: LABEL[kind], state: { nodes: nodesOf(() => ({ status: 1, live: LIVE_CODE[kind] })) } },
    {
      name: 'line-up', label: 'All three side by side: corner voxels (in attention), tile ring (active), one tile (idle)',
      state: { nodes: nodesOf((i) => ({ status: 1, live: LIVE_CODE[ALL[i % 3]!] })) }, props: { kinds: ALL },
    },
    {
      name: 'gate', label: 'Only implemented standing tools: catalogued, retired and triggered stars with a liveness get none',
      state: { nodes: nodesOf((i) => ({ status: gateOf(i).status, live: LIVE_CODE[ALL[i % 3]!] })) },
      props: { kinds: ALL, stars: DEMO_LIVE_STARS.map((s, i) => ({ ...s, standing: gateOf(i).standing })) },
    },
    {
      name: 'mock', label: 'The mock data: every tool, its own status, presence and liveness',
      state: { nodes: Object.fromEntries(MOCK_LIVE_STARS.map((s) => [s.id, { status: s.status!, live: s.live!, hidden: false } as NodeState])) },
      props: { kinds: ALL, stars: MOCK_LIVE_STARS },
    },
  ];
}

/** Close and level on the demo constellation, then the panel's home camera. */
export const LIVE_VIEWS: readonly CameraView[] = [...DEMO_VIEWS, STAR_VIEWS[0]!];
