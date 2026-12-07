/**
 * L5.1 tool voxels, with their standing statuses L6.1 to L6.5 (spec revision 3, D10; ticket 36).
 * Pure three.js, no React. The direction frame's S0 drawing `toolVoxels` is the reference.
 *
 * - **Voxels (part 'stars'):** one InstancedMesh of the kit's shaded cube (face shades top 1,
 *   ±x 0.72, ±z 0.5, bottom 0.3) for every tool, about 850, one draw call. Each sits at its star
 *   position, yawed to face the centre. It is the pick target, by instance id (`userData.ids`).
 *   implemented (L6.1) voxel.lit, 0.075; faint (L6.4, catalogued under the panel's Dim) and catalogued
 *   (L6.3, the bare status) voxel.catalogued, small; retired (L6.5) no fill (the instance stays a
 *   pick box, its fragments discarded). Only implemented voxels feed the bloom (D5): in the bloom
 *   source the others draw black.
 * - **Implemented outline (part 'stars'):** voxel.edge, the 12 cube edges of every implemented voxel,
 *   one vector line (look.lines, cores and halo), on the bloom layer.
 * - **Stems (part 'pillars', L6.2):** a 1 px voxel.lit line at 0.4 alpha from each raised tool down
 *   to the disc, one vector line, no halo.
 * - **Retired outline (part 'strikes', L6.5):** the grey hollow cube of every retired tool, one vector
 *   line in structure.dim, no halo, out of the bloom.
 *
 * The meta prototype draws the three parts from three composition lines (L5.1 voxels, L6.2 stems,
 * L6.5 retired outlines) with `parts`; L6.1, L6.3 and L6.4 build with `sharedWith: 'L5.1'` and draw
 * nothing. An asset page draws all three. The part names are v1's, so the composition is unchanged.
 *
 * `group.userData.formOf(id)` reports what is drawn for a tool, read back from the instance
 * buffers, for tests. The live legend (legend-match.ts): a hovered entry that matches a tool
 * highlights it as a hover does; one that does not recedes it, and an isolated entry fades it
 * further. `group.userData.probe()` reports the last frame's reading.
 *
 * Every number is a look parameter of src/look/assets/l5-tool-star.ts and the five l6-<status>.ts
 * files; every colour a D6 role, painted in the scene theme whatever the page theme (D6, D11).
 */
import * as THREE from 'three';
import type { AssetFactory, AssetProps, AssetState, NodeState, Theme } from '../../contract.ts';
import { polar, type Vec3 } from '../../layout/index.ts';
import { LEGEND_FADE, legendLook, legendRecorder } from '../../legend-match.ts';
import { ignition, type RevealState } from '../../effects/l9-reveal-sequence/timeline.ts';
import { attachLook, valueOf } from '../../look/index.ts';
import type { LookAuthor, PaletteName, PassOverride, PeakSpec } from '../../look/index.ts';
import starLook from '../../look/assets/l5-tool-star.ts';
import implementedLook from '../../look/assets/l6-implemented.ts';
import raisedLook from '../../look/assets/l6-raised.ts';
import cataloguedLook from '../../look/assets/l6-catalogued.ts';
import faintLook from '../../look/assets/l6-faint.ts';
import retiredLook from '../../look/assets/l6-retired.ts';
import { ease, reveal } from '../kit/reveal.ts';
import { shadedCube } from '../kit/voxel.ts';
import { keepHueFor } from '../l6-liveness/keep-hue.ts';
import { STAR_RADIUS, starForm, starHeight, type StarForm, type StarStatus } from './form.ts';
import { liveLine, type LiveLine } from './outline.ts';

export type StarPart = 'stars' | 'pillars' | 'strikes';

/** The registry entries this one factory draws. */
export type StarEntry = 'L5.1' | 'L6.1' | 'L6.2' | 'L6.3' | 'L6.4' | 'L6.5';

