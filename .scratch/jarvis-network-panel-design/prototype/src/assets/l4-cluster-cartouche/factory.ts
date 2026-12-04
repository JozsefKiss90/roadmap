/**
 * L4.1 cluster-cartouche: one rounded-end cartouche tile per cluster at the rim, evenly spaced inside
 * its tier wedge (clusterCartouches), flat on y = 0, all clusters in ONE instanced draw call.
 *
 * Each tile is dark stone with an inset bevel and a neon outline drawn in the fragment shader from the
 * capsule's signed distance. The outline is lit (orchid neon) exactly when the cluster holds an
 * implemented tool; otherwise it is a dull engraved line. Hover thickens and brightens it; focus
 * traces it round from the outer middle (a perimeter sweep over TRACE_S seconds, instant under
 * reduced motion); a focus elsewhere dims the tile. A faint glint slowly travels round lit outlines
 * (off under reduced motion and on the low tier, which also drops the inner hairline).
 *
 * Pick target: the InstancedMesh, `userData.ids[instanceId]` names the cluster; `userData.lit` lists
 * the clusters drawn lit. Colours come only from the shared look.
 */
import * as THREE from 'three';
import type { AssetFactory, AssetProps, AssetState, Theme } from '../../contract.ts';
import { S, type Cartouche } from '../../layout/index.ts';
import { legendLook, legendRecorder } from '../../legend-match.ts';
import { cartoucheFlags, cartoucheSubject } from './lit.ts';

export interface ClusterCartoucheProps extends AssetProps {
  /** The tiles, from clusterCartouches(data, layout). */
  cartouches: readonly Cartouche[];
  /** Clusters lit when the frame carries no scene nodes (litClusters on the data). */
  lit?: readonly string[];
  /** Star or need id → its cluster, so a focused star keeps its own cluster's tile undimmed. */
  clusterOf?: Readonly<Record<string, string>>;
}

/** Seconds the focus trace takes to run round the outline. */
export const TRACE_S = 0.9;
/** Seconds for the glint to travel once round a lit outline. */
const GLINT_PERIOD_S = 9;
/** How far each tile's outline sits inside its slot, in world units. */
const INSET = 0.01;

const vertexShader = /* glsl */ `
  attribute vec2 aSize;
  attribute vec4 aFlags;
  attribute float aSeed;
  varying vec2 vUv;
  varying vec2 vSize;
  varying vec4 vFlags;
  varying float vSeed;
  void main() {
    vUv = uv;
    vSize = aSize;
    vFlags = aFlags;
    vSeed = aSeed;
    vec4 local = vec4(position, 1.0);
    #ifdef USE_INSTANCING
      local = instanceMatrix * local;
    #endif
    gl_Position = projectionMatrix * viewMatrix * modelMatrix * local;
  }
`;

const fragmentShader = /* glsl */ `
  uniform vec3 uStone;
  uniform vec3 uOutline;
  uniform vec3 uLit;
  uniform float uNeon;
  uniform float uTrace;
  uniform float uTime;
  uniform float uGlint;
  uniform float uDetail;
  uniform float uInset;
  varying vec2 vUv;
  varying vec2 vSize;
  varying vec4 vFlags;
  varying float vSeed;

  const float PI = 3.14159265;

  // signed distance to a capsule (a box of half size h with fully rounded ends of radius r)
  float capsule(vec2 p, vec2 h, float r) {
    vec2 q = abs(p) - h + r;
    return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
  }

  // where p sits round the capsule's outline, 0..1, from the middle of one long side
  float perimeter(vec2 p, float L, float R) {
    float P = 4.0 * L + 2.0 * PI * R;
    float s;
    if (p.x > L) s = L + R * (atan(p.y, p.x - L) + 0.5 * PI);
    else if (p.x < -L) { float t = atan(p.y, p.x + L); t = t < 0.0 ? t + 2.0 * PI : t; s = 3.0 * L + PI * R + R * (t - 0.5 * PI); }
    else if (p.y > 0.0) s = L + PI * R + (L - p.x);
    else s = p.x >= 0.0 ? p.x : 3.0 * L + 2.0 * PI * R + (p.x + L);
    return s / P;
  }

  void main() {
    float lit = vFlags.x, hover = vFlags.y, focus = vFlags.z, dim = vFlags.w;
    vec2 p = (vUv - 0.5) * vSize;
    vec2 h = max(vSize * 0.5 - uInset, vec2(0.002));
    float R = min(h.x, h.y);
    float d = capsule(p, h, R);
    float aa = max(fwidth(d), 1e-5);
    if (d > aa) discard;

    // stone: an inset bevel, lighter at the lip, darker in the well
    vec3 stone = uStone * mix(1.35, 0.8, smoothstep(0.0, 0.05, -d));

    // the outline
    float lineW = mix(0.007, 0.011, max(hover, focus));
    float ring = 1.0 - smoothstep(0.5 * lineW - aa, 0.5 * lineW + aa, abs(d + 0.5 * lineW));
    float inner = uDetail * (1.0 - smoothstep(0.0012 - aa, 0.0012 + aa, abs(d + 0.026)));
    vec3 line = lit > 0.5 ? uLit * uNeon : uOutline;
    if (hover > 0.5) line = lit > 0.5 ? line * 1.4 : mix(uOutline, uLit, 0.45) * 1.6;

    float s = perimeter(p, max(h.x - R, 0.0), R);
    if (lit > 0.5 && uGlint > 0.0) {
      float g = abs(fract(s - uTime + vSeed) - 0.5) * 2.0;
      line *= 1.0 + 0.7 * uGlint * pow(g, 24.0);
    }
    if (focus > 0.5 && s <= uTrace) line = uLit * uNeon * 1.5;

    vec3 col = mix(stone, line, ring) + inner * line * 0.3;
    col *= mix(1.0, 0.32, dim);
    float alpha = 1.0 - smoothstep(-aa, aa, d);
    if (alpha <= 0.0) discard;
    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
  }
`;

