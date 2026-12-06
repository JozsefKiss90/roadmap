/**
 * L4.1 cluster-cartouche v3 (the cyberspace redesign, spec D7; owner decision O1, taken provisionally
 * as the spec recommends): one cut gem per cluster at the rim, evenly spaced inside its tier wedge
 * (clusterCartouches), its culet on y = 0 at the cartouche's centre. v1 drew a flat stone tile with
 * a neon outline; v2 (the owner, ticket 19) an opaque cut gem; v3 keeps v2's cut, size and place
 * and draws it as holographic obsidian (material family M04).
 *
 * Each gem (gem.ts) is an oval cut: table, crown, girdle and pavilion, 6·8 + 1 flat facets, scaled to
 * its slot with the long axis along the arc. It is dark glass with volume, drawn in TWO passes of
 * the same instanced geometry (spec D1's first exception):
 *
 *   back    the far facets, seen through the stone (BackSide, no depth write, the gem's render
 *           order): the dark, hue-tinted interior, its facet edges at a share of the front's, and a
 *           lit gem's heart of fire. Marked userData.pass = 'back'. Not a pick target, never on the
 *           bloom layer. It shares the front mesh's geometry object, instance matrices and
 *           per-instance attributes, and its uniforms.
 *   front   the near facets (FrontSide, depth write, render order + 1): translucent glass whose
 *           colour runs from the interior, face-on, to the gem's tint at the rim (Fresnel), and a
 *           fine line of light in the gem's own hue on every facet edge, at a constant width on
 *           screen (look.glsl.facetEdge, from the barycentric attribute).
 *
 * A lit cluster (one implemented tool) is a rose gem with bright edges and an inner fire; an unlit
 * one near-black garnet glass with dull edges. No colour of the gem is white: edges are
 * gemEdgeTrue / gemEdgeTrueUnlit, every glint is gemFire, and the specular is capped.
 *
 * Bloom: the front mesh is on the bloom layer as a PARTIAL member (userData.bloomSource): into the
 * bloom source it draws the facet edges of lit gems alone; faces and unlit gems draw black there.
 * A hovered or focused edge feeds it at most states.bloomMost times the rest edge, so a hot gem
 * keeps its facets and its outline under the bloom.
 *
 * On a small gem (the rest camera) the inner crown and pavilion edges are thinned to a share of
 * their line, the outline (the girdle) and the table kept whole, so the faces show between them;
 * on a gem only a few dozen framebuffer px across they fade out, so no sub-pixel line breaks into
 * specks. A hovered or focused small gem widens its line only a little. The narrow girdle band
 * draws its own halves of its two long edges at a share, so the girdle is not twice as heavy.
 *
 * The inner fire is v2's at the glint's share (D7.3); the heart seen through the table is that
 * fire's peak times `heart` on the back pass, held on screen to no more than the front's fire.
 *
 * States (unchanged, on both passes): hover brightens the gem and widens its edge lines; focus
 * brightens it further and sweeps a band of light across it (over TRACE_S seconds, instant under
 * reduced motion); a focus elsewhere dims it, after the channel cap, so it shows 0.3 of its colour
 * on screen. A slow sparkle runs over a lit gem's facets (off under reduced motion and on the low
 * tier, which also drops the fill light).
 *
 * Every number is in src/look/assets/l4-cluster-cartouche.ts. Pick target: the front InstancedMesh,
 * `userData.ids[instanceId]` names the cluster; `userData.lit` lists the clusters drawn lit. Colours
 * come only from the shared look.
 */
import * as THREE from 'three';
import type { AssetFactory, AssetProps, AssetState, Theme } from '../../contract.ts';
import type { Cartouche } from '../../layout/index.ts';
import { legendLook, legendRecorder } from '../../legend-match.ts';
import own from '../../look/assets/l4-cluster-cartouche.ts';
import { facetEdgeGlsl, fresnelGlsl } from '../../look/glsl.ts';
import { emissionOf } from '../../look/param.ts';
import type { LookAuthor, PeakSpec } from '../../look/report.ts';
import { GEM, gemGeometry, gemScale } from './gem.ts';
import { cartoucheFlags, cartoucheSubject } from './lit.ts';

