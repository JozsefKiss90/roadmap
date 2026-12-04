/**
 * L2.2 meander-border: a Greek-key strip along each radial edge of every wedge (strips.ts), all in
 * one mesh and one draw call, on the plate tops (a hair above y = 0, drawn after them).
 *
 * Look: the look's meander strip (`look.textures.meander`), tinted a thin engraved gold-ivory
 * (meanderGold), the key's lines with a darker cut beside them. The focused wedge's two strips
 * brighten toward glow; a hovered wedge's a little; a dimmed wedge's fade. No motion of its own: a
 * change of focus eases in, instantly under reduced motion. It fades in with the reveal.
 *
 * Texture: the asset samples a clone of the shared meander texture. The clone shares the look's
 * image (the same Source, one upload) and is the asset's to dispose; the shared one is never touched.
 */
import * as THREE from 'three';
import type { AssetFactory, AssetProps, AssetState, Theme } from '../../contract.ts';
import type { Wedge } from '../../layout/index.ts';
import { approach, wedgeLook } from '../l2-tier-plate/states.ts';
import { meanderStrips } from './strips.ts';

export interface MeanderBorderProps extends AssetProps {
  /** The tier wedges and the notes wedge, as galaxyLayout() gives them. */
  wedges: readonly Wedge[];
  /** The strip's width in world units. */
  width?: number;
}

/** Height above the plate tops: within the plane rule (|y| ≤ 0.005). */
const LIFT = 0.002;
const SETTLE_S = 0.35;
/** At most this many wedges (the shader's light array). */
const MAX_WEDGES = 16;

const vertexShader = /* glsl */ `
  attribute float aWedge;
  varying vec2 vUv;
  varying float vLight;
  uniform float uLight[${MAX_WEDGES}];
  void main() {
    vUv = uv;
    vLight = uLight[int(aWedge + 0.5)];
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const fragmentShader = /* glsl */ `
  uniform sampler2D uMap;
  uniform vec3 uGold;
  uniform float uGlowLevel;
  uniform float uReveal;
  varying vec2 vUv;
  varying float vLight;
  void main() {
    float key = texture2D(uMap, vUv).a;
    // the engraving: a faint dark cut offset across the strip, under the gold line
    float cut = texture2D(uMap, vUv + vec2(0.0, 0.035)).a * (1.0 - key);
    float lit = max(vLight, 0.0);
    float dim = clamp(-vLight, 0.0, 1.0);
    vec3 col = uGold * mix(0.7, uGlowLevel, lit) * (1.0 - 0.55 * dim);
    float alpha = (key * mix(0.75, 1.0, lit) + cut * 0.25) * uReveal * (1.0 - 0.35 * dim);
    if (alpha < 0.01) discard;
    gl_FragColor = vec4(col * key, alpha);
    #include <colorspace_fragment>
  }
`;

export const createMeanderBorder: AssetFactory<MeanderBorderProps> = (props, look) => {
  const wedges = props.wedges.slice(0, MAX_WEDGES);
  const ids = wedges.map((w) => w.id);
  const strips = meanderStrips(wedges, props.width ?? 0.11);

  const position: number[] = [], uv: number[] = [], wedge: number[] = [], index: number[] = [];
  strips.forEach((s, k) => {
    const [p0, p1, p2, p3] = s.corners;
    for (const p of [p0, p1, p2, p3]) position.push(p[0], LIFT, p[2]);
    // u runs along the edge in whole key periods; v = 0 at the edge, 1 inside the wedge
    uv.push(0, 0, s.periods, 0, s.periods, 1, 0, 1);
    const w = ids.indexOf(s.wedge);
    wedge.push(w, w, w, w);
    const b = k * 4;
    // wound so the face points up (+y) whichever edge it lies on
    if (s.edge === 'a0') index.push(b, b + 2, b + 1, b, b + 3, b + 2);
    else index.push(b, b + 1, b + 2, b, b + 2, b + 3);
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setAttribute('aWedge', new THREE.Float32BufferAttribute(wedge, 1));
  geometry.setIndex(index);
  geometry.computeBoundingSphere();

  const map = look.textures.meander!.clone();
  map.name = 'l2-meander-border:meander';
  map.needsUpdate = true;
  const light = new Array<number>(MAX_WEDGES).fill(0);
  const uniforms = {
    uMap: { value: map },
    uGold: { value: new THREE.Color() },
    uGlowLevel: { value: look.emissive.glow },
    uReveal: { value: 1 },
    uLight: { value: light },
  };
  const material = new THREE.ShaderMaterial({
    name: 'meander-border', uniforms, vertexShader, fragmentShader,
    transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'meander-border:strips';
  mesh.renderOrder = 2;
  mesh.layers.set(look.layers.base);
  const group = new THREE.Group();
  group.name = 'l2-meander-border';
  group.add(mesh);
  // read-only, for a test hook: each wedge's strip light now (1 focused, -1 dimmed)
  group.userData.state = () => Object.fromEntries(ids.map((id, k) => [id, light[k]!]));

  const setTheme = (theme: Theme) => void uniforms.uGold.value.copy(look.colour(theme, 'meanderGold'));
  setTheme(props.theme);

  return {
    group,
    update(dt: number, state: AssetState) {
      uniforms.uReveal.value = Math.max(0, Math.min(1, (((state as AssetState & { reveal?: number }).reveal ?? 1) - 0.35) / 0.65));
      ids.forEach((id, k) => {
        const mode = wedgeLook(id, state, ids);
        const target = mode === 'focused' ? 1 : mode === 'hover' ? 0.35 : mode === 'dimmed' ? -1 : 0;
        light[k] = approach(light[k]!, target, dt, SETTLE_S, state.reduced);
      });
    },
    setTheme,
    dispose() {
      group.remove(mesh);
      geometry.dispose();
      material.dispose();
      map.dispose();
    },
  };
};