/** One tool on the disc: its layout angle and radius, and its y-spread (status-independent). */
export interface StarPlace {
  id: string;
  a: number;
  r: number;
  spread: number;
  /** In [0, 1]; only read when `authorityGain` is set. */
  authority?: number;
  /** The status when the frame's state names none for this tool. */
  status?: StarStatus;
}

export interface ToolStarProps extends AssetProps {
  stars: StarPlace[];
  /** Which parts this handle draws ('stars' the voxels and their outline, 'pillars' the stems, 'strikes' the retired outlines); all three if not given. */
  parts?: StarPart[];
  /** How catalogued tools are drawn: 'dim' (faint, the panel's Dim) or 'plain' (the bare L6.3 form). */
  catalogued?: 'dim' | 'plain';
  /** Lift implemented tools onto their stems (L6.2). Off only to show L6.1 alone. */
  raise?: boolean;
  /** Size gain by authority, around the status size. 0 (the default) is the original rule. */
  authorityGain?: number;
  /** Seconds: replays every implemented tool's ignite on this period (an asset-page demo). */
  replayIgnite?: number;
  /** Draws nothing: the status is drawn by the named asset (the meta prototype's L6.1, L6.3, L6.4). */
  sharedWith?: string;
  /** The ids a focus relates to (L7.2), or null when nothing should dim. Under such a focus every other tool dims and sinks. */
  related?: (focus: string) => ReadonlySet<string> | null;
  /** The registry entry this handle stands for, for the look report. Not given, it follows the parts. */
  entry?: StarEntry;
}

/** What is drawn for one tool, read back from the buffers. */
export interface DrawnForm {
  id: string;
  status: StarStatus;
  at: Vec3;
  /** The cube's drawn edge, world units (0 when hidden). */
  size: number;
  /** Drawn size over an implemented tool's resting size. */
  scale: number;
  /** The fill drawn, and its alpha. */
  fill: StarForm['fill'];
  opacity: number;
  /** The outline drawn round it and its strength (1 at rest; 0 with no outline). */
  outline: StarForm['outline'];
  edge: number;
  stem: boolean;
  /** 0 as drawn at rest, 1 fully dimmed and sunk (unrelated to the focus). */
  dimmed: number;
  /** The yaw about y, radians: facing the centre. */
  yaw: number;
}

const IGNITE_S = 0.7;
const FADE_S = 0.25;
const P = starLook.params, IMPLEMENTED = implementedLook.params, RAISED = raisedLook.params, RETIRED = retiredLook.params;
const HIGHLIGHT = valueOf(P.focusSize);
/** Under a focus, an unrelated tool keeps this much of its alpha and outline, and of its height. */
export const UNRELATED = { opacity: valueOf(P.unrelatedAlpha), edge: valueOf(P.unrelatedOutline), height: valueOf(P.unrelatedHeight) } as const;
/** Seconds to dim and sink, or to return. */
export const DIM_S = 0.35;
/** The fill kinds as the shader reads them. */
const FILL_CODE: Readonly<Record<StarForm['fill'], number>> = { none: 0, catalogued: 1, lit: 2 };
const FILL_OF = ['none', 'catalogued', 'lit'] as const;

/**
 * A non-indexed octahedron with flat face normals and per-vertex barycentrics: v1's crystal, no
 * longer drawn here. Kept for the need glyph's silhouette test, which builds on it (ticket 37's).
 */