export interface ClusterCartoucheProps extends AssetProps {
  /** The tiles, from clusterCartouches(data, layout). */
  cartouches: readonly Cartouche[];
  /** Clusters lit when the frame carries no scene nodes (litClusters on the data). */
  lit?: readonly string[];
  /** Star or need id → its cluster, so a focused star keeps its own cluster's tile undimmed. */
  clusterOf?: Readonly<Record<string, string>>;
  /**
   * Framebuffer pixels per CSS pixel, where the renderer's own pixel ratio does not say it (the
   * legend's icon cell, drawn larger than it is shown). Not given: the renderer's pixel ratio.
   */
  pixelScale?: number;
  /**
   * The light a lit face gives off (an intensity), where the gem is drawn without the composer and
   * small (the legend's icon cell): not given, the look file's emission.faceLit.
   */
  faceEmission?: number;
}

const P = own.params;
/** Seconds the focus sweep takes to cross the gem. */
export const TRACE_S = P.focusTrace.value;
/** Seconds for the sparkle to run once over a lit gem's facets. */
const GLINT_PERIOD_S = P.glintPeriod.value;
/** The key and fill lights the facets mirror (world directions, toward the light). */
const KEY = new THREE.Vector3(-0.35, 0.85, 0.4).normalize();
const FILL = new THREE.Vector3(0.45, 0.8, -0.4).normalize();

/** A number as a GLSL float literal. */
const f = (value: number): string => (Number.isInteger(value) ? `${value}.0` : `${value}`);
/** The look file's numbers, as the shader's constants. */
const DEFINES: Readonly<Record<string, string>> = {
  FRONT_ALPHA: f(P.alpha.front.value), BACK_ALPHA: f(P.alpha.back.value), EDGE_ALPHA: f(P.alpha.edge.value),
  FACE_EMIT_UNLIT: f(emissionOf(P.emission.faceUnlit)),
  EDGE_EMIT_LIT: f(emissionOf(P.emission.edgeLit)), EDGE_EMIT_UNLIT: f(emissionOf(P.emission.edgeUnlit)),
  FRESNEL: f(P.fresnel.strength.value), FRESNEL_POWER: f(P.fresnel.power.value),
  BACK_EDGE: f(P.backEdge.value), FACE_MIX: f(P.faceMix.value), FACE_MIX_FRESNEL: f(P.faceMixFresnel.value),
  EDGE_PX: f(P.edgeWidthPx.value), EDGE_HOT_PX: f(P.edgeWidthHotPx.value), EDGE_HOT_SMALL_PX: f(P.edgeWidthHotSmallPx.value), EDGE_FEATHER_PX: f(P.edgeFeatherPx.value),
  EDGE_THIN_AT_PX: f(P.edgeThinAtPx.value), EDGE_FULL_AT_PX: f(P.edgeFullAtPx.value),
  GLINT: f(P.glint.value), HEART: f(P.heart.value), HEART_POWER: f(P.heartPower.value), FIRE_PEAK: f(P.fire.base.value + P.fire.rim.value),
  BODY: f(P.body.front.value), BODY_BACK: f(P.body.back.value),
  FIRE_BASE: f(P.fire.base.value), FIRE_RIM: f(P.fire.rim.value), FIRE_RIM_POWER: f(P.fire.rimPower.value),
  SPARKLE: f(P.fire.sparkle.value), SPARKLE_POWER: f(P.fire.sparklePower.value),
  SPEC_KEY: f(P.specular.key.value), SPEC_KEY_POWER: f(P.specular.keyPower.value), SPEC_FILL: f(P.specular.fill.value),
  SPEC_FILL_POWER: f(P.specular.fillPower.value), SPEC_CAP: f(P.specular.cap.value), SPEC_UNLIT: f(P.specular.unlit.value),
  FACET_SHADE: f(P.facet.shade.value), FACET_KEY: f(P.facet.key.value), FACET_SKY: f(P.facet.sky.value),
  DIM: f(P.dim.value), CHANNEL_CAP: f(P.channelCap.value),
  HOVER_EDGE: f(P.states.hoverEdge.value), FOCUS_EDGE: f(P.states.focusEdge.value), HOVER_ALL: f(P.states.hoverAll.value), FOCUS_ALL: f(P.states.focusAll.value),
  SWEEP: f(P.states.sweep.value), SWEEP_WIDTH: f(P.states.sweepWidth.value), BLOOM_MOST: f(P.states.bloomMost.value),
  INNER_EDGE_SMALL: f(P.innerEdgeSmall.value), OUTLINE_BAND: f(P.outlineBand.value),
  GIRDLE_EDGE: f(P.girdleEdge.value), INNER_GONE_PX: f(P.innerEdgeFade.gonePx.value), INNER_WHOLE_PX: f(P.innerEdgeFade.wholePx.value),
  // the unit cut's outline (gem.ts): the girdle's octagon, its corners on radius 0.5, and the table's plane
  GIRDLE_R: f(0.5), EIGHTH: f(Math.PI / GEM.sides), TABLE_Y: f(GEM.table.y),
};

