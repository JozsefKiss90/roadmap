/**
 * L5.2 need-glyph. Pure three.js, no React.
 *
 * One InstancedMesh draws every need (one draw call) as a faceted ankh (form.ts): a hollow loop of
 * electric-blue neon edges over a crossbar and stem, whose light core grows from the loop's centre
 * when the need is served, with a flash as it completes, and drains when it no longer is. The edges
 * come from barycentrics in the same shader, so they cost no extra call. Each glyph turns about y to
 * face the camera, so its silhouette always reads face-on; a served core breathes slowly.
 *
 * The cyberspace redesign (v2, spec D12 and D14, family M05): a darker glass body, facet edges of a
 * fixed width on screen (the look's lookFacetEdge chunk), and a hollow need's edge at its D12 index.
 * Above emission 1 the edge keeps its blue (l6-liveness/keep-hue.ts): scaled so its largest channel
 * is 1, not clipped toward cyan, the excess lifting it toward a lighter blue, so served, hollow and
 * focused edges still differ on screen; the bloom source takes the whole emission, so the glow is
 * today's. A focused or hovered need's edge lifts to D12 rank 1.
 * Every number of the look is in src/look/assets/l5-need-glyph.ts; the served core is as it was.
 *
 * States: hollow, filling, filled, hover, focused, dimmed. A need's status comes from the frame's
 * scene state (`nodes[id].status`, 1 when an implemented tool serves it); without one, from its
 * place's `served`. Dimmed: while `isolate` names something other than this need or the need kind
 * ('need' or 'L5.2'). The live legend (ticket 16, legend-match.ts): the Need entry hovered highlights
 * every need; another entry hovered recedes them, and isolated dims them as before.
 *
 * Every need sits at its layout place at NEED_Y plus its y-spread, never more. `userData.ids` names
 * the instances for picking; `group.userData.probe()` reports what is drawn, read back from the
 * instance buffers.
 */
import * as THREE from 'three';
import type { AssetFactory, AssetProps, AssetState, Theme } from '../../contract.ts';
import { NEED_Y, polar, type Vec3 } from '../../layout/index.ts';
import { LEGEND_FADE, legendLook, legendRecorder } from '../../legend-match.ts';
import { ignition, type RevealState } from '../../effects/l9-reveal-sequence/timeline.ts';
import { emissionOf, facetEdgeGlsl, valueOf } from '../../look/index.ts';
import type { LookAuthor, PeakSpec } from '../../look/index.ts';
import own from '../../look/assets/l5-need-glyph.ts';
import { billboardGlsl, edgeGlsl, facetedGeometry } from './facets.ts';
import { keepHueFor, keepHueGlsl } from '../l6-liveness/keep-hue.ts';
import { ankhFacets, CORE_CENTRE, FILL_S, NEED_SIZE } from './form.ts';

/** One need on the disc: its layout angle and radius and its y-spread; `served` when no scene state says. */
export interface NeedPlace { id: string; a: number; r: number; spread: number; served?: boolean }

export interface NeedGlyphProps extends AssetProps {
  needs: NeedPlace[];
  /** Seconds: drains and refills every served need on this period (an asset-page demo of the fill). */
  replayFill?: number;
}

/** What is drawn for one need, read back from the buffers. */
export interface DrawnNeed {
  id: string;
  /** Whether it is served now (the fill's target). */
  served: boolean;
  /** How full the core is drawn, 0 hollow to 1 filled. */
  fill: number;
  at: Vec3;
  /** Drawn size over the resting size (0 when not shown). */
  scale: number;
  edge: number;
  opacity: number;
  dimmed: boolean;
}

const L = own.params;
/** A hollow need's edge as a share of a served one's (its D12 index, src/look/assets/l5-need-glyph.ts). */
const HOLLOW_EDGE = valueOf(L.hollowEdge);
const HIGHLIGHT = 1.3;
const FLASH_S = 0.55;
const DIM = { opacity: 0.28, edge: 0.35 } as const;

const vertex = /* glsl */ `
  attribute vec3 bary;
  attribute float aPart;
  attribute vec4 aForm;  // fill, edge, opacity, flash
  attribute vec2 aLife;  // seed, highlight
  uniform float uTime;
  varying vec3 vBary;
  varying vec3 vNormal;
  varying float vPart;
  varying vec4 vForm;
  varying vec2 vLife;
  void main() {
    ${billboardGlsl}
    vec3 core = vec3(${CORE_CENTRE.map((v) => v.toFixed(3)).join(', ')});
    vec3 p = aPart > 0.5 ? mix(core, position, aForm.x) : position;
    vNormal = face * normal;
    vBary = bary;
    vPart = aPart;
    vForm = aForm;
    vLife = aLife;
    gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(face * p, 1.0);
  }
`;

