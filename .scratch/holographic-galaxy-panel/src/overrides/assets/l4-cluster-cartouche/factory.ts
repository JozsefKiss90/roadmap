/**
 * HOLOGRAPHIC GALAXY PANEL MOCK-UP: a copy of src/assets/l4-cluster-cartouche/factory.ts in which the
 * crystal is a REZ asset, one symbol class with the L3.4 sphere and the L3.5 pyramids. Shape, sizes,
 * v7's unlit rest, the pad, the glint, the pulse, the pick target and every state are today's. What changes:
 *   - the obsidian glass passes are gone. The crystal is light grains on its fixed hull
 *     (src/crystal-grains.ts): facet grains brightest at grazing angles (Fresnel), an edge cohort
 *     crowding the real edges, faint interior grains, a seeded deep-to-bright hue ramp with a hot step
 *     where the light crowds, a shimmer per grain, a band of light travelling up, and a low cyan-magenta
 *     shift at the rim. They are additive with no depth write, and the lit crystal's are on the bloom layer;
 *   - the edges are the copied line shader's thin laser lines (moves.ts LINE_MOVES, crystals:*), and the
 *     edge cohort beats with them on the shared pulse;
 *   - under reduced motion, no shimmer, beat or band: the grains hold their mean.
 * The numbers are the revised look's (overrides/look/assets/l4-cluster-cartouche.ts, `grains`).
 *
 * L4.1 cluster-cartouche v4 (ticket 35, spec revision 3 D7): one vertical holographic obsidian
 * crystal per cluster, on its gem slot (clusterCartouches), ported from the direction frame's S0
 * drawing (src/direction-s0/drawings.ts at 34c04d6, removed by ticket 40, `crystals`). It replaces the v3 rose gem completely.
 *
 * Each crystal is the kit's master crystal (crystal.ts, MASTER_CRYSTAL in src/assets/kit/crystal.ts),
 * the same shape for every cluster since v6 (the owner's request, 2026-12-07; it was a 13-point hull
 * seeded by the cluster id before); a lit cluster (one implemented tool) stands taller and wider than an unlit one.
 * Every cluster's hull is built at BOTH sizes into one merged geometry, and the vertex shader shows
 * the size the cluster's state asks for, so the lit rule, hover, focus and dim change no geometry.
 *
 *   glass   (today's; replaced in this copy by the grains) the kit's two passes over that one geometry (crystalPasses): the back faces, then the
 *           front faces, neither writing depth (render orders 5 and 6), shaded by look's crystal GLSL
 *           (v6: lookCrystalShine, polished obsidian: a clean value per facet, a whole-facet highlight
 *           in crystal.node, a sky sheen; dark violet interior, tint toward the rim; the unlit form in its own roles since recolour 2,
 *           crystal.interiorUnlit and crystal.tintUnlit). Never on the bloom layer.
 *   edges   the hull edges as vector lines (look.lines), one line object per colour group (D16):
 *           crystal.edge for the lit crystals' edges and their projector pads, crystal.edgeUnlitVivid
 *           for the unlit ones' (crystal.edgeUnlit before recolour 2). The lit object is on the bloom layer as a partial member: in the
 *           bloom source pass it draws its edges alone, not the pads (userData.bloomSource).
 *   glint   [designed: 35] one bright edge, travelling: each lit crystal in turn, every 9 s.
 *   pulse   [designed: 35] the focus sweep as one ring growing out of the focused crystal's pad over 0.9 s.
 *
 * Recolour 3 (the owner's request, 2026-12-07: "Remove the small white dots from the active obsidian
 * cluster gems."): a lit crystal no longer draws its vertex nodes or its interior specks; it draws no
 * points at all.
 *
 * Pick target: an instanced proxy (one prism per cluster, at the slot, as tall as its crystal) that
 * draws nothing; `userData.ids[instanceId]` names the cluster and `userData.lit` lists the lit ones.
 * Every number is in src/look/assets/l4-cluster-cartouche.ts; colours are D6 roles.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { AssetFactory, AssetProps, AssetState, Theme } from '../../contract.ts';
import type { Cartouche } from '../../layout/index.ts';
import { legendLook, legendRecorder } from '../../legend-match.ts';
import own from '../../look/assets/l4-cluster-cartouche.ts';
import { LINES, type SegmentStyle, type VectorLine } from '../../look/lines.ts';
import type { LookAuthor, PeakSpec } from '../../look/report.ts';
import { MASTER_CRYSTAL_POINT_COUNT } from '../kit/crystal.ts';
import { Ink } from '../kit/ink.ts';
import { CRYSTAL_BASE, crystalGeometry, crystalShape, crystalSize, glintEdge } from './crystal.ts';
import { cartoucheFlags, cartoucheSubject, type TileFlags } from './lit.ts';
import { crystalGrains, GRAIN } from '@holo/crystal-grains.ts';
import { PULSE } from '@holo/pulse.ts';

export interface ClusterCartoucheProps extends AssetProps {
  /** The tiles, from clusterCartouches(data, layout). */
  cartouches: readonly Cartouche[];
  /** Clusters lit when the frame carries no scene nodes (litClusters on the data). */
  lit?: readonly string[];
  /** Star or need id → its cluster, so a focused star keeps its own cluster's crystal undimmed. */
  clusterOf?: Readonly<Record<string, string>>;
  /**
   * Line and point widths are multiplied by this where the renderer's own pixel ratio does not say
   * how large they are shown (the legend's icon cell). Not given: 1.
   */
  pixelScale?: number;
  /** The glass's light where it is drawn small without the composer (the legend): its colour times this. Not given: 1. */
  faceEmission?: number;
}

