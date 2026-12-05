/**
 * The liveness overlays L6.6 in attention, L6.7 active and L6.8 idle. Pure three.js, no React, no DOM.
 *
 * Each overlay is one InstancedMesh (one draw call) round the stars it marks, and the three differ by
 * form, not only by colour:
 *
 * - **in attention (L6.6):** four laser-cut corner brackets framing the star, turned to face the
 *   camera, magenta-red. They pulse outward and brighten with a 1.2-second period.
 * - **active (L6.7):** a thin cyan laser ring tilted about the star. It orbits (precesses about the
 *   star's vertical axis) with a 2-second period, a bright head running round it.
 * - **idle (L6.8):** a soft, filled teal halo behind the star, facing the camera. It breathes, in size
 *   and brightness, with a 6-second period.
 *
 * Under reduced motion all three hold still: steady brackets, a static ring, a steady halo. Motion is
 * in the shaders (a time uniform), so instance matrices change only with the data.
 *
 * Per the glossary, a liveness applies only to an implemented standing tool: `liveKindOf` is the one
 * gate, and nothing is drawn for a catalogued, retired, hidden or triggered tool whatever its `live`.
 *
 * The meta prototype builds one kind per composition line (`kinds: ['attention']`); an asset page may
 * build all three, and the tool star under them (`withStars`) for context. Each overlay mesh names
 * its elements in `userData.ids`; `group.userData.probe()` reports what is drawn, for tests.
 *
 * The live legend (ticket 16, legend-match.ts): a mark follows its tool. While a legend entry that
 * does not match the tool is isolated, the mark is left out (the star under it fades); a hovered
 * entry draws every mark as it is. `probe().legend` reports the last frame's reading.
 *
 * The cyberspace redesign (v2, spec D12 and D14, family M05): each mark's emission and alpha at its
 * D12 index, the brackets with a crisp contour of a fixed width on screen over a part see-through
 * face, the ring's tube falling off toward its silhouette, the halo at a lower alpha. Forms, sizes,
 * periods and the gate are as they were. Every number of the look is in src/look/assets/
 * l6-in-attention.ts, l6-active.ts and l6-idle.ts; `probe().look` reports the marks drawn.
 */
import * as THREE from 'three';
import type { AssetFactory, AssetHandle, AssetProps, AssetState, NodeState, Theme } from '../../contract.ts';
import { polar, type Vec3 } from '../../layout/index.ts';
import { legendLook, legendRecorder } from '../../legend-match.ts';
import { ignition, type RevealState } from '../../effects/l9-reveal-sequence/timeline.ts';
import { emissionOf, fresnelGlsl, valueOf } from '../../look/index.ts';
import type { LookAuthor, PaletteName, PassOverride, PeakSpec } from '../../look/index.ts';
import attentionLook from '../../look/assets/l6-in-attention.ts';
import activeLook from '../../look/assets/l6-active.ts';
import idleLook from '../../look/assets/l6-idle.ts';
import { createToolStar, DIM_S, ease, UNRELATED } from '../l5-tool-star/factory.ts';
import { STAR_RADIUS, starHeight, type StarStatus } from '../l5-tool-star/form.ts';

export type LiveKind = 'attention' | 'active' | 'idle';
export type LiveCode = 0 | 1 | 2 | 3;

/** The scene state's live encoding: 1 active, 2 idle, 3 attention. */
export const LIVE_CODE: Readonly<Record<LiveKind, LiveCode>> = { active: 1, idle: 2, attention: 3 };
const KIND_OF: Readonly<Record<number, LiveKind>> = { 1: 'active', 2: 'idle', 3: 'attention' };

/** Each overlay's spec: its code, period (seconds), palette colour and world size. */
export const LIVE_FORM: Readonly<Record<LiveKind, { code: string; period: number; colour: PaletteName; size: number }>> = {
  attention: { code: attentionLook.code, period: attentionLook.params.period.value, colour: attentionLook.colours.bracket, size: STAR_RADIUS * 2.1 },
  active: { code: activeLook.code, period: activeLook.params.period.value, colour: activeLook.colours.ring, size: STAR_RADIUS * 2.3 },
  idle: { code: idleLook.code, period: idleLook.params.period.value, colour: idleLook.colours.halo, size: STAR_RADIUS * 3.0 },
};