const fragment = /* glsl */ `
  uniform vec3 uBody;
  uniform vec3 uEdge;
  uniform vec3 uCore;
  uniform float uNeon;
  uniform float uGlow;
  uniform float uEdgeEmit;    // the served edge's emission
  uniform float uHighlight;   // the edge's lift when hovered, focused or legend-lit
  uniform float uBloomHighlight; // the same lift in the bloom source: today's
  uniform float uInner;       // how far the filling core lights the glass
  uniform float uCoreEdgeWidth; // the core's facet lines: width (barycentric)
  uniform float uCoreEdgeMix;   // and share of neon
  uniform float uFlash;
  uniform float uEdgeWidthPx;   // the facet edge: core width and feather, in CSS pixels
  uniform float uEdgeFeatherPx;
  uniform float uPixelRatio;    // framebuffer pixels per CSS pixel
  uniform float uHueLift;       // above emission 1 the edge keeps its hue, lifting toward white by at most this
  uniform float uHueReach;      // as fast as this
  uniform float uKeepHue;       // 1 on screen, 0 in the bloom source (which takes the whole emission)
  uniform float uTime;
  uniform float uDetail;
  varying vec3 vBary;
  varying vec3 vNormal;
  varying float vPart;
  varying vec4 vForm;
  varying vec2 vLife;
  ${edgeGlsl}
  ${facetEdgeGlsl}
  ${keepHueGlsl}
  void main() {
    float shade = 0.4 + 0.6 * max(dot(normalize(vNormal), normalize(vec3(0.3, 0.8, 0.5))), 0.0);
    float fill = vForm.x;
    // on screen a highlighted edge lifts to D12 rank 1; the bloom source lifts it as today, so a
    // focused need's glow does not grow over its own form
    float level = vForm.y * (1.0 + mix(uBloomHighlight, uHighlight, uKeepHue) * vLife.y);
    // both edge lines are taken before the branch: a derivative inside one is undefined
    float coreLine = edgeLine(vBary, uCoreEdgeWidth);
    float line = lookFacetEdge(vBary, uEdgeWidthPx * uPixelRatio, uEdgeFeatherPx * uPixelRatio);
    vec3 col;
    if (vPart > 0.5) {
      float breathe = 0.85 + 0.15 * sin(uTime * 1.6 + vLife.x * 6.2831853) * uDetail;
      vec3 core = uCore * uGlow * breathe * (0.65 + 0.35 * shade);
      col = mix(core, uCore * uNeon, coreLine * uCoreEdgeMix);
    } else {
      // dark glass, lit from inside as the core fills; a crisp line of the edge colour on the facet edges
      vec3 body = uBody * shade + uEdge * uInner * fill * shade;
      // on screen the edge keeps kindNeedEdge's hue above 1 (not clipped toward cyan); the bloom
      // source takes its whole emission, so the glow is today's
      vec3 edge = uEdge * uEdgeEmit * level;
      col = mix(body, mix(edge, keepHue(edge, uHueLift, uHueReach), uKeepHue), line);
    }
    col += uCore * vForm.w * uNeon * uFlash;
    gl_FragColor = vec4(col, vForm.z);
    #include <colorspace_fragment>
  }
`;

const ease = (k: number) => 1 - Math.pow(1 - k, 3);
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const seedOf = (id: string) => {
  let h = 2166136261;
  for (const c of id) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return ((h >>> 0) % 10000) / 10000;
};