const P = own.params;
/** Seconds the focus pulse takes ([G] v1's sweep). */
export const TRACE_S = P.pulse.trace.value;
/** Seconds between two glints of one lit crystal ([G] v1's sparkle period). */
const GLINT_PERIOD_S = P.glint.period.value;

// The hull stays fixed; all motion is a change in the light a grain carries (L3.5).
const vertexShader = /* glsl */ `
  attribute vec3 aNormal;
  attribute float aScale, aSeed, aKind, aEdge, aIndex, aLit;
  uniform vec4 uState[CRYSTALS];
  uniform float uWhich, uTime, uMotion, uBeat;
  uniform float uSize, uPxPerUnit, uPixelRatio, uMinPx, uMaxPx;
  uniform float uAlphaFace, uFresnel, uEdge, uLower, uShimmer, uRate, uPulse;
  uniform vec2 uInnerAlpha;
  uniform vec4 uBand;   // gain, speed (heights/s), period (heights), half-width (share of the period)
  uniform float uBase, uHeight, uHoverFace, uFocusFace, uDim, uUnlitAlpha;
  varying float vSeed, vAlpha, vHighlight, vGrazing;
  void main() {
    vec4 s = uState[int(aIndex + 0.5)];
    // each cluster's grains are here at both sizes, and in both objects: draw only the size its state asks for, in its own object
    if (abs(aLit - s.x) > 0.5 || abs(aLit - uWhich) > 0.5) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 0.0; return; }
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vSeed = aSeed;
    vHighlight = 0.0;
    vGrazing = 0.0;
    if (aKind < ${GRAIN.inner}.0) {
      vec3 n = normalize(normalMatrix * aNormal);
      float grazing = 1.0 - abs(dot(n, normalize(-mv.xyz)));
      vGrazing = grazing * grazing;
      float plane = 0.84 + 0.16 * dot(n, normalize(vec3(-0.8, 0.3, 0.5)));
      vHighlight = aEdge;
      vAlpha = (uAlphaFace + uFresnel * vGrazing + uEdge * aEdge) * plane * (aNormal.y < 0.0 ? uLower : 1.0);
      // the edge cohort beats with the laser edges on the shared pulse (mean 0)
      vAlpha *= 1.0 + uPulse * uBeat * aEdge;
    } else {
      vAlpha = mix(uInnerAlpha.x, uInnerAlpha.y, aSeed);
    }
    vAlpha *= 1.0 + uShimmer * sin(uTime * uRate + aSeed * 6.2831853) * uMotion;
    // L3.5's band, up the crystal; its envelope and slope vanish where the phase wraps
    float phase = fract(((position.y - uBase) / uHeight - uBand.y * uTime) / uBand.z + aSeed * 0.04);
    float band = (1.0 - smoothstep(0.0, uBand.w, abs(phase - 0.5))) * uMotion;
    vHighlight = max(vHighlight, band);
    vAlpha *= 1.0 + uBand.x * band;
    // v7: an unlit crystal at rest; a hover or focus lifts it, a focus elsewhere dims it
    vAlpha *= max(mix(1.0, uHoverFace, s.y), mix(1.0, uFocusFace, s.z)) * mix(uUnlitAlpha, 1.0, aLit) * mix(1.0, uDim, s.w);
    float px = uSize * aScale * uPxPerUnit / max(-mv.z, 1e-3);
    gl_PointSize = clamp(px, uMinPx, uMaxPx) * uPixelRatio;
    gl_Position = projectionMatrix * mv;
  }
`;

