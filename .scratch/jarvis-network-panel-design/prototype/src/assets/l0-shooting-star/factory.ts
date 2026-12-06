/**
 * L0.4 shooting-star: an ambient event, a hairline signal trace across the far sky, one draw call
 * (redesign spec D14 L0.4: a lavender head on a violet tail, where v1 was white on cyan).
 *
 * - Form: one quad stretched in the vertex shader from the streak's tail to its head, turned to face
 *   the camera, its width a fixed share of its depth (so it reads as a hairline at any distance).
 *   Bright at the head, fading to nothing along the tail, additive, on the bloom layer as well.
 * - Timing: one flight of about a second, every 20 to 40 seconds at random (seeded). Each flight
 *   starts below the horizon, where the panel's camera looks past the disc, and falls slantwise.
 * - Forced (`forced: true`, the asset prototype's state): flights run back to back, the first one
 *   already half way, so a capture always shows a streak. The meta prototype never forces it.
 * - Reduced motion: off. Tier: the same on both.
 *
 * Colours come only from the shared look, and its numbers from src/look/assets/l0-shooting-star.ts.
 */
import * as THREE from 'three';
import type { AssetFactory, AssetProps, AssetState, Theme } from '../../contract.ts';
import { attachLook, emissionOf } from '../../look/index.ts';
import type { LookAuthor } from '../../look/index.ts';
import own from '../../look/assets/l0-shooting-star.ts';

export interface ShootingStarProps extends AssetProps {
  /** Run flights back to back, starting mid-flight (for the asset prototype and its captures). */
  forced?: boolean;
  /** How far out the streak flies; inside the void backdrop (radius 90). */
  distance?: number;
}

/** Seconds between the starts of two flights, at random in this range (the spec: 20 to 40 s). */
export const GAP_S = [own.params.gapFromS.value, own.params.gapToS.value] as const;
const FLIGHT_S = own.params.flightS.value;
/** How far the head travels in one flight, and the tail's full length, in world units. */
const TRAVEL = 26;
const TAIL = 15;
/** Where a flight starts: degrees of azimuth either side of -z, and the elevation band. */
const AMBIENT = { azimuth: 70, elevation: [-44, -12] as const };
const FORCED = { azimuth: 16, elevation: [-38, -24] as const };
/** The streak's half width as a share of its depth. */
const WIDTH = own.params.halfWidth.value;

/** A small seeded random source (mulberry32). */
function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const vertexShader = /* glsl */ `
  uniform vec3 uHead;
  uniform vec3 uTail;
  uniform float uWidth;
  attribute float aEnd;
  attribute float aSide;
  varying float vAlong;
  varying float vSide;
  void main() {
    vec4 head = modelViewMatrix * vec4(uHead, 1.0);
    vec4 tail = modelViewMatrix * vec4(uTail, 1.0);
    vec4 p = mix(tail, head, aEnd);
    vec3 axis = head.xyz - tail.xyz;
    vec3 across = cross(axis, p.xyz);
    float len = length(across);
    across = len > 1e-6 ? across / len : vec3(0.0, 1.0, 0.0);
    p.xyz += across * aSide * uWidth * -p.z * mix(0.3, 1.0, aEnd);
    gl_Position = projectionMatrix * p;
    vAlong = aEnd;
    vSide = aSide;
  }
`;

const fragmentShader = /* glsl */ `
  uniform vec3 uTrail;
  uniform vec3 uHot;
  uniform float uFade;
  uniform float uGlow;
  varying float vAlong;
  varying float vSide;
  void main() {
    float core = pow(max(1.0 - vSide * vSide, 0.0), 1.5);
    float along = pow(vAlong, 1.7);
    float a = core * along * uFade;
    if (a < 0.003) discard;
    vec3 c = mix(uTrail, uHot, pow(vAlong, 8.0) * core) * uGlow;
    gl_FragColor = vec4(c, a);
    #include <colorspace_fragment>
  }
`;

interface Flight {
  start: THREE.Vector3;
  direction: THREE.Vector3;
}

