/**
 * HOLOGRAPHIC GALAXY PANEL MOCK-UP: a copy of src/assets/l4-cluster-cartouche/factory.ts in which the
 * crystal is a REZ asset, one symbol class with the L3.4 sphere and the L3.5 pyramids. Shape, sizes,
 * v7's unlit rest, the pad, the glint, the pulse, the pick target and every state are today's. What changes:
 *   - the obsidian glass passes are gone. The crystal is light grains on its fixed hull
 *     (src/crystal-grains.ts): facet grains brightest at grazing angles (Fresnel), an edge cohort
 *     crowding the real edges, faint interior grains, a seeded deep-to-bright hue ramp with a hot step
 *     where the light crowds, a shimmer per grain, a band of light travelling up, and a low cyan-magenta
 *     shift at the rim. They are additive with no depth write, and the lit crystal's are on the bloom layer;
 *   - the crystal draws no line. Its edges are the edge cohort's light: a dense, tight cohort on the real
 *     hull edges, beating on the shared pulse, fainter on the crystal's far side (edge.back), as the
 *     pyramids' edges are theirs. The glint is light running through that cohort up one edge;
 *   - the projector pads and the focus ring are light grains too, one floor object (`crystals:floor`): rings
 *     of grains on the floor, in the crystal's ramp, shimmering and beating on the shared pulse, the focus
 *     ring's brightest seeds stepping hot, each ring a derby volume rising off the floor. The asset draws no line at all;
 *   - under reduced motion, no shimmer, beat or band: the grains hold their mean (and, as today, no focus ring);
 *   - each crystal is an obsidian stone with the grains as its hologram (issue 01, the tier pyramids' design,
 *     src/obsidian-shell.ts): an opaque dark body (the hull's far faces, on the bloom layer too) hides what lies
 *     behind the crystal, its glow included, and its own grains glow inside; the near faces add their shine
 *     after the grains, less on a dimmed cluster. The hull is grown by the grains' largest jitter, so no grain
 *     falls behind the body. Inside the stone it is dark in either theme, so the crystal grains always paint
 *     as on the void; the floor grains, outside the stone, keep the scene theme.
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
 *   edges   (today's; replaced in this copy by the edge cohort, the pads by floor grains) the hull edges as vector lines (look.lines), one line object per colour group (D16):
 *           crystal.edge for the lit crystals' edges and their projector pads, crystal.edgeUnlitVivid
 *           for the unlit ones' (crystal.edgeUnlit before recolour 2). The lit object is on the bloom layer as a partial member: in the
 *           bloom source pass it draws its edges alone, not the pads (userData.bloomSource).
 *   glint   [designed: 35] one bright edge, travelling: each lit crystal in turn, every 9 s (here the edge cohort's light).
 *   pulse   [designed: 35] the focus sweep as one ring growing out of the focused crystal's pad over 0.9 s (here a ring of grains).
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
import type { LookAuthor, PeakSpec } from '../../look/report.ts';
import { MASTER_CRYSTAL_POINT_COUNT } from '../kit/crystal.ts';
import { CRYSTAL_BASE, crystalGeometry, crystalShape, crystalSize, glintEdge } from './crystal.ts';
import { cartoucheFlags, cartoucheSubject, type TileFlags } from './lit.ts';
import { crystalGrains, GRAIN, ringGrains } from '@holo/crystal-grains.ts';
import { PULSE } from '@holo/pulse.ts';
import { createShells, flatHull, grownHull, SHELL } from '@holo/obsidian-shell.ts';
import { sceneBlend } from '../../look/blend.ts';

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
  uniform float uBase, uHeight, uHoverFace, uFocusFace, uDim, uUnlitAlpha, uBack;
  // the glint, light running up one lit crystal's edge: the edge's ends, and (crystal, head, length, fade)
  uniform vec3 uGlintA, uGlintB;
  uniform vec4 uGlint;
  uniform vec2 uGlintLight;   // the edge cohort's lift at the glint, and its reach from the edge
  varying float vSeed, vAlpha, vHighlight, vGrazing, vGlint;
  void main() {
    vec4 s = uState[int(aIndex + 0.5)];
    // each cluster's grains are here at both sizes, and in both objects: draw only the size its state asks for, in its own object
    if (abs(aLit - s.x) > 0.5 || abs(aLit - uWhich) > 0.5) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 0.0; return; }
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vSeed = aSeed;
    vHighlight = 0.0;
    vGrazing = 0.0;
    vGlint = 0.0;
    if (aKind < ${GRAIN.inner}.0) {
      vec3 n = normalize(normalMatrix * aNormal);
      float grazing = 1.0 - abs(dot(n, normalize(-mv.xyz)));
      vGrazing = grazing * grazing;
      float plane = 0.84 + 0.16 * dot(n, normalize(vec3(-0.8, 0.3, 0.5)));
      vHighlight = aEdge;
      vAlpha = (uAlphaFace + uFresnel * vGrazing + uEdge * aEdge) * plane * (aNormal.y < 0.0 ? uLower : 1.0);
      // the edges are the edge cohort's crowded light, no line: on the shared pulse (mean 0) they beat,
      // and the cohort on the crystal's far side is fainter, so the cage stays crisp
      vAlpha *= 1.0 + uPulse * uBeat * aEdge;
      if (aKind > ${GRAIN.facet}.5) {
        vAlpha *= mix(uBack, 1.0, smoothstep(-0.2, 0.1, dot(n, normalize(-mv.xyz))));
        // the glint: the edge cohort lights up where the light runs along its edge
        if (uGlint.w > 0.0 && abs(aIndex - uGlint.x) < 0.5) {
          vec3 ab = uGlintB - uGlintA;
          float t = dot(position - uGlintA, ab) / dot(ab, ab);
          float near = 1.0 - smoothstep(0.5 * uGlintLight.y, uGlintLight.y, length(position - uGlintA - ab * clamp(t, 0.0, 1.0)));
          float run = smoothstep(uGlint.y - 0.04, uGlint.y, t) * (1.0 - smoothstep(uGlint.y + uGlint.z, uGlint.y + uGlint.z + 0.04, t));
          vGlint = near * run * uGlint.w;
          vHighlight = max(vHighlight, vGlint);
          vAlpha *= 1.0 + uGlintLight.x * vGlint;
        }
      }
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
  varying float vSeed, vAlpha, vHighlight, vGrazing, vGlint;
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
    // the glint's grains run toward the hot colour, keeping their hue
    colour = mix(colour, uHot, 0.5 * vGlint);
    gl_FragColor = vec4(colour * uEmission * mix(0.75, 1.0, vSeed), vAlpha * soft);
    #include <colorspace_fragment>
  }
`;

// The floor: the projector pads (rings 0 and 1, at their crystal) and the focus ring (ring 2, a unit ring
// placed and scaled by uFocusRing), all grains, in the crystal's ramp.
const floorVertexShader = /* glsl */ `
  attribute float aScale, aSeed, aIndex, aRing;
  uniform vec4 uState[CRYSTALS];
  uniform float uTime, uMotion, uBeat, uShimmer, uRate, uPulse, uY;
  uniform float uSize, uPxPerUnit, uPixelRatio, uMinPx, uMaxPx;
  uniform vec3 uRingAlpha;   // the inner pad ring, the outer, the focus ring
  uniform vec3 uPadGain;     // hover, focus, dim
  uniform vec4 uFocusRing;   // x, z, radius, fade (0: not drawn)
  varying float vSeed, vAlpha, vHot;
  void main() {
    vec3 p = position;
    vHot = 0.0;
    if (aRing > 1.5) {
      if (uFocusRing.w <= 0.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 0.0; return; }
      p = vec3(uFocusRing.x + position.x * uFocusRing.z, uY + position.y * uFocusRing.z, uFocusRing.y + position.z * uFocusRing.z);
      vAlpha = uRingAlpha.z * uFocusRing.w;
      vHot = 1.0;
    } else {
      vec4 s = uState[int(aIndex + 0.5)];
      // a lit crystal's pad only, brighter under a hover or focus, dimmed by a focus elsewhere
      if (s.x < 0.5) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 0.0; return; }
      vAlpha = min(1.0, (aRing < 0.5 ? uRingAlpha.x : uRingAlpha.y) * max(mix(1.0, uPadGain.x, s.y), mix(1.0, uPadGain.y, s.z))) * mix(1.0, uPadGain.z, s.w);
      vAlpha *= 1.0 + uPulse * uBeat;
    }
    vSeed = aSeed;
    vAlpha *= 1.0 + uShimmer * sin(uTime * uRate + aSeed * 6.2831853) * uMotion;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    float px = uSize * aScale * uPxPerUnit / max(-mv.z, 1e-3);
    gl_PointSize = clamp(px, uMinPx, uMaxPx) * uPixelRatio;
    gl_Position = projectionMatrix * mv;
  }
`;

