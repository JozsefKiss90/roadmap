/**
 * The liveness marks L6.6 in attention, L6.7 active and L6.8 idle, in the voxel language (spec
 * revision 3, D10; ticket 36). Pure three.js, no React, no DOM.
 *
 * Each mark is one InstancedMesh of the kit's shaded cube (one draw call) round the tools it marks,
 * and the three differ by form, not only by colour (form.ts gives the numbers):
 *
 * - **in attention (L6.6):** four small tier.amber cubes beyond the cube's top corners, pulsing out
 *   and brighter with a 1.2 s period.
 * - **active (L6.7):** a flat ring of small tile.hot tiles round the cube's middle, orbiting once per
 *   2 s.
 * - **idle (L6.8):** one dim tile.base tile beside the cube at its foot, breathing in brightness with
 *   a 6 s period.
 *
 * Under reduced motion all three hold still at rest. The pieces are placed on the CPU each frame
 * (a few voxels per marked tool).
 *
 * Per the glossary, a liveness applies only to an implemented standing tool: `liveKindOf` is the one
 * gate, and nothing is drawn for a catalogued, retired, hidden or triggered tool whatever its `live`.
 *
 * The meta prototype builds one kind per composition line (`kinds: ['attention']`); an asset page may
 * build all three, and the tool voxels under them (`withStars`) for context. Each mark mesh names the
 * tools it marks in `userData.ids` (one per tool; `userData.piecesPerMark` voxels each), and
 * `group.userData.probe()` reports what is drawn, for tests.
 *
 * The live legend (legend-match.ts): a mark follows its tool. While a legend entry that does not
 * match the tool is isolated, the mark is left out; a hovered entry draws every mark as it is.
 *
 * Every number is in src/look/assets/l6-in-attention.ts, l6-active.ts and l6-idle.ts; every colour a
 * D6 role, painted in the scene theme whatever the page theme (D6, D11).
 */
import * as THREE from 'three';
import type { AssetFactory, AssetHandle, AssetProps, AssetState, NodeState, Theme } from '../../contract.ts';
import { polar, type Vec3 } from '../../layout/index.ts';
import { legendLook, legendRecorder } from '../../legend-match.ts';
import { ignition, type RevealState } from '../../effects/l9-reveal-sequence/timeline.ts';
import { valueOf } from '../../look/index.ts';
import type { LookAuthor, PaletteName, PeakSpec } from '../../look/index.ts';
import attentionLook from '../../look/assets/l6-in-attention.ts';
import activeLook from '../../look/assets/l6-active.ts';
import idleLook from '../../look/assets/l6-idle.ts';
import { shadedCube } from '../kit/voxel.ts';
import { createToolStar, DIM_S, ease, UNRELATED } from '../l5-tool-star/factory.ts';
import { STAR_RADIUS, starHeight, type StarStatus } from '../l5-tool-star/form.ts';
import { LIVE_PERIOD, LIVE_PIECES, liveVoxels, type LiveKind } from './form.ts';

export type { LiveKind } from './form.ts';
export type LiveCode = 0 | 1 | 2 | 3;

/** The scene state's live encoding: 1 active, 2 idle, 3 attention. */
export const LIVE_CODE: Readonly<Record<LiveKind, LiveCode>> = { active: 1, idle: 2, attention: 3 };
const KIND_OF: Readonly<Record<number, LiveKind>> = { 1: 'active', 2: 'idle', 3: 'attention' };

const LOOKS = { attention: attentionLook, active: activeLook, idle: idleLook } as const;
const COLOUR_ROLE = { attention: 'corner', active: 'tile', idle: 'tile' } as const;

/** Each mark's spec: its code, period (seconds), palette colour, the size of one piece and how many pieces a tool. */
export const LIVE_FORM: Readonly<Record<LiveKind, { code: string; period: number; colour: PaletteName; size: number; pieces: number }>> = {
  attention: { code: attentionLook.code, period: LIVE_PERIOD.attention, colour: attentionLook.colours.corner, size: valueOf(attentionLook.params.size), pieces: LIVE_PIECES.attention },
  active: { code: activeLook.code, period: LIVE_PERIOD.active, colour: activeLook.colours.tile, size: valueOf(activeLook.params.size), pieces: LIVE_PIECES.active },
  idle: { code: idleLook.code, period: LIVE_PERIOD.idle, colour: idleLook.colours.tile, size: valueOf(idleLook.params.size), pieces: LIVE_PIECES.idle },
};