const A = attentionLook.params, R = activeLook.params, H = idleLook.params;

/**
 * Each mark's brightest part as it is drawn at rest (reduced motion), for the look report: its D12
 * row, and the emission and alpha the shaders below draw it with.
 */
const LIVE_PEAK: Readonly<Record<LiveKind, { row: string; peak: PeakSpec }>> = {
  attention: { row: 'attentionBrackets', peak: { role: 'bracket contour', colour: attentionLook.colours.bracket, emission: emissionOf(A.rest), alpha: 1 } },
  active: { row: 'activeRing', peak: { role: 'ring', colour: activeLook.colours.ring, emission: emissionOf(R.rest), alpha: 1 } },
  idle: { row: 'idleHalo', peak: { role: 'halo centre', colour: idleLook.colours.halo, emission: emissionOf(H.glow), alpha: valueOf(H.alpha) * H.restK.value } },
};

/** One tool: where the layout places it, whether it is a standing tool, and its defaults for a page. */
export interface LiveStar {
  id: string;
  a: number;
  r: number;
  spread: number;
  /** A standing tool (presence "standing"); a triggered tool never carries a liveness. */
  standing: boolean;
  /** The status and liveness when the frame's state names none for this star. */
  status?: StarStatus;
  live?: LiveCode;
}

export interface LivenessProps extends AssetProps {
  stars: LiveStar[];
  /** Which overlays this handle draws, one InstancedMesh each. */
  kinds: LiveKind[];
  /** Also draw the tool star (L5.1, stars only) under the overlays: an asset page's context. */
  withStars?: boolean;
  /** The focus's neighbourhood (L7.2), so a mark sinks with its star when the star is unrelated to the focus. */
  related?: (focus: string) => ReadonlySet<string> | null;
}

/** The one gate: the liveness drawn on a tool, or null. Only an implemented standing tool that is shown carries one. */
export function liveKindOf(node: Pick<NodeState, 'status' | 'live' | 'hidden'>, standing: boolean): LiveKind | null {
  if (!standing || node.status !== 1 || node.hidden) return null;
  return KIND_OF[node.live] ?? null;
}

/** What is drawn for one star, as `probe()` reports it. */
export interface LiveMark {
  id: string;
  kind: LiveKind;
  status: number;
  live: number;
  standing: boolean;
  at: Vec3;
  size: number;
}

// ---- geometry: unit size, scaled per instance ----

/** Four L-shaped corner brackets of a unit square, in the XY plane (turned to face the camera in the shader). */
function bracketGeometry(): THREE.BufferGeometry {
  const arm = A.arm.value, w = A.width.value, position: number[] = [], uv: number[] = [];
  const quad = (x0: number, y0: number, x1: number, y1: number) => {
    for (const [x, y] of [[x0, y0], [x1, y0], [x1, y1], [x0, y0], [x1, y1], [x0, y1]] as const) {
      position.push(x, y, 0);
      uv.push((x + 1) / 2, (y + 1) / 2);
    }
  };
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      // the horizontal arm and the vertical arm of the corner (sx, sy), meeting at the corner
      quad(Math.min(sx, sx * (1 - arm)), Math.min(sy, sy * (1 - w)), Math.max(sx, sx * (1 - arm)), Math.max(sy, sy * (1 - w)));
      quad(Math.min(sx, sx * (1 - w)), Math.min(sy * (1 - w), sy * (1 - arm)), Math.max(sx, sx * (1 - w)), Math.max(sy * (1 - w), sy * (1 - arm)));
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return g;
}

const RING_TILT = R.tilt.value; // radians from the vertical: the ring leans well over, so it reads as a ring at the panel's angle

/** A thin unit ring, tilted about X; its uv.x runs once round it. */
function ringGeometry(): THREE.BufferGeometry {
  const g = new THREE.TorusGeometry(1, R.tube.value, 6, 72);
  g.rotateX(RING_TILT);
  return g;
}