const floorFragmentShader = /* glsl */ `
  uniform vec3 uDeep, uBright, uHot;
  uniform float uHotThreshold, uEmission;
  varying float vSeed, vAlpha, vHot;
  void main() {
    float d = length(gl_PointCoord - vec2(0.5));
    if (d > 0.5) discard;
    float soft = exp(-d * d * 10.0);
    vec3 colour = mix(uDeep, uBright, smoothstep(0.35, 0.95, vSeed));
    // the focus ring's brightest seeds step hot
    if (vHot > 0.5 && vSeed > uHotThreshold) colour = mix(colour, uHot, 0.6);
    gl_FragColor = vec4(colour * uEmission * mix(0.75, 1.0, vSeed), vAlpha * soft);
    #include <colorspace_fragment>
  }
`;

type P3 = [number, number, number];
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
      const g = crystalGrains(`${t.id}:${on ? 'lit' : 'unlit'}`, hull, crystalShape(t.id, on), countsFor(on), Gr.jitter.value * (on ? lit : unlit).w, Gr.jitterEdge.value * (on ? lit : unlit).w);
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
    uUnlitAlpha: { value: Gr.unlit.alpha.value }, uBack: { value: P.edge.back.value },
    uGlintA: { value: new THREE.Vector3() }, uGlintB: { value: new THREE.Vector3() }, uGlint: { value: new THREE.Vector4() },
    // the glint's reach: 3σ of the edge cohort's spread, the cohort and nothing else
    uGlintLight: { value: new THREE.Vector2(Gr.glint.gain.value, 3 * Gr.jitterEdge.value * lit.w) },
    uChroma: { value: Gr.chroma.value }, uChromaCyan: { value: new THREE.Color() }, uChromaMagenta: { value: new THREE.Color() },
    uHot: { value: new THREE.Color() },
  };
  const grainObject = (on: boolean) => {
    const material = new THREE.ShaderMaterial({
      name: on ? 'crystals:grains' : 'crystals:grains-unlit',
      uniforms: {
        ...shared, uWhich: { value: on ? 1 : 0 },
        uDeep: { value: new THREE.Color() }, uBright: { value: new THREE.Color() },
        // the unlit crystal takes no hot step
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

  // ---------- the obsidian: a body and a shine per crystal, at the size it shows ----------
  // A facet or edge grain stands off the hull by a clamped ±2.5σ draw of its jitter (crystal-grains.ts);
  // the hull grows by the larger of the two, and a tenth more, so no grain falls behind the body.
  const shells = createShells(look.layers);
  const stoneFor = (on: boolean) => {
    const reach = 2.5 * Math.max(Gr.jitter.value, Gr.jitterEdge.value) * (on ? lit : unlit).w * 1.1;
    const hull = crystalGeometry('obsidian', on);
    const grown = grownHull(hull, reach);
    hull.dispose();
    const flat = flatHull(grown);
    grown.dispose();
    return shells.instanced(flat, Math.max(1, n), P.renderOrder.front.value + 1);
  };
  const stoneLit = stoneFor(true), stoneUnlit = stoneFor(false);
  const stones = [stoneLit.body, stoneLit.shine, stoneUnlit.body, stoneUnlit.shine];
  for (const mesh of stones) mesh.count = n;
  const hidden = new THREE.Matrix4().makeScale(0, 0, 0);
  const at = new THREE.Matrix4(), gain = new THREE.Color();
  const placeStone = (i: number, on: boolean, dim: boolean) => {
    const t = tiles[i]!;
    at.makeTranslation(t.world[0], CRYSTAL_BASE, t.world[2]);
    for (const [stone, shows] of [[stoneLit, on], [stoneUnlit, !on]] as const) {
      stone.body.setMatrixAt(i, shows ? at : hidden);
      stone.shine.setMatrixAt(i, shows ? at : hidden);
      stone.shine.setColorAt(i, gain.setScalar(SHELL.crystalShine * (dim ? P.states.dim.value : 1)));
    }
  };
  const stonesChanged = () => {
    for (const mesh of stones) mesh.instanceMatrix.needsUpdate = true;
    for (const stone of [stoneLit, stoneUnlit]) if (stone.shine.instanceColor) stone.shine.instanceColor.needsUpdate = true;
  };
  tiles.forEach((_, i) => placeStone(i, false, false));
  stonesChanged();

  // ---------- the floor: the projector pads and the focus ring, light grains (no line) ----------
  const PAD = P.pad, G = P.glint, U = P.pulse, F = Gr.floor;
  const glintAt: [P3, P3][] = [];
  tiles.forEach((t) => {
    const [a, b] = glintEdge(crystalShape(t.id, true).edges);
    glintAt.push([add(a, t.world[0], CRYSTAL_BASE, t.world[2]), add(b, t.world[0], CRYSTAL_BASE, t.world[2])]);
  });
  const floorParts: THREE.BufferGeometry[] = [];
  const ringGeometry = (g: ReturnType<typeof ringGrains>, index: number, ring: number) => {
    const count = g.seed.length, geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(g.positions, 3));
    geo.setAttribute('aScale', new THREE.BufferAttribute(g.scale, 1));
    geo.setAttribute('aSeed', new THREE.BufferAttribute(g.seed, 1));
    geo.setAttribute('aIndex', new THREE.Float32BufferAttribute(new Float32Array(count).fill(index), 1));
    geo.setAttribute('aRing', new THREE.Float32BufferAttribute(new Float32Array(count).fill(ring), 1));
    return geo;
  };
  // each ring a derby volume: spread across it and up off the floor (crystal-grains.ts derby)
  const volume = { across: F.volume.across.value, up: F.volume.up.value };
  tiles.forEach((t, i) => {
    ([[PAD.inner.value, F.count.inner.value], [PAD.outer.value, F.count.outer.value]] as const).forEach(([radius, count], ring) => {
      floorParts.push(ringGeometry(ringGrains(`${t.id}:pad${ring}`, radius, count, F.jitter.value, volume), i, ring).translate(t.world[0], PAD.y.value, t.world[2]));
    });
  });
  // the focus ring: a unit ring, its jitter and volume the pads' at the outer pad's radius (they grow with it)
  floorParts.push(ringGeometry(ringGrains('focus-ring', 1, F.count.focus.value, F.jitter.value / PAD.outer.value,
    { across: volume.across / PAD.outer.value, up: volume.up / PAD.outer.value }), 0, 2));
  const floorGeometry = mergeGeometries(floorParts);
  floorParts.forEach((g) => g.dispose());
  const floorMaterial = new THREE.ShaderMaterial({
    name: 'crystals:floor',
    uniforms: {
      uState: shared.uState, uTime: PULSE.uTime, uMotion: PULSE.uMotion, uBeat: PULSE.uBeat,
      uShimmer: { value: F.shimmer.value }, uRate: { value: Gr.face.rate.value }, uPulse: { value: F.pulse.value }, uY: { value: PAD.y.value },
      uSize: shared.uSize, uPxPerUnit: shared.uPxPerUnit, uPixelRatio: shared.uPixelRatio, uMinPx: shared.uMinPx, uMaxPx: shared.uMaxPx,
      uRingAlpha: { value: new THREE.Vector3(PAD.innerAlpha.value, PAD.outerAlpha.value, U.alpha.value) },
      uPadGain: { value: new THREE.Vector3(P.states.hoverAlpha.value, P.states.focusAlpha.value, P.states.dim.value) },
      uFocusRing: { value: new THREE.Vector4() },
      uDeep: { value: new THREE.Color() }, uBright: { value: new THREE.Color() }, uHot: { value: new THREE.Color() },
      uHotThreshold: { value: F.hotThreshold.value }, uEmission: { value: F.emission.value * (props.faceEmission ?? 1) },
    },
    defines: { CRYSTALS: String(Math.max(1, n)) },
    vertexShader: floorVertexShader, fragmentShader: floorFragmentShader,
    transparent: true, depthTest: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
  });
  const floor = new THREE.Points(floorGeometry, floorMaterial);
  floor.name = 'crystals:floor';
  floor.frustumCulled = false;
  floor.renderOrder = P.renderOrder.front.value;
  floor.userData.kit = 'particles';
  floor.layers.set(look.layers.base);
  const focusRing = floorMaterial.uniforms.uFocusRing!.value as THREE.Vector4;
  const ringAt = (i: number, r: number, fade: number) => { const t = tiles[i]; if (t) focusRing.set(t.world[0], t.world[2], r, fade); };
  const hideRing = () => { focusRing.w = 0; };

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
  group.add(grainsUnlit.points, grainsLit.points, floor, proxy, ...stones);

  // ---------- theme: the scene is painted in the scene theme whatever the page's (D6) ----------
  let painted: Theme = look.sceneTheme;
  const C = own.colours;
  const setTheme = (_theme: Theme) => {
    const theme = look.sceneTheme;
    painted = theme;
    // L9.7: additive on the void, multiply on paper, each at its paper density. Inside the obsidian it is
    // dark in either theme, so the crystal grains paint as on the void; the floor grains follow the scene.
    sceneBlend(grainsLit.material, 'dark', Gr.light.lit.value);
    sceneBlend(grainsUnlit.material, 'dark', Gr.light.unlit.value);
    sceneBlend(floorMaterial, theme, Gr.light.floor.value);
    const inside = (key: string) => look.colour('dark', key);
    const colour = (key: string) => look.colour(theme, key);
    grainsLit.material.uniforms.uDeep!.value.copy(inside(C.grainDeep));
    grainsLit.material.uniforms.uBright!.value.copy(inside(C.grainBright));
    grainsUnlit.material.uniforms.uDeep!.value.copy(inside(C.grainDeepUnlit));
    grainsUnlit.material.uniforms.uBright!.value.copy(inside(C.grainBrightUnlit));
    shared.uHot.value.copy(inside(C.grainHot));
    shared.uChromaCyan.value.copy(inside(C.chromaCyan));
    shared.uChromaMagenta.value.copy(inside(C.chromaMagenta));
    floorMaterial.uniforms.uDeep!.value.copy(colour(C.grainDeep));
    floorMaterial.uniforms.uBright!.value.copy(colour(C.edge));
    floorMaterial.uniforms.uHot!.value.copy(colour(C.grainHot));
  };
  setTheme(props.theme);

  // ---------- states ----------
  const litDefault = new Set(props.lit ?? []);
  const clusterOf = props.clusterOf ?? {};
  const flagsOf: TileFlags[] = tiles.map(() => ({ lit: false, hover: false, focus: false, dim: false }));
  const legend = legendRecorder();
  let litList: number[] = [];
  const S = P.states;

  // every render: the grains' size on screen (as L3.5's)
  grainsUnlit.points.onBeforeRender = (renderer, _scene, camera) => {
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
      placeStone(i, f.lit, f.dim);
    });
    proxy.instanceMatrix.needsUpdate = true;
    stonesChanged();
    proxy.computeBoundingSphere();
    proxy.userData.lit = litIds;
    legend.end();
  };

  // ---------- motion: the glint and the focus ring ----------
  const showGlint = (on: boolean) => { if (!on) shared.uGlint.value.w = 0; };
  const placeGlint = (clock: number) => {
    if (!litList.length) { showGlint(false); return; }
    const slot = GLINT_PERIOD_S / litList.length;
    const t = ((clock % GLINT_PERIOD_S) + GLINT_PERIOD_S) % GLINT_PERIOD_S;
    const k = Math.min(litList.length - 1, Math.floor(t / slot));
    const i = litList[k]!;
    const u = (t - k * slot) / (slot * G.travel.value);
    if (u > 1) { showGlint(false); return; }
    const [a, b] = glintAt[i]!;
    shared.uGlintA.value.set(a[0], a[1], a[2]);
    shared.uGlintB.value.set(b[0], b[1], b[2]);
    shared.uGlint.value.set(i, u * (1 - G.length.value), G.length.value, Math.sin(Math.PI * u) * (flagsOf[i]!.dim ? S.dim.value : 1));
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
  // the edges' peaks are the edge cohort's: a grain on a real edge, facing the camera, at rest
  const edgeAlpha = Gr.face.alpha.value + Gr.face.edge.value;
  const litGrain = { colour: C.grainBright, emission: Gr.face.emission.value };
  const peaks = {
    litCrystalEdge: { role: 'edge grain, lit', ...litGrain, alpha: Math.min(1, edgeAlpha) },
    unlitCrystalEdge: { role: 'edge grain, unlit', colour: C.grainBrightUnlit, emission: Gr.unlit.emission.value, alpha: Math.min(1, edgeAlpha * Gr.unlit.alpha.value) },
    hoveredCrystalEdge: { role: 'edge grain, lit and hovered', ...litGrain, alpha: Math.min(1, edgeAlpha * S.hoverFace.value) },
    focusedMark: { role: 'edge grain, lit and focused', ...litGrain, alpha: Math.min(1, edgeAlpha * S.focusFace.value) },
    dimmedCrystalEdge: { role: 'edge grain, lit and dimmed', ...litGrain, alpha: Math.min(1, edgeAlpha) * S.dim.value },
  } satisfies Record<string, PeakSpec>;
  look.report.attach(group, (): LookAuthor => ({
    family: 'M04',
    theme: painted,
    colours: own.colours,
    peak: litList.length ? peaks.litCrystalEdge : peaks.unlitCrystalEdge,
    states: peaks,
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
      bloom: 'lit grains (their edge cohort and glint among them); never the floor grains',
      floorGrains: floorGeometry.getAttribute('position')?.count ?? 0,
      obsidian: 'body: the grown hull\'s far faces, opaque, on the bloom layer as an occluder; shine: its near faces, after the grains',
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
        hideRing();
        return;
      }
      clock += dt;
      if (frame.tier === 'low') showGlint(false);
      else placeGlint(clock);
      const u = (clock - traceStart) / TRACE_S;
      const pulsing = focused !== null && u < 1;
      if (pulsing) {
        const ease = 1 - (1 - u) * (1 - u);
        ringAt(focused!, PAD.inner.value + (U.to.value - PAD.inner.value) * ease, (1 - u) * (flagsOf[focused!]!.dim ? S.dim.value : 1));
      } else hideRing();
    },
    setTheme,
    dispose() {
      group.clear();
      geometry.dispose();
      grainsLit.material.dispose();
      grainsUnlit.material.dispose();
      floorGeometry.dispose();
      floorMaterial.dispose();
      proxyGeometry.dispose();
      proxyMaterial.dispose();
      proxy.dispose();
      for (const mesh of stones) mesh.dispose();
      shells.dispose();
    },
  };
};
