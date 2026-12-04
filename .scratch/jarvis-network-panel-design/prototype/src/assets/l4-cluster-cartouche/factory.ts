/**
 * L4.1 cluster-cartouche v2 (changed by the owner, 2026-12-04, ticket 19): one cut gem per cluster at
 * the rim, evenly spaced inside its tier wedge (clusterCartouches), its culet on y = 0 at the
 * cartouche's centre, all clusters in ONE instanced draw call. v1 drew a flat stone tile with a
 * neon outline; the owner asked for "3D gems or crystals that are coloured and opaque".
 *
 * Each gem (gem.ts) is an oval cut: table, crown, girdle and pavilion, 6·8 + 1 flat facets, scaled to
 * its slot with the long axis along the arc. It is opaque (no transparency, writes depth) and lit in
 * its own shader, in the craft of the obelisk's obsidian: each facet a flat mirror of a fixed key
 * and fill light, hard specular glints, and a crisp line on every facet edge. A lit cluster (one
 * implemented tool) is a saturated rose gem with an inner fire; an unlit one a duller garnet.
 *
 * States: hover brightens the gem and widens its edge lines; focus brightens it further and sweeps
 * a band of light across it (over TRACE_S seconds, instant under reduced motion); a focus elsewhere
 * dims it. A slow sparkle runs over a lit gem's facets (off under reduced motion and on the low tier,
 * which also drops the fill light).
 *
 * Pick target: the InstancedMesh, `userData.ids[instanceId]` names the cluster; `userData.lit` lists
 * the clusters drawn lit. Colours come only from the shared look. Not on the bloom layer.
 */
import * as THREE from 'three';
import type { AssetFactory, AssetProps, AssetState, Theme } from '../../contract.ts';
import type { Cartouche } from '../../layout/index.ts';
import { legendLook, legendRecorder } from '../../legend-match.ts';
import { edgeGlsl } from '../l5-need-glyph/facets.ts';
import { gemGeometry, gemScale } from './gem.ts';
import { cartoucheFlags, cartoucheSubject } from './lit.ts';

export interface ClusterCartoucheProps extends AssetProps {
  /** The tiles, from clusterCartouches(data, layout). */
  cartouches: readonly Cartouche[];
  /** Clusters lit when the frame carries no scene nodes (litClusters on the data). */
  lit?: readonly string[];
  /** Star or need id → its cluster, so a focused star keeps its own cluster's tile undimmed. */
  clusterOf?: Readonly<Record<string, string>>;
}