const fragmentShader = /* glsl */ `
  uniform vec3 uDeep, uBright, uHot, uChromaCyan, uChromaMagenta;
  uniform float uHotThreshold, uEmission, uChroma;
  varying float vSeed, vAlpha, vHighlight, vGrazing;
  void main() {
    float d = length(gl_PointCoord - vec2(0.5));
    if (d > 0.5) discard;
    float soft = exp(-d * d * 10.0);
    // L3.5's ramp, deep to bright by seed; where the light crowds, brighter
    vec3 colour = mix(uDeep, uBright, max(smoothstep(0.35, 0.95, vSeed), 0.6 * vHighlight));
    // the holographic shift at the rim, cyan to magenta by seed
    colour = mix(colour, mix(uChromaCyan, uChromaMagenta, vSeed), uChroma * vGrazing);
    // L3.5's hot step, on the brightest seeds where the light crowds
    if (vSeed > uHotThreshold) colour = mix(colour, uHot, smoothstep(0.4, 1.0, vHighlight));
    gl_FragColor = vec4(colour * uEmission * mix(0.75, 1.0, vSeed), vAlpha * soft);
    #include <colorspace_fragment>
  }
`;

type P3 = [number, number, number];
/** A placeholder colour for the kit's constructors; setTheme paints every role. */
const BLANK = new THREE.Color();
const add = (a: readonly number[], x: number, y: number, z: number): P3 => [a[0]! + x, a[1]! + y, a[2]! + z];