export function crystalGeometry(): THREE.BufferGeometry {
  const STRETCH = 1.3;
  const v = [[1, 0, 0], [-1, 0, 0], [0, STRETCH, 0], [0, -STRETCH, 0], [0, 0, 1], [0, 0, -1]];
  const faces = [[0, 2, 4], [4, 2, 1], [1, 2, 5], [5, 2, 0], [0, 4, 3], [4, 1, 3], [1, 5, 3], [5, 0, 3]];
  const position: number[] = [], normal: number[] = [], bary: number[] = [];
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3();
  for (const [i, j, k] of faces) {
    a.fromArray(v[i!]!); b.fromArray(v[j!]!); c.fromArray(v[k!]!);
    n.subVectors(c, b).cross(new THREE.Vector3().subVectors(a, b)).normalize();
    if (n.dot(a) < 0) n.negate();
    for (const p of [a, b, c]) { position.push(p.x, p.y, p.z); normal.push(n.x, n.y, n.z); }
    bary.push(1, 0, 0, 0, 1, 0, 0, 0, 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  g.setAttribute('bary', new THREE.Float32BufferAttribute(bary, 3));
  return g;
}

const voxelVertex = /* glsl */ `
  attribute vec4 aFill;    // fill kind (0 none, 1 catalogued, 2 lit), alpha, emission, ignite flash
  varying vec3 vShade;
  varying vec4 vFill;
  void main() {
    vShade = color;
    vFill = aFill;
    gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
  }
`;

const voxelFragment = /* glsl */ `
  uniform vec3 uLit;
  uniform vec3 uCatalogued;
  uniform float uScreen;   // 1 on screen, 0 while the bloom source is drawn
  varying vec3 vShade;
  varying vec4 vFill;
  void main() {
    if (vFill.x < 0.5 || vFill.y < 0.004) discard;   // a retired tool: a pick box with no fill
    bool lit = vFill.x > 1.5;
    vec3 colour = (lit ? uLit : uCatalogued) * vShade * vFill.z;
    colour = mix(colour, vec3(1.0), vFill.w);
    // only implemented voxels feed the bloom (D5): the rest draw black into its source, so they still hide what is behind
    if (!lit) colour *= uScreen;
    gl_FragColor = vec4(colour, vFill.y);
    #include <colorspace_fragment>
  }
`;

export { ease };
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));

const ENTRY_LOOK = { 'L5.1': starLook, 'L6.1': implementedLook, 'L6.2': raisedLook, 'L6.3': cataloguedLook, 'L6.4': faintLook, 'L6.5': retiredLook } as const;
/** The state each entry's own mark is, by name in the report's `states`. L5.1's brightest mark is the implemented voxel. */
const ENTRY_STATE: Readonly<Record<StarEntry, string>> = { 'L5.1': 'implementedStar', 'L6.1': 'implementedStar', 'L6.2': 'raisedStar', 'L6.3': 'cataloguedStar', 'L6.4': 'faintStar', 'L6.5': 'retiredStar' };

/** Each status's brightest mark as drawn at rest: the fill's top face (shade 1) at its alpha, or the retired outline. */
const fillPeak = (status: StarStatus, catalogued: 'dim' | 'plain'): PeakSpec => {
  const form = starForm(status, { catalogued });
  return form.fill === 'lit' ? { role: 'fill', colour: starLook.colours.lit, emission: valueOf(P.emission), alpha: form.fillAlpha }
    : form.fill === 'catalogued' ? { role: 'fill', colour: starLook.colours.catalogued, emission: valueOf(P.emission), alpha: form.fillAlpha }
    : { role: 'outline', colour: retiredLook.colours.outline, emission: valueOf(RETIRED.outlineEmission), alpha: valueOf(RETIRED.outlineAlpha) };
};