/** Each mark at rest (reduced motion), for the look report. */
const LIVE_PEAK: Readonly<Record<LiveKind, { row: string; peak: PeakSpec }>> = {
  attention: { row: 'attentionBrackets', peak: { role: 'corner voxel', colour: attentionLook.colours.corner, emission: valueOf(attentionLook.params.rest), alpha: 1 } },
  active: { row: 'activeRing', peak: { role: 'ring tile', colour: activeLook.colours.tile, emission: valueOf(activeLook.params.rest), alpha: 1 } },
  idle: { row: 'idleHalo', peak: { role: 'idle tile', colour: idleLook.colours.tile, emission: valueOf(idleLook.params.rest), alpha: 1 } },
};

/** One tool: where the layout places it, whether it is a standing tool, and its defaults for a page. */
export interface LiveStar {
  id: string;
  a: number;
  r: number;
  spread: number;
  /** A standing tool (presence "standing"); a triggered tool never carries a liveness. */
  standing: boolean;
  /** The status and liveness when the frame's state names none for this tool. */
  status?: StarStatus;
  live?: LiveCode;
}

export interface LivenessProps extends AssetProps {
  stars: LiveStar[];
  /** Which marks this handle draws, one InstancedMesh each. */
  kinds: LiveKind[];
  /** Also draw the tool voxels (L5.1, voxels only) under the marks: an asset page's context. */
  withStars?: boolean;
  /** The focus's neighbourhood (L7.2), so a mark sinks with its tool when the tool is unrelated to the focus. */
  related?: (focus: string) => ReadonlySet<string> | null;
}

/** The one gate: the liveness drawn on a tool, or null. Only an implemented standing tool that is shown carries one. */
export function liveKindOf(node: Pick<NodeState, 'status' | 'live' | 'hidden'>, standing: boolean): LiveKind | null {
  if (!standing || node.status !== 1 || node.hidden) return null;
  return KIND_OF[node.live] ?? null;
}

/** What is drawn for one tool, as `probe()` reports it. */
export interface LiveMark {
  id: string;
  kind: LiveKind;
  status: number;
  live: number;
  standing: boolean;
  /** The tool's cube centre the mark is placed round. */
  at: Vec3;
  /** One piece's edge, world units. */
  size: number;
  pieces: number;
}

const voxelVertex = /* glsl */ `
  attribute float aEmit;
  varying vec3 vShade;
  varying float vEmit;
  void main() {
    vShade = color;
    vEmit = aEmit;
    gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
  }
`;
const voxelFragment = /* glsl */ `
  uniform vec3 uColour;
  uniform float uEmitTest;   // below 0: each piece's own emission; else every piece at this one
  uniform float uClock;      // the marks' motion time, seconds (0 under reduced motion): the pieces are placed on the CPU from it
  varying vec3 vShade;
  varying float vEmit;
  void main() {
    gl_FragColor = vec4(uColour * vShade * (uEmitTest < 0.0 ? vEmit : uEmitTest), 1.0);
    #include <colorspace_fragment>
  }
`;

const seedOf = (id: string) => {
  let h = 2166136261;
  for (const c of id) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return ((h >>> 0) % 10000) / 10000;
};