export const createClusterCartouche: AssetFactory<ClusterCartoucheProps> = (props, look) => {
  const tiles = props.cartouches;
  const n = tiles.length;
  const widthScale = props.pixelScale ?? 1;
  const lit = crystalSize(true), unlit = crystalSize(false);

  // ---------- the grains: every crystal at both sizes, one geometry, a lit and an unlit object ----------
  const Gr = P.grains;
  const countsFor = (on: boolean) => {
    const k = on ? 1 : Gr.unlitShare.value;
    return { facet: Math.round(Gr.count.facet.value * k), edge: Math.round(Gr.count.edge.value * k), inner: Math.round(Gr.count.inner.value * k) };
  };
  const parts: THREE.BufferGeometry[] = [];
  tiles.forEach((t, i) => {
    for (const on of [true, false]) {
      const hull = crystalGeometry(t.id, on);
      const g = crystalGrains(`${t.id}:${on ? 'lit' : 'unlit'}`, hull, crystalShape(t.id, on), countsFor(on), Gr.jitter.value * (on ? lit : unlit).w);
      hull.dispose();
      const count = g.kind.length;
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(g.positions, 3));
      geo.setAttribute('aNormal', new THREE.BufferAttribute(g.normals, 3));
      geo.setAttribute('aScale', new THREE.BufferAttribute(g.scale, 1));
      geo.setAttribute('aSeed', new THREE.BufferAttribute(g.seed, 1));
      geo.setAttribute('aKind', new THREE.BufferAttribute(g.kind, 1));
      geo.setAttribute('aEdge', new THREE.BufferAttribute(g.edge, 1));
      geo.setAttribute('aIndex', new THREE.Float32BufferAttribute(new Float32Array(count).fill(i), 1));
      geo.setAttribute('aLit', new THREE.Float32BufferAttribute(new Float32Array(count).fill(on ? 1 : 0), 1));
      parts.push(geo.translate(t.world[0], CRYSTAL_BASE, t.world[2]));
    }
  });
  const geometry = parts.length ? mergeGeometries(parts) : new THREE.BufferGeometry();
  parts.forEach((g) => g.dispose());
  const grainCount = geometry.getAttribute('position')?.count ?? 0;
  const state = Array.from({ length: Math.max(1, n) }, () => new THREE.Vector4());
  const shared = {
    uState: { value: state },
    uTime: PULSE.uTime, uMotion: PULSE.uMotion, uBeat: PULSE.uBeat,
    uSize: { value: Gr.points.sizeWorld.value }, uPxPerUnit: { value: 500 }, uPixelRatio: { value: 1 },
    uMinPx: { value: Gr.points.minPx.value * widthScale }, uMaxPx: { value: Gr.points.maxPx.value * widthScale },
    uAlphaFace: { value: Gr.face.alpha.value }, uFresnel: { value: Gr.face.fresnel.value }, uEdge: { value: Gr.face.edge.value },
    uLower: { value: Gr.face.lower.value }, uShimmer: { value: Gr.face.shimmer.value }, uRate: { value: Gr.face.rate.value },
    uPulse: { value: Gr.face.pulse.value },
    uInnerAlpha: { value: new THREE.Vector2(Gr.inner.minAlpha.value, Gr.inner.maxAlpha.value) },
    uBand: { value: new THREE.Vector4(Gr.band.gain.value, Gr.band.speed.value, Gr.band.period.value, Gr.band.width.value) },
    uBase: { value: CRYSTAL_BASE }, uHeight: { value: lit.h },
    uHoverFace: { value: P.states.hoverFace.value }, uFocusFace: { value: P.states.focusFace.value }, uDim: { value: P.states.dim.value },
    uUnlitAlpha: { value: Gr.unlit.alpha.value },
    uChroma: { value: Gr.chroma.value }, uChromaCyan: { value: new THREE.Color() }, uChromaMagenta: { value: new THREE.Color() },
    uHot: { value: new THREE.Color() },
  };
  const grainObject = (on: boolean) => {
    const material = new THREE.ShaderMaterial({
      name: on ? 'crystals:grains' : 'crystals:grains-unlit',
      uniforms: {
        ...shared, uWhich: { value: on ? 1 : 0 },
        uDeep: { value: new THREE.Color() }, uBright: { value: new THREE.Color() },
        // the unlit crystal takes no hot step, as its edges take no hot core
        uHotThreshold: { value: on ? Gr.hotThreshold.value : 2 },
        uEmission: { value: (on ? Gr.face.emission.value : Gr.unlit.emission.value) * (props.faceEmission ?? 1) },
      },
      defines: { CRYSTALS: String(Math.max(1, n)) },
      vertexShader, fragmentShader,
      transparent: true, depthTest: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
    });
    const points = new THREE.Points(geometry, material);
    points.name = material.name;
    points.frustumCulled = false;
    points.renderOrder = P.renderOrder.front.value;
    points.userData.kit = 'particles';
    points.layers.set(look.layers.base);
    if (on) points.layers.enable(look.layers.bloom);
    return { points, material };
  };
  const grainsLit = grainObject(true), grainsUnlit = grainObject(false);
  const viewport = new THREE.Vector2();

  // ---------- the lines: lit edges then the pads (crystal.edge), unlit edges (crystal.edgeUnlit) ----------
  const E = P.edge, PAD = P.pad;
  const litInk = new Ink(BLANK), unlitInk = new Ink(BLANK);
  const litEdges: [number, number][] = [], unlitEdges: [number, number][] = [], pads: [number, number][] = [];
  const shapes = tiles.map((t) => ({ lit: crystalShape(t.id, true), unlit: crystalShape(t.id, false) }));
  const glintAt: [P3, P3][] = [];
  tiles.forEach((t, i) => {
    const [x, , z] = t.world;
    const place = (p: readonly number[]) => add(p, x, CRYSTAL_BASE, z);
    for (const [ink, list, shape, style] of [[litInk, litEdges, shapes[i]!.lit, E.lit], [unlitInk, unlitEdges, shapes[i]!.unlit, E.unlit]] as const) {
      list.push([ink.count, shape.edges.length]);
      for (const [a, b] of shape.edges) ink.seg(place(a), place(b), style.widthPx.value, style.alpha.value, style.haloAlpha.value);
    }
    const [a, b] = glintEdge(shapes[i]!.lit.edges);
    glintAt.push([place(a), place(b)]);
  });
  const edgeCount = litInk.count;
  const segments = PAD.segments.value;
  tiles.forEach((t) => {
    const [x, , z] = t.world;
    pads.push([litInk.count, 2 * segments]);
    for (const [r, alpha] of [[PAD.inner.value, PAD.innerAlpha.value], [PAD.outer.value, PAD.outerAlpha.value]] as const) {
      for (let k = 0; k < segments; k += 1) {
        const a0 = (k / segments) * Math.PI * 2, a1 = ((k + 1) / segments) * Math.PI * 2;
        litInk.seg([x + Math.cos(a0) * r, PAD.y.value, z + Math.sin(a0) * r], [x + Math.cos(a1) * r, PAD.y.value, z + Math.sin(a1) * r], PAD.widthPx.value, alpha);
      }
    }
  });
  const line = (name: string, ink: Ink): VectorLine => LINES.create({
    name, coreName: 'core', haloName: 'halo',
    positions: ink.positions.length ? ink.positions : [0, 0, 0, 0, 0, 0],
    styles: ink.styles.length ? ink.styles : [{ widthPx: 1, alpha: 0, haloAlpha: 0, capped: false }],
    haloScale: P.haloScale.value, filterPx: P.filterPx.value, encodedAlphaPower: P.encodedAlphaPower.value, layer: look.layers.base,
  });
  const edgesLit = line('crystals:edges', litInk), edgesUnlit = line('crystals:edges-unlit', unlitInk);
  // v7: the unlit edges rest at a hovered edge's alpha (held to 1); a hover or focus multiplies it again in restyle
  const unlitLift = P.states.unlitRest;
  const restLit = litInk.styles.map((s) => ({ ...s }));
  const restUnlit = unlitInk.styles.map((s) => ({ ...s, widthPx: s.widthPx + unlitLift.widthPx.value, alpha: Math.min(1, s.alpha * unlitLift.alpha.value) }));
  // v6, sharp edges: each segment's share of its alpha by the side of its crystal it is on (1 near, E.back far);
  // the pads, after the lit edges, are never faded
  const fadeLit = new Float32Array(litInk.count).fill(1), fadeUnlit = new Float32Array(unlitInk.count).fill(1);
  // the lit edges bloom; in the bloom source pass the object draws its edges alone, not the pads after them
  // (at the look's bloom share of their light: the frame's crystals keep crisp edges)
  const share = P.bloomShare.value;
  for (const o of [edgesLit.core, edgesLit.halo]) {
    o.layers.enable(look.layers.bloom);
    o.userData.bloomSource = (on: boolean) => {
      (edgesLit.geometry as THREE.InstancedBufferGeometry).instanceCount = on ? edgeCount : Infinity;
      (o.material as THREE.ShaderMaterial).uniforms.uEmission!.value = E.lit.emission.value * (on ? share : 1);
    };
  }

  // the glint: one unit segment up y, carried onto its edge by its pivot's matrix
  const G = P.glint;
  const glint = LINES.create({
    name: 'crystals:glint', coreName: 'core', haloName: 'halo',
    positions: [0, 0, 0, 0, 1, 0], styles: [{ widthPx: G.widthPx.value * widthScale, alpha: G.alpha.value, haloAlpha: G.haloAlpha.value, capped: true }],
    haloScale: P.haloScale.value, filterPx: P.filterPx.value, encodedAlphaPower: P.encodedAlphaPower.value, layer: look.layers.base,
  });
  const glintPivot = new THREE.Group();
  glintPivot.name = 'crystals:glint';
  glintPivot.matrixAutoUpdate = false;
  glintPivot.add(glint.halo, glint.core);
  for (const o of [glint.core, glint.halo]) { o.layers.enable(look.layers.bloom); o.visible = false; }
  const parkAt = (p: readonly number[]) => { glintPivot.matrix.makeScale(1e-6, 1e-6, 1e-6).setPosition(p[0]!, p[1]!, p[2]!); glintPivot.matrixWorldNeedsUpdate = true; };
  parkAt(glintAt[0]?.[0] ?? [0, 0, 0]);

  // the pulse: one unit ring on the floor, scaled out from the focused crystal's pad
  const U = P.pulse, ring = new Ink(BLANK), ringSegments = 48;
  for (let k = 0; k < ringSegments; k += 1) {
    const a0 = (k / ringSegments) * Math.PI * 2, a1 = ((k + 1) / ringSegments) * Math.PI * 2;
    ring.seg([Math.cos(a0), 0, Math.sin(a0)], [Math.cos(a1), 0, Math.sin(a1)], U.widthPx.value * widthScale, U.alpha.value);
  }
  const pulse = line('crystals:pulse', ring);
  const pulsePivot = new THREE.Group();
  pulsePivot.name = 'crystals:pulse';
  pulsePivot.add(pulse.halo, pulse.core);
  pulse.core.visible = pulse.halo.visible = false;
  const pulseAt = (i: number, r: number) => { const t = tiles[i]; if (t) pulsePivot.position.set(t.world[0], PAD.y.value, t.world[2]); pulsePivot.scale.setScalar(r); };
  pulseAt(0, PAD.outer.value);

  // ---------- the pick target: a prism per cluster that draws nothing ----------
  const proxyGeometry = new THREE.CylinderGeometry(1, 1, 1, 6).translate(0, 0.5, 0);
  const proxyMaterial = new THREE.MeshBasicMaterial({ visible: false });
  const proxy = new THREE.InstancedMesh(proxyGeometry, proxyMaterial, Math.max(1, n));
  proxy.name = 'cluster-cartouches';
  proxy.count = n;
  proxy.frustumCulled = false;
  proxy.userData.ids = tiles.map((t) => t.id);
  proxy.userData.lit = [] as string[];
  const m = new THREE.Matrix4();
  const placeProxy = (i: number, on: boolean) => {
    const t = tiles[i]!, s = on ? lit : unlit;
    m.makeScale(s.w * 1.15, CRYSTAL_BASE + s.h, s.w * 1.15).setPosition(t.world[0], 0, t.world[2]);
    proxy.setMatrixAt(i, m);
  };
  tiles.forEach((_, i) => placeProxy(i, false));

  const group = new THREE.Group();
  group.name = 'l4-cluster-cartouche';
  group.add(grainsUnlit.points, grainsLit.points, edgesUnlit.halo, edgesUnlit.core, edgesLit.halo, edgesLit.core, glintPivot, pulsePivot, proxy);

  // ---------- theme: the scene is painted in the scene theme whatever the page's (D6) ----------
  let painted: Theme = look.sceneTheme;
  const C = own.colours;
  const setTheme = (_theme: Theme) => {
    const theme = look.sceneTheme;
    painted = theme;
    const colour = (key: string) => look.colour(theme, key);
    grainsLit.material.uniforms.uDeep!.value.copy(colour(C.grainDeep));
    grainsLit.material.uniforms.uBright!.value.copy(colour(C.grainBright));
    grainsUnlit.material.uniforms.uDeep!.value.copy(colour(C.grainDeepUnlit));
    grainsUnlit.material.uniforms.uBright!.value.copy(colour(C.grainBrightUnlit));
    shared.uHot.value.copy(colour(C.grainHot));
    shared.uChromaCyan.value.copy(colour(C.chromaCyan));
    shared.uChromaMagenta.value.copy(colour(C.chromaMagenta));
    edgesLit.setColour(colour(C.edge), E.lit.emission.value);
    edgesUnlit.setColour(colour(C.edgeUnlit), E.unlit.emission.value);
    pulse.setColour(colour(C.edge), 1);
    glint.setColour(colour(C.node), 1);
  };
  setTheme(props.theme);

  // ---------- states ----------
  const litDefault = new Set(props.lit ?? []);
  const clusterOf = props.clusterOf ?? {};
  const flagsOf: TileFlags[] = tiles.map(() => ({ lit: false, hover: false, focus: false, dim: false }));
  const legend = legendRecorder();
  let litList: number[] = [];
  const S = P.states;

  const restyle = (line: VectorLine, rest: readonly SegmentStyle[], ranges: readonly [number, number][], show: (f: TileFlags) => boolean, hotWidth: boolean, fade?: Float32Array) => {
    const attribute = line.geometry.getAttribute('instanceStyle') as THREE.InstancedBufferAttribute;
    ranges.forEach(([start, count], i) => {
      const f = flagsOf[i]!, on = show(f);
      const gain = f.focus ? S.focusAlpha.value : f.hover ? S.hoverAlpha.value : 1;
      const wider = hotWidth ? (f.focus ? S.focusWidthPx.value : f.hover ? S.hoverWidthPx.value : 0) : 0;
      const dim = f.dim ? S.dim.value : 1;
      for (let k = start; k < start + count; k += 1) {
        const s = rest[k]!, far = fade ? fade[k]! : 1;
        attribute.setXYZW(k, (s.widthPx + wider) * widthScale, on ? Math.min(1, s.alpha * gain) * dim * far : 0, on ? s.haloAlpha * dim * far : 0, s.capped ? 1 : 0);
      }
    });
    attribute.needsUpdate = true;
  };

  const restyleEdges = () => {
    restyle(edgesLit, restLit, litEdges, (f) => f.lit, true, fadeLit);
    restyle(edgesUnlit, restUnlit, unlitEdges, (f) => !f.lit, true, fadeUnlit);
  };

  // which side of its crystal each edge is on, from the camera that draws the glass (L5.3's legend camera too)
  const eye = new THREE.Vector3(), seen = new THREE.Vector3(Number.NaN, 0, 0), toEye = new THREE.Vector3(), inverse = new THREE.Matrix4();
  const far = E.back.value;
  const face = (camera: THREE.Camera) => {
    inverse.copy(group.matrixWorld).invert();
    eye.setFromMatrixPosition(camera.matrixWorld).applyMatrix4(inverse);
    if (eye.distanceToSquared(seen) < 1e-10) return;
    seen.copy(eye);
    tiles.forEach((t, i) => {
      for (const [list, shape, fade, size] of [[litEdges, shapes[i]!.lit, fadeLit, lit], [unlitEdges, shapes[i]!.unlit, fadeUnlit, unlit]] as const) {
        const [start] = list[i]!;
        toEye.set(eye.x - t.world[0], eye.y - (CRYSTAL_BASE + size.h / 2), eye.z - t.world[2]);
        shape.normals.forEach(([m, n], j) => {
          const near = m[0] * toEye.x + m[1] * toEye.y + m[2] * toEye.z > 0 || n[0] * toEye.x + n[1] * toEye.y + n[2] * toEye.z > 0;
          fade[start + j] = near ? 1 : far;
        });
      }
    });
    restyleEdges();
  };
  // every render: the edges' far-side fade from this camera, and the grains' size on screen (as L3.5's)
  grainsUnlit.points.onBeforeRender = (renderer, _scene, camera) => {
    face(camera);
    shared.uPixelRatio.value = renderer.getPixelRatio();
    renderer.getSize(viewport);
    shared.uPxPerUnit.value = (camera.projectionMatrix.elements[5] ?? 1) * viewport.y * 0.5;
  };
  grainsLit.points.onBeforeRender = grainsUnlit.points.onBeforeRender;

  const paint = (frame: AssetState) => {
    legend.begin();
    const litIds: string[] = [];
    litList = [];
    tiles.forEach((t, i) => {
      const f = cartoucheFlags(t, frame, litDefault, clusterOf);
      flagsOf[i] = f;
      legend.note(t.id, legendLook(frame, cartoucheSubject(t.id)));
      if (f.lit) { litIds.push(t.id); litList.push(i); }
      state[i]!.set(+f.lit, +f.hover, +f.focus, +f.dim);
      placeProxy(i, f.lit);
    });
    proxy.instanceMatrix.needsUpdate = true;
    proxy.computeBoundingSphere();
    restyleEdges();
    restyle(edgesLit, restLit, pads, (f) => f.lit, false);
    proxy.userData.lit = litIds;
    legend.end();
  };

  // ---------- motion: the glint and the pulse ----------
  const along = new THREE.Vector3(), from = new THREE.Vector3(), x = new THREE.Vector3(), zz = new THREE.Vector3();
  const showGlint = (on: boolean) => { glint.core.visible = glint.halo.visible = on; };
  const placeGlint = (clock: number) => {
    if (!litList.length) { showGlint(false); return; }
    const slot = GLINT_PERIOD_S / litList.length;
    const t = ((clock % GLINT_PERIOD_S) + GLINT_PERIOD_S) % GLINT_PERIOD_S;
    const k = Math.min(litList.length - 1, Math.floor(t / slot));
    const i = litList[k]!;
    const u = (t - k * slot) / (slot * G.travel.value);
    const [a, b] = glintAt[i]!;
    const s0 = Math.min(1, u) * (1 - G.length.value);
    from.set(a[0] + (b[0] - a[0]) * s0, a[1] + (b[1] - a[1]) * s0, a[2] + (b[2] - a[2]) * s0);
    along.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).multiplyScalar(G.length.value);
    x.set(1, 0, 0);
    zz.set(0, 0, 1);
    glintPivot.matrix.makeBasis(x, along, zz).setPosition(from);
    glintPivot.matrixWorldNeedsUpdate = true;
    const on = u <= 1;
    showGlint(on);
    glint.setFade(on ? Math.sin(Math.PI * u) * (flagsOf[i]!.dim ? S.dim.value : 1) : 0);
  };

  let clock = 0, traceStart = 0, focused: number | null = null;
  let prev: unknown[] | null = null;

  group.userData.formOf = (id: string) => {
    const i = tiles.findIndex((t) => t.id === id);
    if (i < 0) return null;
    const f = flagsOf[i]!;
    return { ...(f.lit ? lit : unlit), lit: f.lit, hover: f.hover, focus: f.focus, dim: f.dim };
  };
  group.userData.probe = () => ({
    legend: legend.report(),
    crystal: { passes: 0, grains: grainCount, depthWrite: grainsLit.material.depthWrite, lit: litList.length, top: CRYSTAL_BASE + lit.h },
  });

  // ---------- the look report ----------
  const peaks = {
    litCrystalEdge: { role: 'edge, lit', colour: C.edge, emission: E.lit.emission.value, alpha: E.lit.alpha.value },
    unlitCrystalEdge: { role: 'edge, unlit', colour: C.edgeUnlit, emission: E.unlit.emission.value, alpha: E.unlit.alpha.value },
    hoveredCrystalEdge: { role: 'edge, lit and hovered', colour: C.edge, emission: E.lit.emission.value, alpha: Math.min(1, E.lit.alpha.value * S.hoverAlpha.value) },
    focusedMark: { role: 'edge, lit and focused', colour: C.edge, emission: E.lit.emission.value, alpha: Math.min(1, E.lit.alpha.value * S.focusAlpha.value) },
    dimmedCrystalEdge: { role: 'edge, lit and dimmed', colour: C.edge, emission: E.lit.emission.value, alpha: E.lit.alpha.value * S.dim.value },
  } satisfies Record<string, PeakSpec>;
  look.report.attach(group, (): LookAuthor => ({
    family: 'M04',
    theme: painted,
    colours: own.colours,
    peak: litList.length ? peaks.litCrystalEdge : peaks.unlitCrystalEdge,
    states: peaks,
    linePath: 'fat',
    facts: {
      passes: 0,
      grains: grainCount,
      hullPoints: MASTER_CRYSTAL_POINT_COUNT,
      shape: 'master',
      litHeight: lit.h, litWidth: lit.w, unlitHeight: unlit.h, unlitWidth: unlit.w,
      glintPeriodS: GLINT_PERIOD_S,
      focusTraceS: TRACE_S,
      dim: S.dim.value,
      anyLit: litList.length > 0,
      bloom: 'lit grains, lit edges and glint',
    },
  }));

  return {
    group,
    pick: [proxy],
    update(dt: number, frame: AssetState) {
      const keys = [frame.nodes, frame.hover, frame.focus, frame.isolate];
      if (!prev || keys.some((k, i) => k !== prev![i])) { prev = keys; paint(frame); }
      const f = frame.focus ? tiles.findIndex((t) => t.id === frame.focus) : -1;
      const focus = f >= 0 ? f : null;
      if (focus !== focused) { focused = focus; traceStart = clock; }
      if (frame.reduced) {
        showGlint(false);
        pulse.core.visible = pulse.halo.visible = false;
        return;
      }
      clock += dt;
      if (frame.tier === 'low') showGlint(false);
      else placeGlint(clock);
      const u = (clock - traceStart) / TRACE_S;
      const pulsing = focused !== null && u < 1;
      pulse.core.visible = pulse.halo.visible = pulsing;
      if (pulsing) {
        const ease = 1 - (1 - u) * (1 - u);
        pulseAt(focused!, PAD.inner.value + (U.to.value - PAD.inner.value) * ease);
        pulse.setFade((1 - u) * (flagsOf[focused!]!.dim ? S.dim.value : 1));
      }
    },
    setTheme,
    dispose() {
      group.clear();
      geometry.dispose();
      grainsLit.material.dispose();
      grainsUnlit.material.dispose();
      for (const l of [edgesLit, edgesUnlit, glint, pulse]) l.dispose();
      proxyGeometry.dispose();
      proxyMaterial.dispose();
      proxy.dispose();
    },
  };
};
