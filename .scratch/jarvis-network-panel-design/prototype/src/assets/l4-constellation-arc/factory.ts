/**
 * L4.2 constellation-arc: a very faint band behind each cluster's stars, flat on y = 0, every band in
 * one merged mesh (one draw call). Each band is an annular sector (bandSectors) whose edges fade
 * softly; the tint is constellationTint at low alpha. When a cluster, or one of its stars or needs,
 * is focused, that cluster's band brightens. No motion. Colours come only from the shared look.
 */
import * as THREE from 'three';
import type { AssetFactory, AssetProps, AssetState, Theme } from '../../contract.ts';
import { polar } from '../../layout/index.ts';
import type { Band } from './bands.ts';

export interface ConstellationArcProps extends AssetProps {
  /** The bands, from bandSectors(layout.arcs, constellations(data, layout)). */
  bands: readonly Band[];
  /** Star or need id → its cluster, so focusing a star brightens its constellation. */
  clusterOf?: Readonly<Record<string, string>>;
}

/** Angular step of the band mesh, in radians. */
const STEP = 0.02;

const vertexShader = /* glsl */ `
  attribute float aIndex;
  varying vec2 vUv;
  varying float vIndex;
  void main() {
    vUv = uv;
    vIndex = aIndex;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const fragmentShader = /* glsl */ `
  uniform vec3 uTint;
  uniform float uFocus;
  uniform float uAlpha;
  uniform float uFocusAlpha;
  varying vec2 vUv;
  varying float vIndex;
  void main() {
    float on = 1.0 - step(0.5, abs(vIndex - uFocus));
    float edge = smoothstep(0.0, 0.12, vUv.x) * smoothstep(1.0, 0.88, vUv.x) * smoothstep(0.0, 0.3, vUv.y) * smoothstep(1.0, 0.7, vUv.y);
    float a = mix(uAlpha, uFocusAlpha, on) * edge;
    if (a <= 0.001) discard;
    gl_FragColor = vec4(uTint * mix(1.0, 3.0, on), a);
    #include <colorspace_fragment>
  }
`;

/** Every band as one geometry: position on y = 0, uv (u along the arc, v outward), aIndex (the band). */
export function bandGeometry(bands: readonly Band[]): THREE.BufferGeometry {
  const pos: number[] = [], uv: number[] = [], idx: number[] = [], index: number[] = [];
  bands.forEach((b, k) => {
    const n = Math.max(2, Math.ceil((b.a1 - b.a0) / STEP));
    const base = pos.length / 3;
    for (let i = 0; i <= n; i++) {
      const u = i / n, a = b.a0 + (b.a1 - b.a0) * u;
      for (const [r, v] of [[b.r0, 0], [b.r1, 1]] as const) {
        const [x, , z] = polar(a, r, 0);
        pos.push(x, 0, z);
        uv.push(u, v);
        idx.push(k);
      }
    }
    for (let i = 0; i < n; i++) {
      const p = base + i * 2;
      index.push(p, p + 1, p + 3, p, p + 3, p + 2);
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('aIndex', new THREE.Float32BufferAttribute(idx, 1));
  g.setIndex(index);
  g.computeBoundingSphere();
  return g;
}

export const createConstellationArc: AssetFactory<ConstellationArcProps> = (props, look) => {
  const geometry = bandGeometry(props.bands);
  const uniforms = {
    uTint: { value: new THREE.Color() },
    uFocus: { value: -1 },
    uAlpha: { value: 0.11 },
    uFocusAlpha: { value: 0.6 },
  };
  const material = new THREE.ShaderMaterial({
    name: 'constellation-arc',
    uniforms,
    vertexShader,
    fragmentShader,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
    toneMapped: false,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'constellation-arcs';
  mesh.renderOrder = -10;
  const group = new THREE.Group();
  group.name = 'l4-constellation-arc';
  group.add(mesh);

  const setTheme = (theme: Theme) => uniforms.uTint.value.copy(look.colour(theme, 'constellationTint'));
  setTheme(props.theme);

  const indexOf = new Map(props.bands.map((b, k) => [b.id, k]));
  const clusterOf = props.clusterOf ?? {};
  return {
    group,
    update(_dt: number, state: AssetState) {
      const f = state.focus ?? '';
      uniforms.uFocus.value = indexOf.get(f) ?? indexOf.get(clusterOf[f] ?? '') ?? -1;
    },
    setTheme,
    dispose() {
      group.remove(mesh);
      geometry.dispose();
      material.dispose();
    },
  };
};