const vertexShader = /* glsl */ `
  attribute vec3 bary;
  attribute float aPart;
  attribute float aShade;
  attribute vec3 aScale;
  attribute vec4 aFlags;
  attribute float aSeed;
  varying vec3 vBary;
  varying vec3 vNormal;
  varying vec3 vWorld;
  varying vec3 vLocal;
  varying vec4 vFlags;
  varying float vSeed;
  varying float vPart;
  varying float vShade;
  void main() {
    vBary = bary;
    vShade = aShade;
    vFlags = aFlags;
    vSeed = aSeed;
    vPart = aPart;
    vLocal = position;
    vec4 local = vec4(position, 1.0);
    vec3 n = normal;
    #ifdef USE_INSTANCING
      local = instanceMatrix * local;
      // the instance is a turn times a scale: its normal matrix is the turn over the scale
      n = mat3(instanceMatrix) * (normal / (aScale * aScale));
    #endif
    vec4 world = modelMatrix * local;
    vWorld = world.xyz;
    vNormal = normalize(mat3(modelMatrix) * n);
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

const fragmentShader = /* glsl */ `
  uniform vec3 uFace;
  uniform vec3 uFaceUnlit;
  uniform vec3 uDeep;
  uniform vec3 uDeepUnlit;
  uniform vec3 uEdge;
  uniform vec3 uEdgeUnlit;
  uniform vec3 uFire;
  uniform vec3 uKey;
  uniform vec3 uFill;
  uniform float uTrace;
  uniform float uTime;
  uniform float uGlint;
  uniform float uDetail;
  uniform float uBloomOnly;
  uniform float uPixelRatio;
  uniform float uFaceEmitLit;
  varying vec3 vBary;
  varying vec3 vNormal;
  varying vec3 vWorld;
  varying vec3 vLocal;
  varying vec4 vFlags;
  varying float vSeed;
  varying float vPart;
  varying float vShade;
  ${facetEdgeGlsl}
  ${fresnelGlsl}

  void main() {
    float lit = vFlags.x, hover = vFlags.y, focus = vFlags.z, dim = vFlags.w;
    float hot = max(hover, focus);
    vec3 V = normalize(cameraPosition - vWorld);
    vec3 N = normalize(vNormal);
    #ifdef BACK_PASS
      N = -N; // a far facet, seen from inside the stone
    #endif
    float h = vShade;
    float facing = clamp(dot(N, V), 0.0, 1.0);
    float fres = lookFresnel(N, V, FRESNEL_POWER);

    vec3 interior = mix(uDeepUnlit, uDeep, lit);
    vec3 tint = mix(uFaceUnlit, uFace, lit);
    float faceEmit = mix(FACE_EMIT_UNLIT, uFaceEmitLit, lit);
    float edgeEmit = mix(EDGE_EMIT_UNLIT, EDGE_EMIT_LIT, lit);

    // each facet a flat mirror: its own share of the stone's light, of the key light and of the sky
    vec3 R = reflect(-V, N);
    float level = (1.0 + FACET_SHADE * (2.0 * h - 1.0)) * (1.0 + FACET_KEY * (2.0 * max(dot(N, uKey), 0.0) - 1.0));
    level = max(level + FACET_SKY * (smoothstep(-0.1, 0.8, R.y) - 0.5), 0.0);

    #ifdef BACK_PASS
      // the interior: dark and tinted
      float alpha = BACK_ALPHA;
      vec3 col = mix(interior, tint, FACE_MIX) * (BODY_BACK * level) + tint * faceEmit * level;
      // and in a lit gem a heart of fire on the far facets that face the eye, seen through the table:
      // v2's inner fire at the glint's share, times HEART. It is light the stone gives off, not a
      // colour its glass filters, so it is not thinned by the back pass's own alpha (premultiplied:
      // divided by it here, multiplied back below). Its peak on screen, behind the front facet's
      // glass, is GLINT · FIRE_PEAK · HEART · (1 - FRONT_ALPHA): the report gives it.
      col += lit * uFire * (GLINT * FIRE_PEAK * HEART / BACK_ALPHA) * pow(facing, HEART_POWER) * (0.5 + 0.5 * h);
    #else
      // dark glass: the interior face-on, the gem's tint toward the rim, which also catches the light
      float alpha = FRONT_ALPHA;
      // the glass's own colour, shaded facet by facet, and the little light the stone gives off
      vec3 col = mix(interior, tint, FACE_MIX + FACE_MIX_FRESNEL * fres) * (BODY * level);
      col += tint * faceEmit * (level + FRESNEL * fres);
      // a lit gem's inner fire, strongest at the facets turned away from the eye
      col += lit * uFire * GLINT * (FIRE_BASE + FIRE_RIM * pow(1.0 - facing, FIRE_RIM_POWER)) * h;
      // hard glints from the key and, on the high tier, the fill: capped, and in the fire's colour
      float spec = pow(max(dot(R, uKey), 0.0), SPEC_KEY_POWER) * SPEC_KEY;
      spec += uDetail * pow(max(dot(R, uFill), 0.0), SPEC_FILL_POWER) * SPEC_FILL;
      // the slow sparkle over a lit gem's facets
      float spark = uGlint * lit * pow(abs(fract(h + vSeed - uTime) - 0.5) * 2.0, SPARKLE_POWER) * SPARKLE;
      col += uFire * GLINT * (min(spec, SPEC_CAP) * mix(SPEC_UNLIT, 1.0, lit) + spark);
    #endif

    float gain = 1.0 + HOVER_ALL * hover + FOCUS_ALL * focus;
    col *= gain;
    // focus: a band of light sweeps across the gem along its long axis, once
    if (focus > 0.5 && uTrace < 1.0) {
      float band = 1.0 - smoothstep(0.0, SWEEP_WIDTH, abs(vLocal.x - (uTrace * 1.4 - 0.7)));
      col += uFire * band * SWEEP;
    }
    // on screen a colour keeps its hue at its peak: its channels are held to the cap together, never
    // clipped one by one by the display (which would turn a rose glint magenta, then white)
    #ifdef BACK_PASS
      // the back pass is held to the cap as it reaches the screen (premultiplied by its alpha)
      col /= max(1.0, max(col.r, max(col.g, col.b)) * alpha / CHANNEL_CAP);
    #else
      col /= max(1.0, max(col.r, max(col.g, col.b)) / CHANNEL_CAP);
    #endif
    // a focus elsewhere dims the gem, after the cap, so it really shows that share of its colour (D7.6)
    float dimmed = mix(1.0, DIM, dim);
    col *= dimmed;

    // how large the gem is on screen, measured on this facet, in framebuffer px across the unit cut,
    // and in CSS px: 0 where its facets are a few pixels, 1 where they have room
    float acrossFb = inversesqrt(max(length(cross(dFdx(vLocal), dFdy(vLocal))), 1e-12));
    float across = acrossFb / uPixelRatio;
    float roomy = smoothstep(EDGE_THIN_AT_PX, EDGE_FULL_AT_PX, across);
    // facet edges: a line of constant width on screen; hovered or focused, wider, as far as the gem
    // has room for it (a small hot gem widens to EDGE_HOT_SMALL_PX, and its inner edges stay thinned,
    // so its faces stay dark between its lines)
    float e = lookFacetEdge(vBary, mix(EDGE_PX, mix(EDGE_HOT_SMALL_PX, EDGE_HOT_PX, roomy), hot) * uPixelRatio, EDGE_FEATHER_PX);
    // the outline (the girdle band, and every edge on the girdle's octagon) and the table keep their
    // full line; the inner crown and pavilion edges thin out on a small gem, so its faces show, and
    // on a gem a few dozen framebuffer px across they fade out altogether: a sub-pixel inner line
    // there breaks into specks, and the outline and the table carry the shape
    float ring = GIRDLE_R * cos(EIGHTH) / cos(mod(atan(vLocal.z, vLocal.x), 2.0 * EIGHTH) - EIGHTH);
    float girdle = step(abs(vPart - 2.0), 0.5);
    float outline = max(girdle, max(step(ring - OUTLINE_BAND, length(vLocal.xz)), step(TABLE_Y - OUTLINE_BAND, vLocal.y)));
    float inner = mix(INNER_EDGE_SMALL, 1.0, roomy) * smoothstep(INNER_GONE_PX, INNER_WHOLE_PX, acrossFb);
    // the girdle band is a narrow strip whose two long edges both are lines: seen from the side they
    // merge into one line twice as heavy as the others, so the band draws its own halves of them at
    // a share (the crown's and the pavilion's halves stay whole)
    float share = mix(mix(inner, 1.0, outline), GIRDLE_EDGE, girdle);
    // the edge's light at rest: the gem's own edge colour at its emission
    vec3 rest = mix(uEdgeUnlit, uEdge, lit) * edgeEmit;
    #ifdef BACK_PASS
      // the far facets' edges, at a share of the front's; none on the outline, which the front pass
      // already draws there (two lines on one would draw it twice as heavy as the inner edges)
      rest *= BACK_EDGE;
    #endif
    // and with the state's gains
    float stateGain = (1.0 + HOVER_EDGE * hover + FOCUS_EDGE * focus) * gain;
    vec3 edge = rest * stateGain;
    // on screen the edge is that colour held to the cap, so it keeps its hue, then dimmed. What the
    // REST emission has above the cap goes into the line's weight (its antialiased flanks fill up)
    // where the gem is large enough for it; a small gem keeps the bare line, and so its dark faces.
    // Hover and focus widen the line by its hot width alone, never by their gains as well.
    float over = max(1.0, max(edge.r, max(edge.g, edge.b)) / CHANNEL_CAP);
    float overRest = max(1.0, max(rest.r, max(rest.g, rest.b)) / CHANNEL_CAP);
    float cover = min(1.0, e * share * mix(1.0, overRest, roomy));
    col = mix(col, edge / over * dimmed, cover);
    alpha = mix(alpha, EDGE_ALPHA, cover);
    // the bloom source takes the facet edges of a lit gem, and nothing else: at the rest emission,
    // a hovered or focused one at most BLOOM_MOST times it, dimmed, and thinned with the line
    col = mix(col, rest * (min(stateGain, BLOOM_MOST) * dimmed * e * share * lit), uBloomOnly);
    gl_FragColor = vec4(col, alpha);
    #include <colorspace_fragment>
    #include <premultiplied_alpha_fragment>
  }