/** A unit quad in the x-z plane, exactly on y = 0, facing up; u runs along local x, v along local z. */
function unitTile(): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, -0.5, 0.5, 0, -0.5, 0.5, 0, 0.5, -0.5, 0, 0.5], 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
  g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
  g.setIndex([0, 3, 2, 0, 2, 1]);
  return g;
}

export const createClusterCartouche: AssetFactory<ClusterCartoucheProps> = (props, look) => {
  const tiles = props.cartouches;
  const n = Math.max(1, tiles.length);
  const geometry = unitTile();
  const size = new THREE.InstancedBufferAttribute(new Float32Array(n * 2), 2);
  const flags = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4);
  const seed = new THREE.InstancedBufferAttribute(new Float32Array(n), 1);
  flags.setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('aSize', size);
  geometry.setAttribute('aFlags', flags);
  geometry.setAttribute('aSeed', seed);

  const uniforms = {
    uStone: { value: new THREE.Color() },
    uOutline: { value: new THREE.Color() },
    uLit: { value: new THREE.Color() },
    uNeon: { value: look.emissive.neon },
    uTrace: { value: 1 },
    uTime: { value: 0 },
    uGlint: { value: 1 },
    uDetail: { value: 1 },
    uInset: { value: INSET },
  };
  const material = new THREE.ShaderMaterial({
    name: 'cluster-cartouche',
    uniforms,
    vertexShader,
    fragmentShader,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
    toneMapped: false,
  });
  const mesh = new THREE.InstancedMesh(geometry, material, n);
  mesh.name = 'cluster-cartouches';
  mesh.count = tiles.length;
  mesh.frustumCulled = false;
  mesh.userData.ids = tiles.map((t) => t.id);
  mesh.userData.lit = [] as string[];

  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), p = new THREE.Vector3(), sc = new THREE.Vector3();
  tiles.forEach((t, i) => {
    const w = (t.a1 - t.a0) * t.r * S, d = (t.r1 - t.r0) * S;
    m.compose(p.set(t.world[0], 0, t.world[2]), q.setFromAxisAngle(up, -t.a), sc.set(w, 1, d));
    mesh.setMatrixAt(i, m);
    size.setXY(i, w, d);
    seed.setX(i, (i * 0.618034) % 1);
  });
  mesh.instanceMatrix.needsUpdate = true;
  mesh.computeBoundingSphere();
  mesh.computeBoundingBox();

  const group = new THREE.Group();
  group.name = 'l4-cluster-cartouche';
  group.add(mesh);

  const setTheme = (theme: Theme) => {
    uniforms.uStone.value.copy(look.colour(theme, 'cartoucheStone'));
    uniforms.uOutline.value.copy(look.colour(theme, 'cartoucheOutline'));
    uniforms.uLit.value.copy(look.colour(theme, 'cartoucheLit'));
  };
  setTheme(props.theme);

  const litDefault = new Set(props.lit ?? []);
  const clusterOf = props.clusterOf ?? {};
  let clock = 0, traceStart = 0, focused: string | null = null;
  let prev: unknown[] | null = null;

  // the live legend (ticket 16): how each tile read when last painted
  const legend = legendRecorder();
  group.userData.probe = () => ({ legend: legend.report() });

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
