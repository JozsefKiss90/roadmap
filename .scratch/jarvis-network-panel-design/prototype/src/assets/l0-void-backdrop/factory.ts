/**
 * L0.1 void-backdrop: deep space behind the disc. One inverted sphere with a gradient shader:
 * near-black indigo at the poles, violet toward the horizon, a faint glow toward the galaxy's far
 * side, and a vignette away from the view axis. Its hue drifts imperceptibly (a few degrees over
 * ninety seconds); under reduced motion it holds still. The low tier drops the glow term.
 * Under the extended reveal (L9.3) it fades in first. One draw call. Colours come only from the shared look.
 */
import * as THREE from 'three';
import type { AssetFactory, AssetProps, AssetState, Theme } from '../../contract.ts';
import { voidFade, type RevealState } from '../../effects/l9-reveal-sequence/timeline.ts';

export interface VoidBackdropProps extends AssetProps {
  /** The sphere's radius in world units; it must sit inside the camera's far plane. */
  radius?: number;
}

/** The drift: at most this many radians of hue, over one period. */
const DRIFT_HUE = 0.05;
const DRIFT_PERIOD_S = 90;

const vertexShader = /* glsl */ `
  varying vec3 vDir;
  varying vec3 vWorld;
  void main() {
    vDir = normalize(position);
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorld = world.xyz;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

const fragmentShader = /* glsl */ `
  uniform vec3 uDeep;
  uniform vec3 uHorizon;
  uniform vec3 uGlow;
  uniform vec3 uVignette;
  uniform float uHue;
  uniform float uDetail;
  uniform float uReveal;
  varying vec3 vDir;
  varying vec3 vWorld;

  vec3 hueTurn(vec3 c, float a) {
    const vec3 k = vec3(0.57735);
    float ca = cos(a);
    return c * ca + cross(k, c) * sin(a) + k * dot(k, c) * (1.0 - ca);
  }

  void main() {
    vec3 dir = normalize(vDir);
    vec3 col = mix(uDeep, uHorizon, exp(-abs(dir.y) * 3.2));
    float glow = pow(max(dot(dir, normalize(vec3(0.35, 0.12, -1.0))), 0.0), 5.0);
    col = mix(col, uGlow, glow * 0.4 * uDetail);
    vec3 view = normalize(vWorld - cameraPosition);
    vec3 forward = -vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]);
    float off = 1.0 - max(dot(view, forward), 0.0);
    col = mix(col, uVignette, smoothstep(0.12, 0.55, off) * 0.6);
    gl_FragColor = vec4(max(hueTurn(col, uHue), 0.0), 1.0);
    #include <colorspace_fragment>
    // the reveal's fade-in (L9.3): premultiplied, so the page shows through the canvas until it is opaque
    gl_FragColor *= uReveal;
  }
`;

export const createVoidBackdrop: AssetFactory<VoidBackdropProps> = (props, look) => {
  const geometry = new THREE.SphereGeometry(props.radius ?? 90, 48, 24);
  const uniforms = {
    uDeep: { value: new THREE.Color() },
    uHorizon: { value: new THREE.Color() },
    uGlow: { value: new THREE.Color() },
    uVignette: { value: new THREE.Color() },
    uHue: { value: 0 },
    uDetail: { value: 1 },
    uReveal: { value: 1 },
  };
  const material = new THREE.ShaderMaterial({
    name: 'void-backdrop',
    uniforms,
    vertexShader,
    fragmentShader,
    side: THREE.BackSide,
    depthWrite: false,
    depthTest: false,
    toneMapped: false,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'void-backdrop:sphere';
  mesh.frustumCulled = false;
  mesh.renderOrder = -1000;
  mesh.layers.set(look.layers.base);
  const group = new THREE.Group();
  group.name = 'l0-void-backdrop';
  group.add(mesh);

  const setTheme = (theme: Theme) => {
    uniforms.uDeep.value.copy(look.colour(theme, 'voidDeep'));
    uniforms.uHorizon.value.copy(look.colour(theme, 'voidHorizon'));
    uniforms.uGlow.value.copy(look.colour(theme, 'voidGlow'));
    uniforms.uVignette.value.copy(look.colour(theme, 'voidVignette'));
  };
  setTheme(props.theme);

  let clock = 0;
  return {
    group,
    update(dt: number, state: AssetState) {
      uniforms.uDetail.value = state.tier === 'low' ? 0 : 1;
      uniforms.uReveal.value = voidFade(state as RevealState);
      if (state.reduced) {
        uniforms.uHue.value = 0;
        return;
      }
      clock = (clock + dt) % DRIFT_PERIOD_S;
      uniforms.uHue.value = DRIFT_HUE * Math.sin((clock / DRIFT_PERIOD_S) * Math.PI * 2);
    },
    setTheme,
    dispose() {
      group.remove(mesh);
      geometry.dispose();
      material.dispose();
    },
  };
};