/** Seconds the focus sweep takes to cross the gem. */
export const TRACE_S = 0.9;
/** Seconds for the sparkle to run once over a lit gem's facets. */
const GLINT_PERIOD_S = 9;
/** The key and fill lights the facets mirror (world directions, toward the light). */
const KEY = new THREE.Vector3(-0.35, 0.85, 0.4).normalize();
const FILL = new THREE.Vector3(0.45, 0.8, -0.4).normalize();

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
  uniform vec3 uBody;
  uniform vec3 uDeep;
  uniform vec3 uGarnet;
  uniform vec3 uGarnetDeep;
  uniform vec3 uEdge;
  uniform vec3 uGlintColour;
  uniform vec3 uFire;
  uniform vec3 uKey;
  uniform vec3 uFill;
  uniform float uTrace;
  uniform float uTime;
  uniform float uGlint;
  uniform float uDetail;
  varying vec3 vBary;
  varying vec3 vNormal;
  varying vec3 vWorld;
  varying vec3 vLocal;
  varying vec4 vFlags;
  varying float vSeed;
  varying float vPart;
  varying float vShade;
  ${edgeGlsl}

  void main() {
    float lit = vFlags.x, hover = vFlags.y, focus = vFlags.z, dim = vFlags.w;
    vec3 N = normalize(vNormal);
    vec3 V = normalize(cameraPosition - vWorld);
    float h = vShade;
    float facing = clamp(dot(N, V), 0.0, 1.0);

    vec3 body = mix(uGarnet, uBody, lit);
    vec3 deep = mix(uGarnetDeep, uDeep, lit);
    float diff = max(dot(N, uKey), 0.0);
    vec3 R = reflect(-V, N);
    // each facet a flat mirror: what it reflects (the bright sky above, the dark floor below), its
    // own share of the key light and of the stone's inner light; darker toward the pavilion
    float sky = smoothstep(-0.1, 0.8, R.y);
    float level = mix(0.05, 1.0, h) * (0.5 + 0.5 * diff) + 0.15 * sky - 0.2 * step(2.5, vPart);
    vec3 col = mix(deep * 0.35, body, clamp(level, 0.0, 1.0));
    // the brightest facets throw back the stone's inner light (brilliance)
    col = mix(col, mix(body, uGlintColour, 0.35), smoothstep(0.8, 0.95, h) * (0.35 + 0.4 * lit));
    // a lit gem's inner fire, strongest at the facets turned away from the eye
    col += lit * uFire * (0.04 + 0.22 * pow(1.0 - facing, 3.0)) * h;

    // hard specular glints from the key and, on the high tier, the fill
    float spec = pow(max(dot(R, uKey), 0.0), 140.0) * 2.2;
    spec += uDetail * pow(max(dot(R, uFill), 0.0), 70.0) * 0.9;
    // the slow sparkle over a lit gem's facets
    float spark = uGlint * lit * pow(abs(fract(h + vSeed - uTime) - 0.5) * 2.0, 60.0);
    col += uGlintColour * (spec + spark * 1.2);

    // crisp facet edges, wider when hovered or focused
    float e = edgeLine(vBary, mix(0.012, 0.03, max(hover, focus)));
    vec3 edge = uEdge * mix(0.4, 0.9, lit) * (1.0 + 0.5 * hover + 0.6 * focus);
    col = mix(col, edge, e * mix(0.55, 0.9, max(hover, focus)));

    col *= 1.0 + 0.35 * hover + 0.3 * focus;
    // focus: a band of light sweeps across the gem along its long axis, once
    if (focus > 0.5 && uTrace < 1.0) {
      float band = 1.0 - smoothstep(0.0, 0.14, abs(vLocal.x - (uTrace * 1.4 - 0.7)));
      col += uGlintColour * band * 0.7;
    }
    col *= mix(1.0, 0.3, dim);
    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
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

  const uniforms = {
    uBody: { value: new THREE.Color() },
    uDeep: { value: new THREE.Color() },
    uGarnet: { value: new THREE.Color() },
    uGarnetDeep: { value: new THREE.Color() },
    uEdge: { value: new THREE.Color() },
    uGlintColour: { value: new THREE.Color() },
    uFire: { value: new THREE.Color() },
    uKey: { value: KEY.clone() },
    uFill: { value: FILL.clone() },
    uTrace: { value: 1 },
    uTime: { value: 0 },
    uGlint: { value: 1 },
    uDetail: { value: 1 },
  };
  // opaque: the gem is coloured all through and hides what lies behind it
  const material = new THREE.ShaderMaterial({
    name: 'cluster-gem',
    uniforms,
    vertexShader,
    fragmentShader,
    transparent: false,
    depthWrite: true,
    depthTest: true,
    toneMapped: false,
  });
  const mesh = new THREE.InstancedMesh(geometry, material, n);
  mesh.name = 'cluster-cartouches';
  mesh.count = tiles.length;
  mesh.frustumCulled = false;
  mesh.layers.set(look.layers.base);
  mesh.userData.ids = tiles.map((t) => t.id);
  mesh.userData.lit = [] as string[];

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

  const group = new THREE.Group();
  group.name = 'l4-cluster-cartouche';
  group.add(mesh);

  const setTheme = (theme: Theme) => {
    uniforms.uBody.value.copy(look.colour(theme, 'gemRose'));
    uniforms.uDeep.value.copy(look.colour(theme, 'gemDeep'));
    uniforms.uGarnet.value.copy(look.colour(theme, 'gemGarnet'));
    uniforms.uGarnetDeep.value.copy(look.colour(theme, 'gemGarnetDeep'));
    uniforms.uEdge.value.copy(look.colour(theme, 'gemEdge'));
    uniforms.uGlintColour.value.copy(look.colour(theme, 'gemGlint'));
    uniforms.uFire.value.copy(look.colour(theme, 'gemFire'));
  };
  setTheme(props.theme);

  const litDefault = new Set(props.lit ?? []);
  const clusterOf = props.clusterOf ?? {};
  let clock = 0, traceStart = 0, focused: string | null = null;
  let prev: unknown[] | null = null;

  // the live legend (ticket 16): how each tile read when last painted
  const legend = legendRecorder();
  // v2 (ticket 19): `gem` says what the mark is: opaque, its facet count, its height above the plane
  const box = geometry.boundingBox!;
  group.userData.probe = () => ({
    legend: legend.report(),
    gem: { opaque: !material.transparent && material.depthWrite, facets: geometry.attributes.position!.count / 3, height: box.max.y, bloom: mesh.layers.isEnabled(look.layers.bloom) },
  });

  const paint = (state: AssetState) => {
    const lit: string[] = [];
    legend.begin();
    tiles.forEach((t, i) => {
      const f = cartoucheFlags(t, state, litDefault, clusterOf);
      legend.note(t.id, legendLook(state, cartoucheSubject(t.id)));
      if (f.lit) lit.push(t.id);
      flags.setXYZW(i, +f.lit, +f.hover, +f.focus, +f.dim);
    });
    flags.needsUpdate = true;
    mesh.userData.lit = lit;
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
      group.remove(mesh);
      mesh.dispose();
      geometry.dispose();
      material.dispose();
    },
  };
};