/** A unit quad in the XY plane (turned to face the camera in the shader). */
function haloGeometry(): THREE.BufferGeometry {
  return new THREE.PlaneGeometry(2, 2);
}

// ---- shaders ----

/** Turns a unit XY shape to face the camera about the instance's centre, at the instance's scale. */
const billboardVertex = (pulse: string) => /* glsl */ `
  attribute float aSeed;
  uniform float uTime;
  uniform float uMotion;
  uniform float uPeriod;
  varying vec2 vUv;
  varying float vBeat;
  void main() {
    vUv = uv;
    mat4 mv = modelViewMatrix * instanceMatrix;
    float size = length(mv[0].xyz);
    float beat = 0.5 + 0.5 * sin(6.2831853 * (uTime / uPeriod + aSeed));
    vBeat = mix(0.5, beat, uMotion);
    ${pulse}
    vec4 c = mv * vec4(0.0, 0.0, 0.0, 1.0);
    c.xy += position.xy * size * grow;
    gl_Position = projectionMatrix * c;
  }
`;

/**
 * The brackets: a crisp contour of a fixed width on screen along every edge of each L, over a face
 * that is part see-through. The L is where max(|x|, |y|) is within `width` of 1 and min(|x|, |y|)
 * within `arm` of 1 (bracketGeometry), so the distance to its nearest edge is exact, and a bracket
 * whose stroke is thinner on screen than two contours is the contour all through, as flat as before.
 */
const bracketFragment = /* glsl */ `
  uniform vec3 uColour;
  uniform float uEmit;     // the emission at rest
  uniform vec2 uPulse;     // in motion: low, gain
  uniform float uMotion;
  uniform vec2 uShape;     // arm, width (units of the half-box)
  uniform vec3 uContour;   // core and feather in framebuffer pixels, the face's alpha
  varying vec2 vUv;
  varying float vBeat;
  void main() {
    float k = mix(1.0, uPulse.x + uPulse.y * vBeat, uMotion);
    vec2 a = abs(vUv * 2.0 - 1.0);
    float hi = max(a.x, a.y), lo = min(a.x, a.y);
    float d = min(min(1.0 - hi, hi - (1.0 - uShape.y)), lo - (1.0 - uShape.x));
    // the billboard is square to the screen, so one unit is the same count of pixels along x and y
    float unitPerPx = 2.0 * length(vec2(dFdx(vUv.x), dFdy(vUv.x)));
    float px = max(d, 0.0) / max(unitPerPx, 1e-7);
    float contour = 1.0 - smoothstep(uContour.x, uContour.x + uContour.y, px);
    gl_FragColor = vec4(uColour * uEmit * k, max(contour, uContour.z));
    #include <colorspace_fragment>
  }
`;

const haloFragment = /* glsl */ `
  uniform vec3 uColour;
  uniform float uEmit;
  uniform float uMotion;
  uniform vec4 uHalo;      // alpha, k at rest, k in motion: low and gain
  uniform float uFalloff;
  varying vec2 vUv;
  varying float vBeat;
  void main() {
    float d = length(vUv - 0.5) * 2.0;
    float soft = pow(max(1.0 - d, 0.0), uFalloff);  // max: a NaN would smear through the bloom
    float k = mix(uHalo.y, uHalo.z + uHalo.w * vBeat, uMotion);
    float a = soft * uHalo.x * k;           // additive (src alpha, one): the colour is scaled by a once
    gl_FragColor = vec4(uColour * uEmit, a);
    #include <colorspace_fragment>
  }
`;

const ringVertex = /* glsl */ `
  attribute float aSeed;
  uniform float uTime;
  uniform float uMotion;
  uniform float uPeriod;
  varying float vAround;
  varying vec3 vNormal;
  varying vec3 vToEye;
  void main() {
    vAround = uv.x;
    float ang = uMotion * 6.2831853 * (uTime / uPeriod + aSeed);
    float c = cos(ang), s = sin(ang);
    mat3 orbit = mat3(c, 0.0, -s, 0.0, 1.0, 0.0, s, 0.0, c);
    vec4 seen = modelViewMatrix * instanceMatrix * vec4(orbit * position, 1.0);
    // the instance is a uniform scale, so its upper 3 x 3 turns the normal as it is
    vNormal = normalMatrix * (mat3(instanceMatrix) * (orbit * normal));
    vToEye = -seen.xyz;
    gl_Position = projectionMatrix * seen;
  }
`;