function lookAuthor(entry: StarEntry, theme: Theme, parts: ReadonlySet<StarPart>, instances: number, sharedWith?: string): LookAuthor {
  const own = ENTRY_LOOK[entry];
  const states: Record<string, PeakSpec> = {
    implementedStar: fillPeak(1, 'dim'),
    raisedStar: fillPeak(1, 'dim'),
    cataloguedStar: fillPeak(0, 'plain'),
    faintStar: fillPeak(0, 'dim'),
    retiredStar: fillPeak(2, 'dim'),
    focusedMark: { ...fillPeak(1, 'dim'), emission: valueOf(P.emission) * valueOf(P.focusEmission) },
    outline: { role: 'outline', colour: starLook.colours.edge, emission: valueOf(IMPLEMENTED.outlineEmission), alpha: valueOf(IMPLEMENTED.outlineAlpha) },
    stem: { role: 'stem', colour: raisedLook.colours.stem, emission: 1, alpha: valueOf(RAISED.stemAlpha) },
  };
  const passes: Record<string, PassOverride> = {};
  if (parts.has('stars')) passes['tool-star:outline:core'] = { lineWidthPx: valueOf(IMPLEMENTED.outlineWidthPx) };
  if (parts.has('pillars')) passes['tool-star:stems:core'] = { lineWidthPx: valueOf(RAISED.stemWidthPx) };
  if (parts.has('strikes')) passes['tool-star:retired:core'] = { lineWidthPx: valueOf(RETIRED.outlineWidthPx) };
  const colours: Record<string, PaletteName> = { ...starLook.colours, stem: raisedLook.colours.stem, retiredOutline: retiredLook.colours.outline };
  return {
    family: own.family,
    ...('alsoFamily' in own ? { alsoFamily: own.alsoFamily } : {}),
    theme,
    colours,
    peak: states[ENTRY_STATE[entry]]!,
    states,
    passes,
    facts: {
      entry,
      state: ENTRY_STATE[entry],
      ...(sharedWith === undefined ? {} : { sharedWith }),
      instances,
      kit: 'voxel, lines',
      implementedSize: valueOf(IMPLEMENTED.size),
      cataloguedSize: valueOf(cataloguedLook.params.size),
      faintSize: valueOf(faintLook.params.size),
      retiredSize: valueOf(RETIRED.size),
      outlineWidthPx: valueOf(IMPLEMENTED.outlineWidthPx),
      outlineAlpha: valueOf(IMPLEMENTED.outlineAlpha),
      outlineHalo: valueOf(IMPLEMENTED.outlineHalo),
      stemWidthPx: valueOf(RAISED.stemWidthPx),
      stemAlpha: valueOf(RAISED.stemAlpha),
      retiredOutlineWidthPx: valueOf(RETIRED.outlineWidthPx),
      retiredOutlineAlpha: valueOf(RETIRED.outlineAlpha),
      bloom: 'implemented voxels and their outline',
      sceneTheme: true,
    },
  };
}

