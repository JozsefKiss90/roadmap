/**
 * L3.2 orbit-halos: the existing two dotted orbits beyond the disc, like a projector's base rings:
 * 360 dots at r = 492 and 150 at r = 540 (layout units), both on the plane at y = 0. They are faint
 * instrument dots in the structure's lavender (redesign spec D14: cyberLavender, alpha 0.4). The
 * dots creep slowly along their orbits, the inner one clockwise and the outer one against it, and a
 * few of them (3 %) sparkle. Under reduced motion the creep and the sparkle hold still; the low tier
 * drops the sparkle. Its numbers are in src/look/assets/l3-orbit-halos.ts.
 *
 * One draw call: one Points object. The positions on the CPU are the dots at rest (so the plane and
 * the radii can be measured); the creep turns them in the vertex shader by the `uCreep` uniform.
 */
import * as THREE from 'three';
import type { AssetFactory, AssetProps, AssetState, Theme } from '../../contract.ts';
import { hash, polar, RADII } from '../../layout/index.ts';
import own from '../../look/assets/l3-orbit-halos.ts';
import { valueOf } from '../../look/index.ts';
import type { LookAuthor } from '../../look/index.ts';

/** Dots per orbit, as the original prototype drew them. */
export const HALO_DOTS = [360, 150] as const;
/** The inner orbit's creep, radians per second: one turn in about ten minutes. */
export const CREEP_RATE = (Math.PI * 2) / 600;
/** The outer orbit turns the other way, at this share of the inner rate. */
const OUTER_SHARE = -0.6;
/** Where the creep wraps without a jump: five inner turns are three outer ones. */
const CREEP_WRAP = Math.PI * 10;
const { params } = own;
const OPACITY = valueOf(params.alpha);
const DOT_PX = params.dotPx.value;

const vertexShader = /* glsl */ `
  attribute float aOrbit;
  attribute float aSpark;
  uniform float uCreep;
  uniform float uOuterShare;
  uniform float uTwinkle;
  uniform float uDetail;
  uniform float uSize;
  uniform float uPixelRatio;
  uniform float uSparkFrom;
  uniform float uSparkGlow;
  uniform float uSparkSize;
  varying float vGlow;
  void main() {
    float a = uCreep * mix(1.0, uOuterShare, aOrbit);
    float c = cos(a), s = sin(a);
    vec3 p = vec3(c * position.x - s * position.z, position.y, s * position.x + c * position.z);
    float spark = step(uSparkFrom, aSpark) * uDetail;
    float pulse = pow(0.5 + 0.5 * sin(uTwinkle * (1.3 + 2.0 * aSpark) + aSpark * 40.0), 6.0);
    vGlow = 1.0 + spark * pulse * uSparkGlow;
    gl_PointSize = uSize * uPixelRatio * (1.0 + spark * pulse * uSparkSize);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }
`;

const fragmentShader = /* glsl */ `
  uniform vec3 uColor;
  uniform float uOpacity;
  uniform float uSparkCap;
  varying float vGlow;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    float alpha = (1.0 - smoothstep(0.18, 0.5, d)) * uOpacity * min(vGlow, uSparkCap);
    if (alpha <= 0.002) discard;
    gl_FragColor = vec4(uColor * vGlow, alpha);
    #include <colorspace_fragment>
  }
`;

export const createOrbitHalos: AssetFactory<AssetProps> = (props, look) => {
  const positions: number[] = [];
  const orbit: number[] = [];
  const spark: number[] = [];
  RADII.halos.forEach((r, k) => {
    const n = HALO_DOTS[k]!;
    for (let i = 0; i < n; i++) {
      positions.push(...polar((i / n) * Math.PI * 2, r, 0));
      orbit.push(k);
      spark.push(hash(`halo:${k}:${i}`));
    }
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('aOrbit', new THREE.Float32BufferAttribute(orbit, 1));
  geometry.setAttribute('aSpark', new THREE.Float32BufferAttribute(spark, 1));
  const uniforms = {
    uColor: { value: new THREE.Color() },
    uOpacity: { value: 1 },
    uCreep: { value: 0 },
    uOuterShare: { value: OUTER_SHARE },
    uTwinkle: { value: 0 },
    uDetail: { value: 1 },
    uSize: { value: DOT_PX },
    uPixelRatio: { value: 1 },
    // a dot sparkles when its seeded hash is at or above this: the top 3 % of them (6 % in v1)
    uSparkFrom: { value: 1 - valueOf(params.sparkleShare) },
    uSparkGlow: { value: valueOf(params.sparkleGlow) },
    uSparkSize: { value: params.sparkleSize.value },
    uSparkCap: { value: params.sparkleAlphaCap.value },
  };
  const material = new THREE.ShaderMaterial({
    name: 'orbit-halos',
    uniforms,
    vertexShader,
    fragmentShader,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
  });
  const points = new THREE.Points(geometry, material);
  points.name = 'orbit-halos:dots';
  points.layers.set(look.layers.base);
  points.onBeforeRender = (renderer) => {
    uniforms.uPixelRatio.value = renderer.getPixelRatio();
  };
  const group = new THREE.Group();
  group.name = 'l3-orbit-halos';
  group.add(points);

  let theme = props.theme;
  const setTheme = (next: Theme) => {
    theme = next;
    uniforms.uColor.value.copy(look.colour(next, own.colours.dot));
    uniforms.uOpacity.value = OPACITY;
  };
  setTheme(props.theme);
  // what three.js and the hooks read of the material: the dots' alpha (the shader draws with uOpacity)
  material.opacity = OPACITY;

  // The look report. The brightest mark is a sparkling dot at its peak wherever the sparkle is drawn
  // (the high tier): under reduced motion the sparkle holds still where it stands, and some of the
  // sparkling dots stand at or near their peak, so it is not a passing moment. On the low tier there is
  // no sparkle and the brightest mark is a dot at rest.
  const rest = { role: 'dot', colour: own.colours.dot, emission: 1, alpha: OPACITY };
  const sparkle = { role: 'sparkling dot', colour: own.colours.dot, emission: 1 + valueOf(params.sparkleGlow), alpha: Math.min(1, OPACITY * params.sparkleAlphaCap.value) };
  look.report.attach(group, (): LookAuthor => ({
    family: own.family,
    theme,
    colours: own.colours,
    peak: uniforms.uDetail.value > 0 ? sparkle : rest,
    states: { rest, sparkle },
    facts: {
      dots: positions.length / 3,
      dotPx: DOT_PX,
      sparkleShare: valueOf(params.sparkleShare),
      sparkling: spark.filter((each) => each >= uniforms.uSparkFrom.value).length,
    },
  }));

  return {
    group,
    update(dt: number, state: AssetState) {
      uniforms.uDetail.value = state.tier === 'low' ? 0 : 1;
      if (state.reduced) return; // the dots stand where they are, and nothing sparkles anew
      uniforms.uCreep.value = (uniforms.uCreep.value + dt * CREEP_RATE) % CREEP_WRAP;
      uniforms.uTwinkle.value = (uniforms.uTwinkle.value + dt) % 1000;
    },
    setTheme,
    dispose() {
      group.remove(points);
      geometry.dispose();
      material.dispose();
    },
  };
};
