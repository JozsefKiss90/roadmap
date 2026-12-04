/**
 * The L7 cross-references' shared drawing: an arc rising over the disc between two world points
 * (galaxy.js arc(), kept outside the reserved centre), and many such arcs as one flat ribbon mesh with
 * one laser shader, so each L7 asset draws a set of arcs in one call. Pure three.js, no DOM.
 *
 * Each ribbon vertex carries: aT (0 at the arc's start, 1 at its end), aSide (-1 to 1 across the
 * ribbon), aSeed (per arc, so pulses do not march in step) and aLit (0 or 1, per arc: brightened).
 * The shader draws a soft-edged neon core; it can add travelling pulses (uPulse) or a slow flow
 * (uFlow), both driven by uTime, both off under reduced motion (the factory sets them to zero).
 */
import * as THREE from 'three';
import { CENTRE_RADIUS_WORLD, type Vec3 } from '../../layout/index.ts';

/** How high an arc rises over its chord's midpoint: base + gain × chord length (galaxy.js: 0.12 + d × 0.22). */
export interface Rise { base: number; gain: number }
export const SERVE_RISE: Rise = { base: 0.12, gain: 0.22 };

/** Clearance (world units) kept between any arc and the reserved centre, besides half the ribbon width. */
export const CENTRE_CLEAR = 0.05;

/** The points of an arc rising from a to b (a quadratic Bézier through the raised midpoint), none inside the centre. */
export function arcPath(a: Vec3, b: Vec3, options: { steps?: number; rise?: Rise; halfWidth?: number } = {}): THREE.Vector3[] {
  const { steps = 14, rise = SERVE_RISE, halfWidth = 0 } = options;
  const pa = new THREE.Vector3(...a), pb = new THREE.Vector3(...b);
  const d = pa.distanceTo(pb), mid = pa.clone().add(pb).multiplyScalar(0.5);
  mid.y += rise.base + d * rise.gain;
  const keep = CENTRE_RADIUS_WORLD + CENTRE_CLEAR + halfWidth;
  return new THREE.QuadraticBezierCurve3(pa, mid, pb).getPoints(steps).map((p) => {
    const planar = Math.hypot(p.x, p.z);
    if (planar >= keep) return p;
    if (planar < 1e-6) return new THREE.Vector3(keep, p.y, 0);
    return new THREE.Vector3((p.x / planar) * keep, p.y, (p.z / planar) * keep);
  });
}

/** One arc to draw: its points, its full width (world units), and whether it is brightened. */
export interface Strand { points: THREE.Vector3[]; width: number; lit?: boolean; seed?: number }

/**
 * Every strand as one flat ribbon geometry. Each ribbon lies across its arc horizontally (its side
 * is the chord's horizontal normal), so from the panel's camera, looking down on the disc, it reads
 * as a band of the given width.
 */
