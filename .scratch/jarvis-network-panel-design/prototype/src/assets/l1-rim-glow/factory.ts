/**
 * L1.4 rim-glow: the edge of the galaxy. One flat glowing band on the plane (y = 0) just beyond the
 * plates and the cluster cartouches (arc.ts, RIM_BAND), one draw call, low alpha, additive. Its
 * colour runs magenta to cyan round the ring and the gradient travels slowly (a full turn of hue in
 * 60 seconds). Hovering a tier tints that tier's arc of the band toward the sigils' neon gold and
 * lifts it; the tint eases in and out, or is instant under reduced motion, where the hue holds still.
 *
 * `group.userData.probe()` reports which arc is tinted now (its tier id, once the tint is past
 * half), the arc's angles, and the tint's strength. The meta prototype's test hook reads it.
 */
import * as THREE from 'three';
import type { AssetFactory, AssetProps, AssetState, Theme } from '../../contract.ts';
import { S } from '../../layout/index.ts';
import { RIM_BAND, hoveredArc, type RimArc } from './arc.ts';

export interface RimGlowProps extends AssetProps {
  /** The layout maths' wedges: a hovered tier's wedge is the arc the band tints. */
  wedges: readonly { id: string; a0: number; a1: number; notes?: boolean }[];
}

const HUE_PERIOD_S = 60;
/** How fast the hover tint follows (per second). */
const TINT_RATE = 9;

const vertexShader = /* glsl */ `
  varying vec2 vPlane;
  void main() {
    vPlane = position.xz;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const fragmentShader = /* glsl */ `
  #define TAU 6.283185307179586
  uniform vec3 uMagenta;
  uniform vec3 uCyan;
  uniform vec3 uTint;
  uniform float uOpacity;
  uniform float uPhase;
  uniform vec2 uArc;
  uniform float uHover;
  uniform vec3 uBand; // inner, peak, outer (world units)
  varying vec2 vPlane;
  void main() {
    float r = length(vPlane);
    float a = mod(atan(vPlane.x, -vPlane.y) + TAU, TAU);
    float rise = smoothstep(uBand.x, uBand.y, r);
    float fall = exp(-(max(r - uBand.y, 0.0)) / ((uBand.z - uBand.y) * 0.28)) * (1.0 - smoothstep(uBand.z - 0.08, uBand.z, r));
    float band = rise * fall;
    vec3 col = mix(uMagenta, uCyan, 0.5 + 0.5 * sin(a * 2.0 - uPhase));
    float inArc = smoothstep(uArc.x - 0.012, uArc.x + 0.012, a) * (1.0 - smoothstep(uArc.y - 0.012, uArc.y + 0.012, a));
    float tint = inArc * uHover;
    col = mix(col, uTint * 1.35, tint);
    gl_FragColor = vec4(col, band * uOpacity * (1.0 + 0.9 * tint));
    #include <colorspace_fragment>
  }
`;

export const createRimGlow: AssetFactory<RimGlowProps> = (props, look) => {
  const geometry = new THREE.RingGeometry(RIM_BAND.inner * S, RIM_BAND.outer * S, 256, 4);
  geometry.rotateX(-Math.PI / 2);
  const uniforms = {
    uMagenta: { value: new THREE.Color() },
    uCyan: { value: new THREE.Color() },
    uTint: { value: new THREE.Color() },
    uOpacity: { value: 0.36 },
    uPhase: { value: 0 },
    uArc: { value: new THREE.Vector2(0, 0) },
    uHover: { value: 0 },
    uBand: { value: new THREE.Vector3(RIM_BAND.inner * S, RIM_BAND.peak * S, RIM_BAND.outer * S) },
  };
  const material = new THREE.ShaderMaterial({
    name: 'rim-glow',
    uniforms,
    vertexShader,
    fragmentShader,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    toneMapped: false,
    // On the plane with the sigil bezel: pushed back a hair so the bezel's engraving stays on top.
    polygonOffset: true,
    polygonOffsetFactor: 1,
    polygonOffsetUnits: 1,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'rim-glow:band';
  mesh.renderOrder = 4;
  mesh.layers.set(look.layers.base);
  mesh.layers.enable(look.layers.bloom); // an L1 glow: on the bloom layer too (L9.1, ticket 17)
  const group = new THREE.Group();
  group.name = 'l1-rim-glow';
  group.add(mesh);

  const setTheme = (theme: Theme) => {
    uniforms.uMagenta.value.copy(look.colour(theme, 'rimGlowMagenta'));
    uniforms.uCyan.value.copy(look.colour(theme, 'rimGlowCyan'));
    uniforms.uTint.value.copy(look.colour(theme, 'sigilNeon'));
    uniforms.uOpacity.value = theme === 'light' ? 0.32 : 0.36;
  };
  setTheme(props.theme);

  /** The arc tinted now (kept while the tint fades out). */
  let arc: RimArc | null = null;
  let hovered: RimArc | null = null;
  group.userData.probe = () => ({
    tinted: arc && uniforms.uHover.value > 0.5 ? arc.id : null,
    hovered: hovered?.id ?? null,
    arc: arc ? [arc.a0, arc.a1] : null,
    strength: uniforms.uHover.value,
    phase: uniforms.uPhase.value,
    band: { ...RIM_BAND },
  });

  let clock = 0;
  return {
    group,
    update(dt: number, state: AssetState) {
      hovered = hoveredArc(props.wedges, state.hover);
      if (hovered) {
        arc = hovered;
        uniforms.uArc.value.set(arc.a0, arc.a1);
      }
      const target = hovered ? 1 : 0;
      if (state.reduced) uniforms.uHover.value = target;
      else {
        uniforms.uHover.value += (target - uniforms.uHover.value) * (1 - Math.exp(-TINT_RATE * dt));
        if (Math.abs(uniforms.uHover.value - target) < 1e-3) uniforms.uHover.value = target;
        clock = (clock + dt) % HUE_PERIOD_S;
        uniforms.uPhase.value = (clock / HUE_PERIOD_S) * Math.PI * 2;
      }
    },
    setTheme,
    dispose() {
      group.remove(mesh);
      geometry.dispose();
      material.dispose();
    },
  };
};