export const createShootingStar: AssetFactory<ShootingStarProps> = (props, look) => {
  const random = seeded(props.seed ?? 4048);
  const distance = props.distance ?? 64;
  const forced = props.forced === true;
  const band = forced ? FORCED : AMBIENT;

  const geometry = new THREE.BufferGeometry();
  // tail-left, tail-right, head-left, head-right; positions are placed by the shader
  geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(12), 3));
  geometry.setAttribute('aEnd', new THREE.BufferAttribute(new Float32Array([0, 0, 1, 1]), 1));
  geometry.setAttribute('aSide', new THREE.BufferAttribute(new Float32Array([-1, 1, -1, 1]), 1));
  geometry.setIndex([0, 1, 2, 2, 1, 3]);
  const uniforms = {
    uHead: { value: new THREE.Vector3() },
    uTail: { value: new THREE.Vector3() },
    uWidth: { value: WIDTH },
    uTrail: { value: new THREE.Color() },
    uHot: { value: new THREE.Color() },
    uFade: { value: 0 },
    uGlow: { value: emissionOf(own.params.emission) },
  };
  const material = new THREE.ShaderMaterial({
    name: 'shooting-star',
    uniforms,
    vertexShader,
    fragmentShader,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'shooting-star:streak';
  mesh.frustumCulled = false;
  mesh.renderOrder = -890;
  mesh.layers.set(look.layers.base);
  mesh.layers.enable(look.layers.bloom);
  mesh.visible = false;
  const group = new THREE.Group();
  group.name = 'l0-shooting-star';
  group.add(mesh);
  group.userData.flight = 0;

  const newFlight = (): Flight => {
    const a = THREE.MathUtils.degToRad((random() * 2 - 1) * band.azimuth);
    const e = THREE.MathUtils.degToRad(band.elevation[0] + random() * (band.elevation[1] - band.elevation[0]));
    const start = new THREE.Vector3(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)).multiplyScalar(distance);
    // slantwise down across the sky: along the sky's east-west, tipped down by 20 to 55 degrees
    const out = start.clone().normalize();
    const east = new THREE.Vector3(0, 1, 0).cross(out).normalize();
    const north = out.clone().cross(east).normalize();
    const tip = THREE.MathUtils.degToRad(20 + random() * 35);
    const side = random() < 0.5 ? -1 : 1;
    const direction = east.multiplyScalar(side * Math.cos(tip)).addScaledVector(north, -Math.sin(tip)).normalize();
    return { start, direction };
  };
  const gap = () => GAP_S[0] + random() * (GAP_S[1] - GAP_S[0]);

  let flight: Flight | null = null;
  /** Seconds into the current flight, or (between flights) seconds until the next. */
  let clock = forced ? FLIGHT_S * 0.5 : 0;
  let wait = forced ? 0 : gap();
  if (forced) {
    flight = newFlight();
    group.userData.flight = 1;
  }

  const place = () => {
    if (!flight) return;
    const p = Math.min(1, clock / FLIGHT_S);
    const eased = 1 - Math.pow(1 - p, 1.6);
    uniforms.uHead.value.copy(flight.start).addScaledVector(flight.direction, TRAVEL * eased);
    uniforms.uTail.value.copy(uniforms.uHead.value).addScaledVector(flight.direction, -TAIL * Math.min(1, p * 4));
    uniforms.uFade.value = Math.min(1, p / 0.08) * (1 - THREE.MathUtils.smoothstep(p, 0.65, 1));
  };
  place();

  let theme: Theme = props.theme;
  const setTheme = (next: Theme) => {
    theme = next;
    uniforms.uTrail.value.copy(look.colour(theme, own.colours.tail));
    uniforms.uHot.value.copy(look.colour(theme, own.colours.head));
  };
  setTheme(props.theme);

  // The brightest point of a flight: the head, on the streak's axis, at the flight's full fade.
  attachLook(group, (): LookAuthor => ({
    family: 'M06',
    theme,
    colours: own.colours,
    peak: { role: 'the head of the streak, mid flight', colour: own.colours.head, emission: uniforms.uGlow.value, alpha: 1 },
    facts: { flying: mesh.visible, flightS: FLIGHT_S, gapFromS: GAP_S[0], gapToS: GAP_S[1], halfWidth: WIDTH },
    passes: { 'shooting-star:streak': { opacity: 1 } },
  }));

  return {
    group,
    update(dt: number, state: AssetState) {
      if (state.reduced) {
        mesh.visible = false;
        return;
      }
      if (flight) {
        clock += dt;
        if (clock >= FLIGHT_S) {
          // the flight is over: the next one waits its gap (from this flight's start), or, forced, starts now
          const over = clock - FLIGHT_S;
          flight = null;
          clock = 0;
          wait = forced ? -over : Math.max(0, gap() - FLIGHT_S) - over;
        }
      } else wait -= dt;
      if (!flight && wait <= 0) {
        flight = newFlight();
        clock = -wait;
        group.userData.flight += 1;
      }
      mesh.visible = flight !== null;
      place();
    },
    setTheme,
    dispose() {
      group.remove(mesh);
      geometry.dispose();
      material.dispose();
    },
  };
};