export const createToolStar: AssetFactory<ToolStarProps> = (props, look) => {
  const group = new THREE.Group();
  group.name = 'l5-tool-star';
  // The theme it is painted in: the composition hands every factory the look's scene theme whatever
  // the page theme (D11), so the scene draws the same D6 colours on a light page.
  let painted: Theme = props.theme;
  if (props.sharedWith) {
    // This status is an instance state of the L5.1 voxels, drawn by the named asset.
    group.userData.sharedWith = props.sharedWith;
    group.userData.formOf = () => null;
    attachLook(group, () => lookAuthor(props.entry ?? 'L5.1', painted, new Set(), 0, props.sharedWith));
    return { group, update() {}, setTheme(theme) { painted = theme; }, dispose() {} };
  }

  const parts = new Set<StarPart>(props.parts ?? ['stars', 'pillars', 'strikes']);
  const stars = props.stars;
  const n = stars.length;
  const ids = stars.map((s) => s.id);
  const indexOf = new Map(ids.map((id, i) => [id, i]));
  const catalogued = props.catalogued ?? 'dim';
  const raise = props.raise !== false;
  const gain = props.authorityGain ?? 0;
  const colour = (name: PaletteName) => look.colour(painted, name);

  // ---- voxels: one instanced shaded cube per tool, the pick target ----
  let voxelMesh: THREE.InstancedMesh | null = null;
  let aFill: THREE.InstancedBufferAttribute | null = null;
  let geometry: THREE.BufferGeometry | null = null;
  let material: THREE.ShaderMaterial | null = null;
  const uniforms = { uLit: { value: colour(starLook.colours.lit) }, uCatalogued: { value: colour(starLook.colours.catalogued) }, uScreen: { value: 1 } };
  if (parts.has('stars')) {
    geometry = shadedCube();
    aFill = new THREE.InstancedBufferAttribute(new Float32Array(Math.max(n, 1) * 4), 4);
    aFill.setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute('aFill', aFill);
    material = new THREE.ShaderMaterial({
      name: 'tool-star:voxel', uniforms, vertexShader: voxelVertex, fragmentShader: voxelFragment,
      vertexColors: true, transparent: true, depthWrite: true, toneMapped: false,
    });
    voxelMesh = new THREE.InstancedMesh(geometry, material, Math.max(n, 1));
    voxelMesh.count = n;
    voxelMesh.name = 'tool-star:stars';
    voxelMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    voxelMesh.frustumCulled = false;
    voxelMesh.userData.ids = ids;
    voxelMesh.userData.kit = 'voxel';
    voxelMesh.layers.enable(look.layers.bloom);
    // the bloom source is drawn by a camera that sees the bloom layer alone: there, only lit voxels glow
    voxelMesh.onBeforeRender = (_renderer, _scene, camera) => { uniforms.uScreen.value = keepHueFor(camera, look.layers.bloom); };
    group.add(voxelMesh);
  }

  // ---- the three lines, one colour group each ----
  const lines: LiveLine[] = [];
  const ink = { haloScale: valueOf(P.haloScale), filterPx: valueOf(P.filterPx), encodedAlphaPower: valueOf(P.encodedAlphaPower) };
  const line = (made: LiveLine) => { lines.push(made); group.add(made.line.halo, made.line.core); return made; };
  const outline = parts.has('stars') ? line(liveLine({
    name: 'tool-star:outline', capacity: n * 12, colour: colour(implementedLook.colours.edge), emission: valueOf(IMPLEMENTED.outlineEmission),
    widthPx: valueOf(IMPLEMENTED.outlineWidthPx), alpha: valueOf(IMPLEMENTED.outlineAlpha), haloAlpha: valueOf(IMPLEMENTED.outlineHalo), bloomLayer: look.layers.bloom, ...ink,
  })) : null;
  const stems = parts.has('pillars') ? line(liveLine({
    name: 'tool-star:stems', capacity: n, colour: colour(raisedLook.colours.stem), emission: 1,
    widthPx: valueOf(RAISED.stemWidthPx), alpha: valueOf(RAISED.stemAlpha), haloAlpha: valueOf(RAISED.stemHalo), ...ink,
  })) : null;
  const retired = parts.has('strikes') ? line(liveLine({
    name: 'tool-star:retired', capacity: n * 12, colour: colour(retiredLook.colours.outline), emission: valueOf(RETIRED.outlineEmission),
    widthPx: valueOf(RETIRED.outlineWidthPx), alpha: valueOf(RETIRED.outlineAlpha), haloAlpha: valueOf(RETIRED.outlineHalo), ...ink,
  })) : null;

  const entry: StarEntry = props.entry ?? (parts.size === 1 && parts.has('pillars') ? 'L6.2' : parts.size === 1 && parts.has('strikes') ? 'L6.5' : 'L5.1');
  attachLook(group, () => lookAuthor(entry, painted, parts, n));

  // ---- per-tool state that outlives a frame ----
  const lastStatus = new Int8Array(n).fill(-1);
  const sinceImplemented = new Float32Array(n).fill(Infinity);
  const fade = new Float32Array(n).fill(-1); // 1 shown, 0 hidden; -1 before the first frame
  const dimOf = new Float32Array(n).fill(-1); // 0 at rest, 1 dimmed and sunk; -1 before the first frame
  const drawn = Array.from({ length: n }, () => ({ status: 0 as StarStatus, at: [0, 0, 0] as Vec3, size: 0, fill: 'none' as StarForm['fill'], opacity: 0, outline: null as StarForm['outline'], edge: 0, stem: false, yaw: 0 }));
  let focusSeen: string | null = null, related: ReadonlySet<string> | null = null;
  let replayClock = 0;
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3();
  const UP = new THREE.Vector3(0, 1, 0);
  const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
  const legend = legendRecorder();

  function update(dt: number, state: AssetState) {
    const reduced = state.reduced;
    const nodes = state.nodes ?? {};
    const step = reduced ? 0 : dt;
    let replay = false;
    if (props.replayIgnite && !reduced) {
      replayClock += dt;
      if (replayClock >= props.replayIgnite) { replayClock = 0; replay = true; }
    }
    const focus = state.focus ?? '';
    if (focus !== focusSeen) { focusSeen = focus; related = focus && props.related ? props.related(focus) : null; }
    legend.begin();
    lines.forEach((l) => l.begin());
    for (let i = 0; i < n; i++) {
      const star = stars[i]!;
      const node: NodeState | undefined = nodes[star.id];
      const status = (node?.status ?? star.status ?? 0) as StarStatus;
      const hidden = !!node?.hidden;
      // ignite when the status becomes implemented (not on the first frame: the reveal covers that)
      if (lastStatus[i] !== -1 && lastStatus[i] !== status && status === 1) sinceImplemented[i] = 0;
      if (replay && status === 1) sinceImplemented[i] = 0;
      lastStatus[i] = status;
      sinceImplemented[i] = reduced ? Infinity : sinceImplemented[i]! + step;
      // fade on the Hide toggle
      const target = hidden ? 0 : 1;
      if (fade[i]! < 0 || reduced) fade[i] = target;
      else fade[i] = target > fade[i]! ? Math.min(target, fade[i]! + dt / FADE_S) : Math.max(target, fade[i]! - dt / FADE_S);
      // the reveal (L9.3): from the centre outward, or the carried-over sweep round the disc
      const revealK = ignition(state as RevealState, star.a, star.r);
      const igniteK = Math.min(revealK, clamp01(sinceImplemented[i]! / IGNITE_S));
      const form = starForm(status, { catalogued, raise });
      const legendView = legendLook(state, { id: star.id, kind: 'tool', code: 'L5.1', node: { status, live: node?.live ?? 0 } });
      const dim = LEGEND_FADE[legendView.level];
      const on = state.hover === star.id || state.focus === star.id || legendView.lit;
      const authority = gain ? 1 + gain * ((star.authority ?? 0.5) - 0.5) : 1;
      const size = form.size * authority * (on ? HIGHLIGHT : 1) * fade[i]! * reveal(igniteK, valueOf(P.revealFloor));
      // under a focus, tools outside its neighbourhood dim and sink
      const dimTarget = related && !related.has(star.id) ? 1 : 0;
      if (dimOf[i]! < 0 || reduced) dimOf[i] = dimTarget;
      else dimOf[i] = dimTarget > dimOf[i]! ? Math.min(dimTarget, dimOf[i]! + dt / DIM_S) : Math.max(dimTarget, dimOf[i]! - dt / DIM_S);
      const d = ease(dimOf[i]!);
      const at = polar(star.a, star.r, starHeight(status, star.spread, { raise }) * (1 - (1 - UNRELATED.height) * d));
      const yaw = Math.atan2(at[0], at[2]); // facing the centre [S0]
      const visible = size > 0 && revealK > 0;
      const alpha = form.fillAlpha * fade[i]! * dim * (1 - (1 - UNRELATED.opacity) * d);
      const edge = (form.outline ? 1 : 0) * fade[i]! * dim * (1 - (1 - UNRELATED.edge) * d);
      const flash = Math.sin(Math.PI * igniteK) * (igniteK < 1 ? 1 : 0) * valueOf(P.igniteFlash);
      const stem = visible && form.stem;
      const record = drawn[i]!;
      Object.assign(record, { status, at, size: visible ? size : 0, fill: form.fill, opacity: visible ? alpha : 0, outline: visible ? form.outline : null, edge: visible ? edge : 0, stem, yaw });
      if (voxelMesh ? visible : (stems && stem) || (retired && visible && form.outline === 'retired')) legend.note(star.id, legendView);
      if (voxelMesh) {
        if (visible) voxelMesh.setMatrixAt(i, m.compose(p.set(at[0], at[1], at[2]), q.setFromAxisAngle(UP, yaw), s.setScalar(size)));
        else voxelMesh.setMatrixAt(i, ZERO);
        // v5 (owner 2026-12-07): a faint (catalogued under Dim) cube rests as bright as a highlighted one, and a highlight lifts it further
        const rest = status === 0 && catalogued === 'dim' ? valueOf(faintLook.params.restEmission) : 1;
        aFill!.setXYZW(i, FILL_CODE[form.fill], alpha, valueOf(P.emission) * rest * (on ? valueOf(P.focusEmission) : 1), flash);
      }
      if (!visible) continue;
      const voxel = { at, size, colour: 0, yaw };
      const width = on ? valueOf(P.focusOutline) : 1;
      if (outline && form.outline === 'edge') outline.cube(voxel, edge, width);
      // isolated away (legend level 2), a retired tool keeps only its faded fill-less box: its outline goes, as v1's strike did
      if (retired && form.outline === 'retired' && legendView.level !== 2) retired.cube(voxel, edge, width);
      if (stems && stem) stems.seg([at[0], at[1] - size / 2, at[2]], [at[0], 0, at[2]], fade[i]! * dim * (1 - (1 - UNRELATED.opacity) * d));
    }
    legend.end();
    lines.forEach((l) => l.end());
    if (voxelMesh) {
      voxelMesh.instanceMatrix.needsUpdate = true;
      aFill!.needsUpdate = true;
      voxelMesh.boundingSphere = null;
    }
  }

  /** What is drawn for one tool, read back from the instance buffers where there are some. */
  function formOf(id: string): DrawnForm | null {
    const i = indexOf.get(id);
    if (i === undefined) return null;
    const record = drawn[i]!;
    let size = record.size, opacity = record.opacity, at: Vec3 = [...record.at];
    if (voxelMesh) {
      voxelMesh.getMatrixAt(i, m);
      size = Math.hypot(m.elements[0]!, m.elements[1]!, m.elements[2]!);
      if (size > 0) { m.decompose(p, q, s); at = [p.x, p.y, p.z]; }
      opacity = size > 0 ? aFill!.getY(i) : 0;
    }
    const fill = voxelMesh ? FILL_OF[Math.round(aFill!.getX(i))]! : record.fill;
    return {
      id, status: record.status, at, size, scale: size / (STAR_RADIUS * 2), fill, opacity,
      outline: record.outline, edge: record.edge, stem: record.stem, dimmed: Math.max(0, dimOf[i]!), yaw: record.yaw,
    };
  }
  group.userData.formOf = formOf;
  group.userData.probe = () => ({ legend: legend.report(), lines: Object.fromEntries(lines.map((l) => [l.line.core.name, l.count()])) });

  return {
    group,
    update,
    setTheme(theme) {
      painted = theme;
      uniforms.uLit.value.copy(colour(starLook.colours.lit));
      uniforms.uCatalogued.value.copy(colour(starLook.colours.catalogued));
      outline?.line.setColour(colour(implementedLook.colours.edge), valueOf(IMPLEMENTED.outlineEmission));
      stems?.line.setColour(colour(raisedLook.colours.stem), 1);
      retired?.line.setColour(colour(retiredLook.colours.outline), valueOf(RETIRED.outlineEmission));
    },
    ...(voxelMesh ? { pick: [voxelMesh] } : {}),
    dispose() {
      group.clear();
      geometry?.dispose();
      material?.dispose();
      lines.forEach((l) => l.dispose());
    },
  };
};