export const createLiveness: AssetFactory<LivenessProps> = (props, look) => {
  const group = new THREE.Group();
  group.name = `l6-liveness:${props.kinds.join('+')}`;
  const stars = props.stars;
  const n = stars.length;
  // painted in the theme the composition hands it: the look's scene theme whatever the page theme (D11)
  let painted: Theme = props.theme;

  const starHandle: AssetHandle | null = props.withStars
    ? createToolStar({ theme: props.theme, stars: stars.map(({ id, a, r, spread, status }) => ({ id, a, r, spread, status })), parts: ['stars'] }, look)
    : null;
  if (starHandle) group.add(starHandle.group);

  interface Overlay { kind: LiveKind; mesh: THREE.InstancedMesh; ids: string[]; aEmit: THREE.InstancedBufferAttribute; uniforms: { uColour: { value: THREE.Color }; uEmitTest: { value: number }; uClock: { value: number } }; geometry: THREE.BufferGeometry; material: THREE.ShaderMaterial; motion: number }
  const overlays: Overlay[] = [...new Set(props.kinds)].map((kind) => {
    const form = LIVE_FORM[kind];
    const capacity = Math.max(n, 1) * form.pieces;
    const geometry = shadedCube();
    const aEmit = new THREE.InstancedBufferAttribute(new Float32Array(capacity), 1);
    aEmit.setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute('aEmit', aEmit);
    const uniforms = { uColour: { value: look.colour(painted, form.colour) }, uEmitTest: { value: -1 }, uClock: { value: 0 } };
    const material = new THREE.ShaderMaterial({
      name: `liveness:${kind}`, uniforms, vertexShader: voxelVertex, fragmentShader: voxelFragment,
      vertexColors: true, depthWrite: true, toneMapped: false,
    });
    const mesh = new THREE.InstancedMesh(geometry, material, capacity);
    mesh.name = `liveness:${kind}`;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false;
    mesh.count = 0;
    mesh.visible = false;
    mesh.layers.enable(look.layers.bloom); // the semantic liveness marks bloom (D5)
    const ids: string[] = [];
    mesh.userData.ids = ids;
    mesh.userData.code = form.code;
    mesh.userData.kit = 'voxel';
    mesh.userData.piecesPerMark = form.pieces;
    group.add(mesh);
    return { kind, mesh, ids, aEmit, uniforms, geometry, material, motion: 1 };
  });

  const marks: LiveMark[] = [];
  const legend = legendRecorder();
  let clock = 0;
  const sinkOf = new Float32Array(n).fill(-1); // as the tool's dimOf: 0 at rest, 1 sunk; -1 before the first frame
  let focusSeen: string | null = null, related: ReadonlySet<string> | null = null;
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3();
  const UP = new THREE.Vector3(0, 1, 0);

  function update(dt: number, state: AssetState) {
    starHandle?.update(dt, state);
    const reduced = state.reduced;
    if (!reduced) clock += dt;
    const nodes = state.nodes ?? {};
    const motion = reduced ? 0 : 1;
    overlays.forEach((o) => { o.ids.length = 0; o.motion = motion; o.uniforms.uClock.value = reduced ? 0 : clock; });
    marks.length = 0;
    const focus = state.focus ?? '';
    if (focus !== focusSeen) { focusSeen = focus; related = focus && props.related ? props.related(focus) : null; }
    legend.begin();
    for (let i = 0; i < n; i++) {
      const star = stars[i]!;
      const node = nodes[star.id] ?? { status: star.status ?? 0, live: star.live ?? 0 };
      const kind = liveKindOf(node, star.standing);
      const overlay = kind && overlays.find((o) => o.kind === kind);
      if (!overlay) continue;
      const revealK = ignition(state as RevealState, star.a, star.r); // the tool's reveal (L9.3), so a mark lights with its tool
      if (revealK <= 0) continue;
      const legendView = legendLook(state, { id: star.id, kind: 'tool', code: LIVE_FORM[kind].code, node });
      legend.note(star.id, legendView);
      if (legendView.level === 2) continue;
      // sink with the tool when it is unrelated to the focus (the tool's own rule and timing)
      const sinkTarget = related && !related.has(star.id) ? 1 : 0;
      if (sinkOf[i]! < 0 || reduced) sinkOf[i] = sinkTarget;
      else sinkOf[i] = sinkTarget > sinkOf[i]! ? Math.min(sinkTarget, sinkOf[i]! + dt / DIM_S) : Math.max(sinkTarget, sinkOf[i]! - dt / DIM_S);
      const at = polar(star.a, star.r, starHeight(1, star.spread) * (1 - (1 - UNRELATED.height) * ease(sinkOf[i]!)));
      const yaw = Math.atan2(at[0], at[2]); // the cube's own yaw: its +z points out from the centre
      const c = Math.cos(yaw), sn = Math.sin(yaw);
      const pieces = liveVoxels(kind, STAR_RADIUS * revealK, reduced ? 0 : clock, motion, seedOf(star.id));
      const base = overlay.ids.length * LIVE_FORM[kind].pieces;
      pieces.forEach((piece, k) => {
        // the piece's frame: its x is outward from the centre (the cube's +z), its z the cube's x
        const lx = piece.at[2], lz = piece.at[0];
        p.set(at[0] + lx * c + lz * sn, at[1] + piece.at[1], at[2] - lx * sn + lz * c);
        q.setFromAxisAngle(UP, yaw + piece.yaw);
        overlay.mesh.setMatrixAt(base + k, m.compose(p, q, s.set(piece.size * revealK, piece.size * piece.yScale * revealK, piece.size * revealK)));
        overlay.aEmit.setX(base + k, piece.emission);
      });
      overlay.ids.push(star.id);
      marks.push({ id: star.id, kind, status: node.status, live: node.live, standing: star.standing, at, size: LIVE_FORM[kind].size * revealK, pieces: pieces.length });
    }
    legend.end();
    overlays.forEach((o) => {
      o.mesh.count = o.ids.length * LIVE_FORM[o.kind].pieces;
      o.mesh.visible = o.ids.length > 0;
      o.mesh.instanceMatrix.needsUpdate = true;
      o.aEmit.needsUpdate = true;
    });
  }

  // A test seam (the check-21 section): `emissionTest(e)` draws every piece at emission e until
  // `emissionTest(null)` puts each back. A function: JSON and Playwright drop it.
  const emissionTest = (e: number | null) => overlays.forEach((o) => { o.uniforms.uEmitTest.value = e ?? -1; });
  group.userData.probe = () => ({
    kinds: overlays.map((o) => ({ kind: o.kind, code: LIVE_FORM[o.kind].code, period: LIVE_FORM[o.kind].period, mesh: o.mesh.name, count: o.ids.length, pieces: LIVE_FORM[o.kind].pieces, motion: o.motion })),
    marks: marks.map((x) => ({ ...x, at: [...x.at] })),
    legend: legend.report(),
    emissionTest,
  });

  look.report.attach(group, (): LookAuthor => {
    const peaks = overlays.map((o) => LIVE_PEAK[o.kind]);
    const brightest = peaks.reduce((best, each) => (look.index(each.peak) > look.index(best.peak) ? each : best), peaks[0] ?? LIVE_PEAK.attention);
    return {
      family: 'M05',
      theme: painted,
      colours: Object.assign({}, ...overlays.map((o) => ({ [`${o.kind}:${COLOUR_ROLE[o.kind]}`]: LOOKS[o.kind].colours[COLOUR_ROLE[o.kind] as never] as PaletteName }))),
      peak: brightest.peak,
      states: Object.fromEntries(peaks.map((each) => [each.row, each.peak])),
      facts: {
        kit: 'voxel',
        ...Object.fromEntries(overlays.flatMap((o) => [[`${o.kind}Pieces`, LIVE_FORM[o.kind].pieces], [`${o.kind}Period`, LIVE_FORM[o.kind].period], [`${o.kind}Size`, LIVE_FORM[o.kind].size]])),
        sceneTheme: true,
      },
    };
  });

  return {
    group,
    update,

    setTheme(theme) {
      painted = theme;
      overlays.forEach((o) => o.uniforms.uColour.value.copy(look.colour(theme, LIVE_FORM[o.kind].colour)));
      starHandle?.setTheme?.(theme);
    },
    ...(starHandle?.pick ? { pick: starHandle.pick } : {}),
    dispose() {
      starHandle?.dispose();
      group.clear();
      overlays.forEach((o) => { o.geometry.dispose(); o.material.dispose(); });
    },
  };
};