export const createNeedGlyph: AssetFactory<NeedGlyphProps> = (props, look) => {
  const group = new THREE.Group();
  group.name = 'l5-need-glyph';
  const needs = props.needs;
  const n = needs.length;
  const ids = needs.map((x) => x.id);
  const indexOf = new Map(ids.map((id, i) => [id, i]));

  const geometry = facetedGeometry(ankhFacets());
  const aForm = new THREE.InstancedBufferAttribute(new Float32Array(Math.max(n, 1) * 4), 4);
  const aLife = new THREE.InstancedBufferAttribute(new Float32Array(Math.max(n, 1) * 2), 2);
  aForm.setUsage(THREE.DynamicDrawUsage);
  aLife.setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('aForm', aForm);
  geometry.setAttribute('aLife', aLife);
  const uniforms = {
    uBody: { value: new THREE.Color() }, uEdge: { value: new THREE.Color() }, uCore: { value: new THREE.Color() },
    uNeon: { value: look.emissive.neon }, uGlow: { value: emissionOf(L.core) }, uTime: { value: 0 }, uDetail: { value: 1 },
    uEdgeEmit: { value: emissionOf(L.edge) }, uHighlight: { value: valueOf(L.highlight) }, uBloomHighlight: { value: L.bloomHighlight.value }, uInner: { value: L.innerLight.value },
    uCoreEdgeWidth: { value: L.coreEdgeWidth.value }, uCoreEdgeMix: { value: L.coreEdgeMix.value }, uFlash: { value: L.flash.value },
    uEdgeWidthPx: { value: valueOf(L.edgeWidthPx) }, uEdgeFeatherPx: { value: valueOf(L.edgeFeatherPx) },
    uPixelRatio: { value: 1 }, uHueLift: { value: valueOf(L.hueLift) }, uHueReach: { value: valueOf(L.hueReach) }, uKeepHue: { value: 1 },
  };
  const material = new THREE.ShaderMaterial({
    name: 'need-glyph:ankh', uniforms, vertexShader: vertex, fragmentShader: fragment,
    transparent: true, depthWrite: true, toneMapped: false,
  });
  const mesh = new THREE.InstancedMesh(geometry, material, Math.max(n, 1));
  mesh.name = 'need-glyph:needs';
  mesh.count = n;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;
  mesh.userData.ids = ids;
  mesh.layers.enable(look.layers.bloom);
  // the edge keeps its width in CSS pixels (the shader measures in framebuffer pixels), and its hue
  // on screen while the bloom source takes its whole emission
  mesh.onBeforeRender = (renderer, _scene, camera) => {
    uniforms.uPixelRatio.value = renderer.getPixelRatio();
    uniforms.uKeepHue.value = keepHueFor(camera, look.layers.bloom);
  };
  group.add(mesh);

  let painted: Theme = props.theme;
  const setTheme = (theme: Theme) => {
    painted = theme;
    // the hollow glass is the edge colour, very dark
    uniforms.uBody.value.copy(look.colour(theme, own.colours.body)).multiplyScalar(valueOf(L.body));
    uniforms.uEdge.value.copy(look.colour(theme, own.colours.edge));
    uniforms.uCore.value.copy(look.colour(theme, own.colours.core));
  };
  setTheme(props.theme);

  const fill = new Float32Array(n).fill(-1); // -1 before the first frame
  const flash = new Float32Array(n);
  const target = new Uint8Array(n);
  const dimmed = new Uint8Array(n);
  let clock = 0, replayClock = 0;
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3();
  const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
  const legend = legendRecorder();

  function update(dt: number, state: AssetState) {
    const reduced = state.reduced;
    const nodes = state.nodes ?? {};
    if (!reduced) clock += dt;
    uniforms.uTime.value = reduced ? 0 : clock;
    uniforms.uDetail.value = state.tier === 'low' || reduced ? 0 : 1;
    let replay = false;
    if (props.replayFill && !reduced) {
      replayClock += dt;
      if (replayClock >= props.replayFill) { replayClock = 0; replay = true; }
    }
    legend.begin();
    for (let i = 0; i < n; i++) {
      const need = needs[i]!;
      const node = nodes[need.id];
      const want = node ? (node.status === 1 ? 1 : 0) : need.served ? 1 : 0;
      target[i] = want;
      if (replay && want === 1) fill[i] = 0;
      if (fill[i]! < 0 || reduced) { fill[i] = want; flash[i] = 0; }
      else if (fill[i]! < want) {
        fill[i] = Math.min(1, fill[i]! + dt / FILL_S);
        if (fill[i] === 1) flash[i] = 1; // completes: flash
      } else if (fill[i]! > want) fill[i] = Math.max(0, fill[i]! - (2 * dt) / FILL_S);
      flash[i] = reduced ? 0 : Math.max(0, flash[i]! - dt / FLASH_S);
      const revealK = ignition(state as RevealState, need.a, need.r); // the reveal (L9.3), as the tool star
      const legendView = legendLook(state, { id: need.id, kind: 'need', code: 'L5.2' });
      if (revealK > 0) legend.note(need.id, legendView);
      const on = state.hover === need.id || state.focus === need.id || legendView.lit;
      const dim = legendView.level > 0;
      dimmed[i] = dim ? 1 : 0;
      const size = NEED_SIZE * (on ? HIGHLIGHT : 1) * (0.3 + 0.7 * ease(revealK));
      const at = polar(need.a, need.r, NEED_Y + need.spread);
      if (revealK > 0) mesh.setMatrixAt(i, m.compose(p.set(at[0], at[1], at[2]), q.identity(), s.setScalar(size)));
      else mesh.setMatrixAt(i, ZERO);
      const edge = (legendView.level === 2 ? DIM.edge : legendView.level === 1 ? LEGEND_FADE[1] * 1.5 : 1) * (HOLLOW_EDGE + (1 - HOLLOW_EDGE) * fill[i]!);
      aForm.setXYZW(i, fill[i]!, edge, legendView.level === 2 ? DIM.opacity : legendView.level === 1 ? 0.55 : 1, Math.sin((Math.PI / 2) * flash[i]!));
      aLife.setXY(i, seedOf(need.id), on ? 1 : 0);
    }
    legend.end();
    mesh.instanceMatrix.needsUpdate = true;
    aForm.needsUpdate = true;
    aLife.needsUpdate = true;
    mesh.boundingSphere = null;
  }

  /** What is drawn for one need, read back from the instance buffers. */
  function needOf(id: string): DrawnNeed | null {
    const i = indexOf.get(id);
    if (i === undefined) return null;
    mesh.getMatrixAt(i, m);
    m.decompose(p, q, s);
    const scale = Math.hypot(m.elements[0]!, m.elements[1]!, m.elements[2]!) / NEED_SIZE;
    return {
      id, served: target[i] === 1, fill: aForm.getX(i), at: [p.x, p.y, p.z], scale,
      edge: aForm.getY(i), opacity: aForm.getZ(i), dimmed: dimmed[i] === 1,
    };
  }
  group.userData.formOf = needOf;
  // A test seam for the redesign's check (scripts/check-21/45-glyphs.mjs), so the reported emission
  // is tied to what the shader draws: `emissionTest(e)` draws every edge at emission e (times its own
  // level) with the core and the inner light off, until `emissionTest(null)` puts them back. The
  // page's own frame is not run in between; nothing else changes. A function: JSON and Playwright
  // drop it, so the probe's data reads as before.
  const kept = { edge: uniforms.uEdgeEmit.value, glow: uniforms.uGlow.value, neon: uniforms.uNeon.value, inner: uniforms.uInner.value };
  const emissionTest = (e: number | null) => {
    const off = e !== null;
    uniforms.uEdgeEmit.value = off ? e : kept.edge;
    uniforms.uGlow.value = off ? 0 : kept.glow;
    uniforms.uNeon.value = off ? 0 : kept.neon;
    uniforms.uInner.value = off ? 0 : kept.inner;
  };
  group.userData.probe = () => ({
    kind: 'need', count: n, calls: 1, size: NEED_SIZE, base: NEED_Y,
    needs: ids.map((id) => needOf(id)!),
    legend: legend.report(),
    emissionTest,
  });

  // The look report (spec D12): the facet edge is the glyph's brightest mark, served or hollow. The
  // peak follows what is drawn: a served need's edge once any need is served.
  const edgePeak = (share: number, lift = 0): PeakSpec => ({ role: 'edge', colour: own.colours.edge, emission: uniforms.uEdgeEmit.value * share * (1 + lift), alpha: 1 });
  look.report.attach(group, (): LookAuthor => ({
    family: 'M05',
    theme: painted,
    colours: own.colours,
    peak: target.some((each) => each === 1) ? edgePeak(1) : edgePeak(HOLLOW_EDGE),
    states: { servedNeed: edgePeak(1), unservedNeed: edgePeak(HOLLOW_EDGE) },
    facts: {
      body: valueOf(L.body),
      edgeWidthPx: uniforms.uEdgeWidthPx.value,
      servedHighlighted: look.index(edgePeak(1, uniforms.uHighlight.value)),
      unservedHighlighted: look.index(edgePeak(HOLLOW_EDGE, uniforms.uHighlight.value)),
      core: look.index({ colour: own.colours.core, emission: emissionOf(L.core), alpha: 1 }),
    },
    passes: { 'need-glyph:needs': { lineWidthPx: uniforms.uEdgeWidthPx.value } },
  }));

  return {
    group,
    update,
    setTheme,
    pick: [mesh],
    dispose() {
      group.clear();
      geometry.dispose();
      material.dispose();
    },
  };
};