/**
 * The ring: the tube's alpha falls toward its silhouette (the look's Fresnel term), so it reads as a
 * line with a core. A tube too thin on screen to show a falloff (its normal turns by a large part
 * of a turn inside one pixel) is drawn whole, as before.
 */
const ringFragment = /* glsl */ `
  uniform vec3 uColour;
  uniform float uEmit;     // the emission away from the head
  uniform vec2 uHead;      // the head's gain, the trail's exponent
  uniform vec2 uRim;       // the falloff toward the silhouette, its exponent
  uniform float uTime;
  uniform float uMotion;
  uniform float uPeriod;
  uniform float uDetail;
  varying float vAround;
  varying vec3 vNormal;
  varying vec3 vToEye;
  ${fresnelGlsl}
  void main() {
    float head = fract(vAround - uTime / uPeriod);
    float trail = pow(1.0 - head, uHead.y) * uMotion * uDetail;
    float k = 1.0 + uHead.x * trail;
    vec3 n = normalize(vNormal);
    float wide = 1.0 - smoothstep(0.35, 1.0, length(fwidth(n)));
    // the head keeps the whole tube: it reads thicker than the trail behind it
    float alpha = 1.0 - uRim.x * wide * (1.0 - trail) * lookFresnel(n, vToEye, uRim.y);
    gl_FragColor = vec4(uColour * uEmit * k, alpha);
    #include <colorspace_fragment>
  }
`;

const seedOf = (id: string) => {
  let h = 2166136261;
  for (const c of id) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return ((h >>> 0) % 10000) / 10000;
};
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));