`;

export const createClusterCartouche: AssetFactory<ClusterCartoucheProps> = (props, look) => {
  const tiles = props.cartouches;
  const n = Math.max(1, tiles.length);
  const geometry = gemGeometry();
  const scale = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3);
  const flags = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4);
  const seed = new THREE.InstancedBufferAttribute(new Float32Array(n), 1);
  flags.setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('aScale', scale);
  geometry.setAttribute('aFlags', flags);
  geometry.setAttribute('aSeed', seed);

  // one set of uniforms for both passes: a state reaches the back pass because it is the front's
  const uniforms = {
    uFace: { value: new THREE.Color() },
    uFaceUnlit: { value: new THREE.Color() },
    uDeep: { value: new THREE.Color() },
    uDeepUnlit: { value: new THREE.Color() },
    uEdge: { value: new THREE.Color() },
    uEdgeUnlit: { value: new THREE.Color() },
    uFire: { value: new THREE.Color() },
    uKey: { value: KEY.clone() },
    uFill: { value: FILL.clone() },
    uTrace: { value: 1 },
    uTime: { value: 0 },
    uGlint: { value: 1 },
    uDetail: { value: 1 },
    uBloomOnly: { value: 0 },
    uPixelRatio: { value: props.pixelScale ?? 1 },
    uFaceEmitLit: { value: props.faceEmission ?? emissionOf(P.emission.faceLit) },
  };
  // translucent, premultiplied (D6 M04): the back faces first, without depth; then the front faces, which write it
  const pass = (name: string, back: boolean) => new THREE.ShaderMaterial({
    name,
    uniforms,
    defines: { ...DEFINES, ...(back ? { BACK_PASS: '' } : {}) },
    vertexShader,
    fragmentShader,
    side: back ? THREE.BackSide : THREE.FrontSide,
    transparent: true,
    premultipliedAlpha: true,
    blending: THREE.NormalBlending,
    depthTest: true,
    depthWrite: !back,
    toneMapped: false,
  });
  const material = pass('cluster-gem', false);
  const backMaterial = pass('cluster-gem:back', true);

  const mesh = new THREE.InstancedMesh(geometry, material, n);
  mesh.name = 'cluster-cartouches';
  mesh.count = tiles.length;
  mesh.frustumCulled = false;
  mesh.renderOrder = P.renderOrder.front.value;
  // on the bloom layer as a partial member: the bloom source gets the lit edges alone (D7.4)
  mesh.layers.set(look.layers.base);
  mesh.layers.enable(look.layers.bloom);
  mesh.userData.bloomSource = (on: boolean) => void (uniforms.uBloomOnly.value = on ? 1 : 0);
  mesh.userData.ids = tiles.map((t) => t.id);
  mesh.userData.lit = [] as string[];
  if (props.pixelScale === undefined) mesh.onBeforeRender = (renderer) => { uniforms.uPixelRatio.value = renderer.getPixelRatio(); };

  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), p = new THREE.Vector3(), sc = new THREE.Vector3();
  tiles.forEach((t, i) => {
    const [sx, sy, sz] = gemScale(t);
    m.compose(p.set(t.world[0], 0, t.world[2]), q.setFromAxisAngle(up, -t.a), sc.set(sx, sy, sz));
    mesh.setMatrixAt(i, m);
    scale.setXYZ(i, sx, sy, sz);
    seed.setX(i, (i * 0.618034) % 1);
  });
  mesh.instanceMatrix.needsUpdate = true;
  mesh.computeBoundingSphere();
  mesh.computeBoundingBox();

  // the second draw of the gem's own geometry (spec D1): the same instances, seen from inside
  const back = new THREE.InstancedMesh(geometry, backMaterial, n);
  back.name = 'cluster-cartouches:back';
  back.userData.pass = 'back';
  back.instanceMatrix = mesh.instanceMatrix;
  back.count = mesh.count;
  back.frustumCulled = false;
  back.renderOrder = P.renderOrder.back.value;
  back.layers.set(look.layers.base);
  back.boundingSphere = mesh.boundingSphere;
  back.boundingBox = mesh.boundingBox;
  // it is drawn before the front pass, so it reads the pixel ratio first
  back.onBeforeRender = mesh.onBeforeRender;

  const group = new THREE.Group();
  group.name = 'l4-cluster-cartouche';
  group.add(mesh, back);

  let painted: Theme = look.sceneTheme;
  // the 3D scene is painted in the look's scene theme whatever the page's theme (spec D11)
  const setTheme = (_theme: Theme) => {
    const theme = look.sceneTheme;
    painted = theme;
    const C = own.colours;
    uniforms.uFace.value.copy(look.colour(theme, C.faceLit));
    uniforms.uFaceUnlit.value.copy(look.colour(theme, C.faceUnlit));
    uniforms.uDeep.value.copy(look.colour(theme, C.interiorLit));
    uniforms.uDeepUnlit.value.copy(look.colour(theme, C.interiorUnlit));
    uniforms.uEdge.value.copy(look.colour(theme, C.edgeLit));
    uniforms.uEdgeUnlit.value.copy(look.colour(theme, C.edgeUnlit));
    uniforms.uFire.value.copy(look.colour(theme, C.fire));
  };
  setTheme(props.theme);

  const litDefault = new Set(props.lit ?? []);
  const clusterOf = props.clusterOf ?? {};
  let clock = 0, traceStart = 0, focused: string | null = null;
  let prev: unknown[] | null = null;
  /** What the gems show now: whether any is lit, hovered or focused. */
  const shown = { lit: tiles.some((t) => litDefault.has(t.id)), hover: false, focus: false };

  // the live legend (ticket 16): how each tile read when last painted
  const legend = legendRecorder();
  // `gem` says what the mark is: opaque (v2) or not (v3), its facet count, its height above the plane, whether it is on the bloom layer
  const box = geometry.boundingBox!;
  group.userData.probe = () => ({
    legend: legend.report(),
    gem: { opaque: !material.transparent && material.depthWrite, facets: geometry.attributes.position!.count / 3, height: box.max.y, bloom: mesh.layers.isEnabled(look.layers.bloom) },
  });

  // the look report (spec "The one seam, extended"): the edge is the gem's brightest mark
  const edgeLit = emissionOf(P.emission.edgeLit), edgeUnlit = emissionOf(P.emission.edgeUnlit), edgeAlpha = P.alpha.edge.value;
  const hoverGain = (1 + P.states.hoverEdge.value) * (1 + P.states.hoverAll.value), focusGain = (1 + P.states.focusEdge.value) * (1 + P.states.focusAll.value);
  const peaks = {
    litGemEdge: { role: 'edge, lit', colour: own.colours.edgeLit, emission: edgeLit, alpha: edgeAlpha },
    unlitGemEdge: { role: 'edge, unlit', colour: own.colours.edgeUnlit, emission: edgeUnlit, alpha: edgeAlpha },
    hoveredGemEdge: { role: 'edge, lit and hovered', colour: own.colours.edgeLit, emission: edgeLit * hoverGain, alpha: edgeAlpha },
    focusedMark: { role: 'edge, lit and focused', colour: own.colours.edgeLit, emission: edgeLit * focusGain, alpha: edgeAlpha },
    dimmedGemEdge: { role: 'edge, lit and dimmed', colour: own.colours.edgeLit, emission: edgeLit * P.dim.value, alpha: edgeAlpha },
  } satisfies Record<string, PeakSpec>;
  // What the screen shows of each edge, as a multiple of its palette colour, before bloom: the
  // shader holds an edge's brightest channel to the cap, so every emission above it shows at the
  // cap (the D12 indices above are nominal, as the reference star's are); the dim factor applies
  // after the cap. And what each puts into the bloom source.
  const capped = (key: string, emission: number) => {
    const c = look.colour(look.sceneTheme, key);
    return Math.min(emission, P.channelCap.value / Math.max(c.r, c.g, c.b));
  };
  const bloomMost = P.states.bloomMost.value;
  const onScreen = {
    onScreenEdgeCap: P.channelCap.value,
    onScreenLitEdge: capped(own.colours.edgeLit, edgeLit),
    onScreenHoveredEdge: capped(own.colours.edgeLit, edgeLit * hoverGain),
    onScreenFocusedEdge: capped(own.colours.edgeLit, edgeLit * focusGain),
    onScreenDimmedEdge: capped(own.colours.edgeLit, edgeLit) * P.dim.value,
    onScreenUnlitEdge: capped(own.colours.edgeUnlit, edgeUnlit),
    onScreenDimmedUnlitEdge: capped(own.colours.edgeUnlit, edgeUnlit) * P.dim.value,
    bloomLitEdge: edgeLit,
    bloomHoveredEdge: edgeLit * Math.min(hoverGain, bloomMost),
    bloomFocusedEdge: edgeLit * Math.min(focusGain, bloomMost),
    bloomDimmedEdge: edgeLit * P.dim.value,
    bloomMost,
    innerEdgeSmall: P.innerEdgeSmall.value,
    innerEdgeGonePx: P.innerEdgeFade.gonePx.value,
    innerEdgeWholePx: P.innerEdgeFade.wholePx.value,
  };
  // D7.3's accounting of the inner fire, as amplitudes of gemFire on screen: v2's fire peak, what
  // the front facets now show of it (the glint's share), and the heart seen through the table
  // (behind the front facet's glass), which is held to no more than the front's
  const v2FirePeak = P.fire.base.value + P.fire.rim.value;
  const fire = {
    v2FirePeak,
    fireOnScreen: P.glint.value * v2FirePeak,
    heartOnScreen: P.glint.value * v2FirePeak * P.heart.value * (1 - P.alpha.front.value),
  };
  look.report.attach(group, (): LookAuthor => ({
    family: 'M04',
    theme: painted,
    colours: own.colours,
    // at rest the brightest mark is a lit gem's edge; with no gem lit, an unlit one's
    peak: shown.lit ? peaks.litGemEdge : peaks.unlitGemEdge,
    states: peaks,
    facts: {
      passes: 2,
      edgeWidthPx: P.edgeWidthPx.value,
      edgeWidthHotPx: P.edgeWidthHotPx.value,
      backEdgeShare: P.backEdge.value,
      glintShare: P.glint.value,
      glintPeriodS: GLINT_PERIOD_S,
      focusTraceS: TRACE_S,
      dim: P.dim.value,
      specularCap: P.specular.cap.value,
      edgeThinAtPx: P.edgeThinAtPx.value,
      edgeFullAtPx: P.edgeFullAtPx.value,
      alphaToCoverage: material.alphaToCoverage || backMaterial.alphaToCoverage,
      premultiplied: material.premultipliedAlpha && backMaterial.premultipliedAlpha,
      sharedGeometry: back.geometry === mesh.geometry && back.instanceMatrix === mesh.instanceMatrix,
      anyLit: shown.lit,
      anyHover: shown.hover,
      anyFocus: shown.focus,
      ...onScreen,
      ...fire,
    },
    passes: {
      [mesh.name]: { opacity: P.alpha.front.value, lineWidthPx: P.edgeWidthPx.value },
      [back.name]: { opacity: P.alpha.back.value, lineWidthPx: P.edgeWidthPx.value },
    },
  }));

  const paint = (state: AssetState) => {
    const lit: string[] = [];
    shown.hover = false;
    shown.focus = false;
    legend.begin();
    tiles.forEach((t, i) => {
      const fl = cartoucheFlags(t, state, litDefault, clusterOf);
      legend.note(t.id, legendLook(state, cartoucheSubject(t.id)));
      if (fl.lit) lit.push(t.id);
      shown.hover ||= fl.hover;
      shown.focus ||= fl.focus;
      flags.setXYZW(i, +fl.lit, +fl.hover, +fl.focus, +fl.dim);
    });
    flags.needsUpdate = true;
    mesh.userData.lit = lit;
    shown.lit = lit.length > 0;
    legend.end();
  };

  return {
    group,
    pick: [mesh],
    update(dt: number, state: AssetState) {
      const keys = [state.nodes, state.hover, state.focus, state.isolate];
      if (!prev || keys.some((k, i) => k !== prev![i])) { prev = keys; paint(state); }
      const focus = state.focus && mesh.userData.ids.includes(state.focus) ? state.focus : null;
      if (focus !== focused) { focused = focus; traceStart = clock; }
      uniforms.uDetail.value = state.tier === 'low' ? 0 : 1;
      if (state.reduced) {
        uniforms.uGlint.value = 0;
        uniforms.uTrace.value = 1;
        return;
      }
      clock += dt;
      uniforms.uGlint.value = state.tier === 'low' ? 0 : 1;
      uniforms.uTime.value = (clock / GLINT_PERIOD_S) % 1;
      uniforms.uTrace.value = Math.min(1, (clock - traceStart) / TRACE_S);
    },
    setTheme,
    dispose() {
      group.remove(mesh, back);
      mesh.dispose();
      back.dispose();
      geometry.dispose();
      material.dispose();
      backMaterial.dispose();
    },
  };
};