export function ribbonGeometry(strands: readonly Strand[]): THREE.BufferGeometry {
  const pos: number[] = [], t: number[] = [], side: number[] = [], seed: number[] = [], lit: number[] = [], index: number[] = [];
  const vertices: number[] = [];
  const along = new THREE.Vector3(), across = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  strands.forEach((s, k) => {
    const pts = s.points, n = pts.length;
    vertices.push(n < 2 ? 0 : n * 2);
    if (n < 2) return;
    along.subVectors(pts[n - 1]!, pts[0]!).setY(0);
    if (along.lengthSq() < 1e-12) along.set(1, 0, 0);
    across.crossVectors(along, up).normalize().multiplyScalar(s.width / 2);
    const base = pos.length / 3;
    const sd = s.seed ?? ((k * 0.618034) % 1);
    for (let i = 0; i < n; i++) {
      const p = pts[i]!;
      for (const sign of [-1, 1]) {
        pos.push(p.x + across.x * sign, p.y, p.z + across.z * sign);
        t.push(i / (n - 1));
        side.push(sign);
        seed.push(sd);
        lit.push(s.lit ? 1 : 0);
      }
    }
    for (let i = 0; i < n - 1; i++) {
      const q = base + i * 2;
      index.push(q, q + 1, q + 3, q, q + 3, q + 2);
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aT', new THREE.Float32BufferAttribute(t, 1));
  g.setAttribute('aSide', new THREE.Float32BufferAttribute(side, 1));
  g.setAttribute('aSeed', new THREE.Float32BufferAttribute(seed, 1));
  g.setAttribute('aLit', new THREE.Float32BufferAttribute(lit, 1));
  g.setIndex(index);
  g.computeBoundingSphere();
  g.userData.vertices = vertices;
  return g;
}

const vertexShader = /* glsl */ `
  attribute float aT;
  attribute float aSide;
  attribute float aSeed;
  attribute float aLit;
  varying float vT;
  varying float vSide;
  varying float vSeed;
  varying float vLit;
  void main() {
    vT = aT;
    vSide = aSide;
    vSeed = aSeed;
    vLit = aLit;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const fragmentShader = /* glsl */ `
  uniform vec3 uColour;
  uniform float uLevel;      // brightness of an arc at rest
  uniform float uLitLevel;   // brightness of a brightened arc
  uniform float uAlpha;      // opacity of an arc at rest
  uniform float uLitAlpha;   // opacity of a brightened arc
  uniform float uSoft;       // how soft the edges are (higher is a thinner core)
  uniform float uTime;
  uniform float uPulse;      // travelling pulses: 0 off
  uniform float uFlow;       // slow flow: 0 off
  uniform float uGrow;       // how far along its arc each strand is drawn (0 to 1)
  varying float vT;
  varying float vSide;
  varying float vSeed;
  varying float vLit;
  void main() {
    if (vT > uGrow) discard;
    float across = pow(max(1.0 - abs(vSide), 0.0), uSoft);
    float ends = smoothstep(0.0, 0.04, vT) * smoothstep(1.0, 0.96, vT);
    float head = fract(vT * 1.5 - uTime * 0.6 + vSeed);
    float pulse = uPulse * smoothstep(0.82, 0.97, head) * (1.0 - smoothstep(0.97, 1.0, head));
    float flow = uFlow * 0.35 * (0.5 + 0.5 * sin((vT * 9.0 - uTime * 0.8 + vSeed * 6.2831853)));
    float level = mix(uLevel, uLitLevel, vLit) * (1.0 + flow + 2.5 * pulse);
    float a = mix(uAlpha, uLitAlpha, vLit) * across * ends * (1.0 + flow + pulse);
    if (a <= 0.002) discard;
    gl_FragColor = vec4(uColour * level, a);
    #include <colorspace_fragment>
  }
`;

export interface RibbonLook {
  level: number;
  litLevel?: number;
  alpha: number;
  litAlpha?: number;
  soft?: number;
}

export type RibbonUniforms = {
  uColour: { value: THREE.Color };
  uLevel: { value: number };
  uLitLevel: { value: number };
  uAlpha: { value: number };
  uLitAlpha: { value: number };
  uSoft: { value: number };
  uTime: { value: number };
  uPulse: { value: number };
  uFlow: { value: number };
  uGrow: { value: number };
};

/** The laser ribbon material: additive, no depth write, on whatever layers the caller enables. */
export function ribbonMaterial(name: string, look: RibbonLook): THREE.ShaderMaterial & { uniforms: RibbonUniforms } {
  const uniforms: RibbonUniforms = {
    uColour: { value: new THREE.Color() },
    uLevel: { value: look.level },
    uLitLevel: { value: look.litLevel ?? look.level },
    uAlpha: { value: look.alpha },
    uLitAlpha: { value: look.litAlpha ?? look.alpha },
    uSoft: { value: look.soft ?? 1.5 },
    uTime: { value: 0 },
    uPulse: { value: 0 },
    uFlow: { value: 0 },
    uGrow: { value: 1 },
  };
  return new THREE.ShaderMaterial({
    name, uniforms, vertexShader, fragmentShader,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false,
  }) as THREE.ShaderMaterial & { uniforms: RibbonUniforms };
}

/**
 * A ribbon mesh whose strands can be replaced: `set(strands)` swaps in a new geometry and frees the
 * old one, so renderer.info stays balanced; an empty set hides the mesh (no draw call).
 */
export function ribbonMesh(name: string, material: THREE.ShaderMaterial, bloomLayer: number) {
  let geometry = ribbonGeometry([]);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = name;
  mesh.frustumCulled = false;
  mesh.visible = false;
  mesh.layers.enable(bloomLayer);
  return {
    mesh,
    set(strands: readonly Strand[]) {
      geometry.dispose();
      geometry = ribbonGeometry(strands);
      mesh.geometry = geometry;
      mesh.visible = strands.length > 0;
    },
    /** Marks strands brightened without rebuilding: one flag per strand, in the order they were set. */
    light(flags: readonly boolean[]) {
      const lit = geometry.getAttribute('aLit') as THREE.BufferAttribute;
      const per = geometry.userData.vertices as number[];
      let i = 0;
      per.forEach((count, k) => { for (let j = 0; j < count; j++, i++) lit.setX(i, flags[k] ? 1 : 0); });
      lit.needsUpdate = true;
    },
    dispose() {
      geometry.dispose();
    },
  };
}

/** Eases `from` toward `to` at `rate` per second; jumps there at once when `instant`. */
export function approach(from: number, to: number, dt: number, rate: number, instant: boolean): number {
  if (instant) return to;
  const step = dt * rate;
  return from < to ? Math.min(to, from + step) : Math.max(to, from - step);
}