export const createLiveness: AssetFactory<LivenessProps> = (props, look) => {
  const group = new THREE.Group();
  group.name = `l6-liveness:${props.kinds.join('+')}`;
  const stars = props.stars;
  const n = stars.length;
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  const starHandle: AssetHandle | null = props.withStars
    ? createToolStar({ theme: props.theme, stars: stars.map(({ id, a, r, spread, status }) => ({ id, a, r, spread, status })), parts: ['stars'] }, look)
    : null;
  if (starHandle) group.add(starHandle.group);

  interface Overlay { kind: LiveKind; mesh: THREE.InstancedMesh; ids: string[]; uniforms: Record<string, { value: number | THREE.Color | THREE.Vector2 | THREE.Vector3 | THREE.Vector4 }> }
  const overlays: Overlay[] = [...new Set(props.kinds)].map((kind) => {
    const form = LIVE_FORM[kind];
    const uniforms: Overlay['uniforms'] = {
      uColour: { value: new THREE.Color() }, uEmit: { value: LIVE_PEAK[kind].peak.emission },
      uTime: { value: 0 }, uMotion: { value: 1 }, uPeriod: { value: form.period }, uDetail: { value: 1 },
    };
    const contour = new THREE.Vector3(A.contourPx.value, A.contourFeatherPx.value, valueOf(A.fill));
    if (kind === 'attention') {
      uniforms.uPulse = { value: new THREE.Vector2(valueOf(A.pulseLow), valueOf(A.pulseGain)) };
      uniforms.uShape = { value: new THREE.Vector2(A.arm.value, A.width.value) };
      uniforms.uContour = { value: contour.clone() };
    } else if (kind === 'active') {
      uniforms.uHead = { value: new THREE.Vector2(valueOf(R.head), R.trail.value) };
      uniforms.uRim = { value: new THREE.Vector2(valueOf(R.rimFade), R.rimPower.value) };
    } else {
      uniforms.uHalo = { value: new THREE.Vector4(valueOf(H.alpha), H.restK.value, H.breathLow.value, H.breathGain.value) };
      uniforms.uFalloff = { value: H.falloff.value };
    }
    const geometry = kind === 'attention' ? bracketGeometry() : kind === 'active' ? ringGeometry() : haloGeometry();
    const seeds = new THREE.InstancedBufferAttribute(new Float32Array(Math.max(n, 1)), 1);
    seeds.setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute('aSeed', seeds);
    geometries.push(geometry);
    const material = new THREE.ShaderMaterial({
      name: `liveness:${kind}`, uniforms,
      vertexShader: kind === 'active' ? ringVertex : billboardVertex(kind === 'attention'
        ? `float grow = 1.0 + ${A.grow.value.toFixed(4)} * vBeat * uMotion;`     // the brackets spring outward on each beat
        : `float grow = 1.0 + ${H.grow.value.toFixed(4)} * (vBeat - 0.5) * uMotion;`), // the halo swells and settles
      fragmentShader: kind === 'attention' ? bracketFragment : kind === 'active' ? ringFragment : haloFragment,
      transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
      blending: kind === 'idle' ? THREE.AdditiveBlending : THREE.NormalBlending,
    });
    materials.push(material);
    const mesh = new THREE.InstancedMesh(geometry, material, Math.max(n, 1));
    mesh.name = `liveness:${kind}`;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false;
    mesh.count = 0;
    mesh.visible = false;
    mesh.renderOrder = kind === 'idle' ? -1 : 1; // the halo sits behind its star, the brackets and ring over it
    mesh.layers.enable(look.layers.bloom);
    // the contour keeps its width in CSS pixels: the shader measures in framebuffer pixels
    if (kind === 'attention') mesh.onBeforeRender = (renderer) => {
      const ratio = renderer.getPixelRatio();
      (uniforms.uContour!.value as THREE.Vector3).set(contour.x * ratio, contour.y * ratio, contour.z);
    };
    const ids: string[] = [];
    mesh.userData.ids = ids;
    mesh.userData.code = form.code;
    group.add(mesh);
    return { kind, mesh, ids, uniforms };
  });

  let painted: Theme = props.theme;
  const setTheme = (theme: Theme) => {
    painted = theme;
    overlays.forEach((o) => (o.uniforms.uColour!.value as THREE.Color).copy(look.colour(theme, LIVE_FORM[o.kind].colour)));
    starHandle?.setTheme?.(theme);
  };
  setTheme(props.theme);

  const marks: LiveMark[] = [];
  const legend = legendRecorder();
  let clock = 0;
  const sinkOf = new Float32Array(n).fill(-1); // as the star's dimOf: 0 at rest, 1 sunk; -1 before the first frame
  let focusSeen: string | null = null, related: ReadonlySet<string> | null = null;
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3();

  function update(dt: number, state: AssetState) {
    starHandle?.update(dt, state);
    const reduced = state.reduced;
    if (!reduced) clock += dt;
    const nodes = state.nodes ?? {};
    overlays.forEach((o) => {
      o.uniforms.uTime!.value = reduced ? 0 : clock;
      o.uniforms.uMotion!.value = reduced ? 0 : 1;
      o.uniforms.uDetail!.value = state.tier === 'low' ? 0 : 1;
      o.ids.length = 0;
    });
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
      const revealK = ignition(state as RevealState, star.a, star.r); // the tool star's reveal (L9.3), so a mark lights with its star
      if (revealK <= 0) continue;
      const legendView = legendLook(state, { id: star.id, kind: 'tool', code: LIVE_FORM[kind].code, node });
      legend.note(star.id, legendView);
      if (legendView.level === 2) continue;
      // sink with the star when it is unrelated to the focus (the tool star's own rule and timing)
      const sinkTarget = related && !related.has(star.id) ? 1 : 0;
      if (sinkOf[i]! < 0 || reduced) sinkOf[i] = sinkTarget;
      else sinkOf[i] = sinkTarget > sinkOf[i]! ? Math.min(sinkTarget, sinkOf[i]! + dt / DIM_S) : Math.max(sinkTarget, sinkOf[i]! - dt / DIM_S);
      const at = polar(star.a, star.r, starHeight(1, star.spread) * (1 - (1 - UNRELATED.height) * ease(sinkOf[i]!)));
      const size = LIVE_FORM[kind].size * revealK;
      const k = overlay.ids.length;
      overlay.mesh.setMatrixAt(k, m.compose(p.set(at[0], at[1], at[2]), q.identity(), s.setScalar(size)));
      (overlay.mesh.geometry.getAttribute('aSeed') as THREE.InstancedBufferAttribute).setX(k, seedOf(star.id));
      overlay.ids.push(star.id);
      marks.push({ id: star.id, kind, status: node.status, live: node.live, standing: star.standing, at, size });
    }
    legend.end();
    overlays.forEach((o) => {
      o.mesh.count = o.ids.length;
      o.mesh.visible = o.ids.length > 0;
      o.mesh.instanceMatrix.needsUpdate = true;
      o.mesh.geometry.getAttribute('aSeed').needsUpdate = true;
    });
  }

  group.userData.probe = () => ({
    kinds: overlays.map((o) => ({ kind: o.kind, code: LIVE_FORM[o.kind].code, period: LIVE_FORM[o.kind].period, mesh: o.mesh.name, count: o.ids.length, motion: o.uniforms.uMotion!.value })),
    marks: marks.map((x) => ({ ...x, at: [...x.at] })),
    legend: legend.report(),
  });

  // The look report (spec D12): each mark at rest, by its D12 row; the peak is the brightest of the
  // marks this handle draws. What a shader sets itself is stated beside the measured passes.
  const peaks = overlays.map((o) => LIVE_PEAK[o.kind]);
  const brightest = peaks.reduce((best, each) => (look.index(each.peak) > look.index(best.peak) ? each : best), peaks[0] ?? LIVE_PEAK.attention);
  const stated: Record<string, PassOverride> = {};
  for (const o of overlays) {
    if (o.kind === 'idle') stated[o.mesh.name] = { opacity: LIVE_PEAK.idle.peak.alpha };
    if (o.kind === 'attention') stated[o.mesh.name] = { lineWidthPx: A.contourPx.value };
  }
  const has = (kind: LiveKind) => overlays.some((o) => o.kind === kind);
  look.report.attach(group, (): LookAuthor => ({
    family: 'M05',
    theme: painted,
    colours: Object.fromEntries(overlays.map((o) => [o.kind, LIVE_FORM[o.kind].colour])),
    peak: brightest.peak,
    states: Object.fromEntries(peaks.map((each) => [each.row, each.peak])),
    facts: {
      ...(has('attention') ? {
        // the pulse in motion, as indices: the contour at the beat's trough and at its crest
        attentionLow: look.index({ ...LIVE_PEAK.attention.peak, emission: emissionOf(A.rest) * valueOf(A.pulseLow) }),
        attentionHigh: look.index({ ...LIVE_PEAK.attention.peak, emission: emissionOf(A.rest) * (valueOf(A.pulseLow) + valueOf(A.pulseGain)) }),
        attentionFill: valueOf(A.fill),
      } : {}),
      ...(has('active') ? {
        // the running head at its brightest, in motion
        activeHead: look.index({ ...LIVE_PEAK.active.peak, emission: emissionOf(R.rest) * (1 + valueOf(R.head)) }),
        activeRimFade: valueOf(R.rimFade),
      } : {}),
      ...(has('idle') ? {
        // the breath's crest, in motion
        idleHigh: look.index({ ...LIVE_PEAK.idle.peak, alpha: valueOf(H.alpha) * (H.breathLow.value + H.breathGain.value) }),
        idleAlpha: valueOf(H.alpha),
      } : {}),
    },
    passes: stated,
  }));

  return {
    group,
    update,
    setTheme,
    ...(starHandle?.pick ? { pick: starHandle.pick } : {}),
    dispose() {
      starHandle?.dispose();
      group.clear();
      geometries.forEach((g) => g.dispose());
      materials.forEach((x) => x.dispose());
    },
  };
};
