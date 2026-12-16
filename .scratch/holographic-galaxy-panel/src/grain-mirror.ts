/**
 * The tiles drawn as light grains (tile-grains.ts): one THREE.Points that stands in for a voxel set's
 * instanced mesh, and one for an outline's segments.
 *
 * A tile mirror is the mesh's child and shares its layers. The mesh keeps everything it does today (its
 * instance matrices, its colours, the factory's states and theme, its bloom source swap, the hooks that
 * read it back); only its own material is no longer drawn. Each render the mirror reads what the mesh
 * holds now: when the instance matrices change it moves its grains, when the screen colours change it
 * recolours them, and while the bloom source pass has swapped the mesh's colours for their source colours
 * it draws in those. So the grains follow every state the tiles had, with no change to the factories.
 *
 * Every grain is additive with no depth write (on the light scene's paper it multiplies instead, at the
 * look's light.particleDensity: scene-paint.ts), in its tile's colour on a seeded deep-to-bright ramp
 * (no hot step: the owner's "no white dots"), shimmering at its own phase, the edge cohort beating on
 * the shared pulse's shape at the ring's own, slower rate (`grains.beatHz`); a band of light may travel round the disc. Under reduced motion none of it moves.
 */
import * as THREE from 'three';
import { beatAt, PULSE, PULSE_HZ } from './pulse.ts';
import { paintInScene } from './scene-paint.ts';
import { segmentGrains, tileGrains, type TileGrainLook } from './tile-grains.ts';

const vertexShader = /* glsl */ `
  attribute vec3 aColor, aBloom;
  attribute float aSeed, aScale, aEdge, aAlpha;
  uniform float uSource, uTime, uMotion, uBeat, uShimmer, uRate, uPulse;
  uniform float uSize, uPxPerUnit, uPixelRatio, uMinPx, uMaxPx;
  uniform vec3 uBand;   // gain, speed (turns/s), width (share of a turn)
  varying vec3 vColour;
  varying float vAlpha, vSeed;
  void main() {
    vColour = uSource > 0.5 ? aBloom : aColor;
    vSeed = aSeed;
    vAlpha = aAlpha * (1.0 + uShimmer * sin(uTime * uRate + aSeed * 6.2831853) * uMotion) * (1.0 + uPulse * uBeat * aEdge);
    vec4 world = modelMatrix * vec4(position, 1.0);
    if (uBand.x > 0.0 && uMotion > 0.0) {
      float ph = fract(atan(world.z, world.x) / 6.2831853 - uTime * uBand.y);
      vAlpha *= 1.0 + uBand.x * smoothstep(0.0, uBand.z * 0.5, ph) * (1.0 - smoothstep(uBand.z * 0.5, uBand.z, ph));
    }
    vec4 mv = viewMatrix * world;
    gl_PointSize = clamp(uSize * aScale * uPxPerUnit / max(-mv.z, 1e-3), uMinPx, uMaxPx) * uPixelRatio;
    gl_Position = projectionMatrix * mv;
  }
`;

const fragmentShader = /* glsl */ `
  uniform float uEmission, uSource;
  varying vec3 vColour;
  varying float vAlpha, vSeed;
  void main() {
    float d = length(gl_PointCoord - vec2(0.5));
    if (d > 0.5) discard;
    // L3.5's ramp in the tile's own hue: deep to bright by seed; the bloom source's colours carry their own emission
    vec3 colour = vColour * mix(0.55, 1.35, smoothstep(0.2, 0.95, vSeed)) * (uSource > 0.5 ? 1.0 : uEmission);
    gl_FragColor = vec4(colour, vAlpha * exp(-d * d * 10.0));
    #include <colorspace_fragment>
  }
`;

function grainMaterial(name: string, look: TileGrainLook): { material: THREE.ShaderMaterial; release(): void } {
  const material = new THREE.ShaderMaterial({
    name,
    uniforms: {
      uSource: { value: 0 }, uTime: PULSE.uTime, uMotion: PULSE.uMotion, uBeat: { value: 0 }, uBeatHz: { value: look.beatHz.value },
      uShimmer: { value: look.shimmer.value }, uRate: { value: look.rate.value }, uPulse: { value: look.pulse.value },
      uSize: { value: look.points.sizeWorld.value }, uPxPerUnit: { value: 500 }, uPixelRatio: { value: 1 },
      uMinPx: { value: look.points.minPx.value }, uMaxPx: { value: look.points.maxPx.value },
      uBand: { value: new THREE.Vector3(look.band.gain.value, look.band.speed.value, look.band.width.value) },
      uEmission: { value: look.emission.value },
    },
    vertexShader, fragmentShader,
    transparent: true, depthTest: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
  });
  return { material, release: paintInScene(material, look.light.particleDensity.value) };
}

const viewport = new THREE.Vector2();
/** Each render: the grains' size on screen, as the crystal's (px per world unit at unit depth, the pixel ratio), and their beat. */
function measure(material: THREE.ShaderMaterial, renderer: THREE.WebGLRenderer, camera: THREE.Camera) {
  // the ring's own beat: the shared pulse's shape at the look's slower rate; 0 under reduced motion
  const u = material.uniforms;
  u.uBeat!.value = PULSE.uMotion.value ? beatAt((PULSE.uTime.value as number) * (u.uBeatHz!.value as number) / PULSE_HZ) : 0;
  renderer.getSize(viewport);
  material.uniforms.uPixelRatio!.value = renderer.getPixelRatio();
  material.uniforms.uPxPerUnit!.value = (camera.projectionMatrix.elements[5] ?? 1) * viewport.y * 0.5;
}

const attribute = (geometry: THREE.BufferGeometry, name: string, data: Float32Array, itemSize: number) => {
  const a = new THREE.BufferAttribute(data, itemSize);
  geometry.setAttribute(name, a);
  return a;
};

/** Draws a voxel set's tiles as grains: the mirror, added to the mesh, which no longer draws its own material. */
export function mirrorTiles(mesh: THREE.InstancedMesh, look: TileGrainLook): { points: THREE.Points; dispose(): void } {
  const counts = { edge: look.count.edge.value, fill: look.count.fill.value }, per = counts.edge + counts.fill;
  const capacity = mesh.instanceMatrix.count, n = capacity * per;
  const geometry = new THREE.BufferGeometry();
  const position = attribute(geometry, 'position', new Float32Array(n * 3), 3);
  const colour = attribute(geometry, 'aColor', new Float32Array(n * 3), 3);
  const bloom = attribute(geometry, 'aBloom', new Float32Array(n * 3), 3);
  const local = new Float32Array(n * 2), seed = new Float32Array(n), scale = new Float32Array(n), edge = new Float32Array(n), alpha = new Float32Array(n);
  const radial = new Float32Array(n), up = new Float32Array(n);
  const volume = { across: look.volume.across.value, up: look.volume.up.value };
  for (let i = 0; i < capacity; i += 1) {
    const g = tileGrains(`${mesh.name}:${i}`, counts, look.jitter.value, volume);
    local.set(g.local, i * per * 2);
    radial.set(g.radial, i * per);
    up.set(g.up, i * per);
    seed.set(g.seed, i * per);
    scale.set(g.scale, i * per);
    edge.set(g.edge, i * per);
    g.edge.forEach((e, k) => { alpha[i * per + k] = e ? look.alpha.edge.value : look.alpha.fill.value; });
  }
  attribute(geometry, 'aSeed', seed, 1);
  attribute(geometry, 'aScale', scale, 1);
  attribute(geometry, 'aEdge', edge, 1);
  const alphaAttribute = attribute(geometry, 'aAlpha', alpha, 1);
  const { material, release } = grainMaterial(`${mesh.name}:grains`, look);
  const points = new THREE.Points(geometry, material);
  points.name = `${mesh.name}:grains`;
  points.frustumCulled = false;
  points.userData.kit = 'particles';
  // the mesh's layers, by reference: the bloom layer the factory enables is the mirror's too
  points.layers = mesh.layers;
  (mesh.material as THREE.Material).visible = false;
  mesh.add(points);

  // the tiles a factory marks lit (mesh.userData.grainLit, 1 or 0 per instance, read at the first render):
  // with the look's `plain` branch, the others are dimmer (plain.alpha) and glow less (plain.bloom)
  const plain = 'plain' in look ? { alpha: look.plain.alpha.value, bloom: look.plain.bloom.value } : null;
  const bloomGain = new Float32Array(capacity).fill(1);
  let litRead = false;
  const readLit = () => {
    litRead = true;
    const lit = mesh.userData.grainLit as ArrayLike<number> | undefined;
    if (!plain || !lit) return;
    for (let i = 0; i < capacity; i += 1) {
      if (lit[i]) continue;
      bloomGain[i] = plain.bloom;
      for (let k = 0; k < per; k += 1) alpha[i * per + k] *= plain.alpha;
    }
    alphaAttribute.needsUpdate = true;
  };
  let matrixVersion = -1;
  const screen = mesh.instanceColor;
  const seen = new WeakMap<THREE.BufferAttribute, number>();
  const copy = (from: THREE.BufferAttribute, to: THREE.BufferAttribute) => {
    if (seen.get(from) === from.version) return;
    seen.set(from, from.version);
    const gain = to === bloom ? bloomGain : null;
    for (let i = 0; i < capacity; i += 1) {
      const g = gain ? gain[i]! : 1;
      for (let k = 0; k < per; k += 1) for (let c = 0; c < 3; c += 1) to.array[(i * per + k) * 3 + c] = from.array[i * 3 + c]! * g;
    }
    to.needsUpdate = true;
  };
  points.onBeforeRender = (renderer, _scene, camera) => {
    measure(material, renderer, camera);
    if (!litRead) readLit();
    if (mesh.instanceMatrix.version !== matrixVersion) {
      matrixVersion = mesh.instanceMatrix.version;
      const e = mesh.instanceMatrix.array;
      for (let i = 0; i < capacity; i += 1) {
        const m = i * 16;
        // the tile's width (its x column), for the volume's rise, which the tile's flat y scale must not squash
        const width = Math.hypot(e[m]!, e[m + 1]!, e[m + 2]!);
        for (let k = 0; k < per; k += 1) {
          // on the unit cube's top face, in the mesh's space; then out across the ring (the local z, the
          // tile's radial axis, in tile widths) and up off the top (the ring's derby volume)
          const g = i * per + k, x = local[g * 2]!, y = 0.5, z = local[g * 2 + 1]! + radial[g]!;
          position.setXYZ(g,
            e[m]! * x + e[m + 4]! * y + e[m + 8]! * z + e[m + 12]!,
            e[m + 1]! * x + e[m + 5]! * y + e[m + 9]! * z + e[m + 13]! + up[g]! * width,
            e[m + 2]! * x + e[m + 6]! * y + e[m + 10]! * z + e[m + 14]!);
        }
      }
      position.needsUpdate = true;
    }
    const now = mesh.instanceColor;
    material.uniforms.uSource!.value = now && now !== screen ? 1 : 0;
    if (now) copy(now, now === screen ? colour : bloom);
    geometry.setDrawRange(0, mesh.count * per);
  };
  return { points, dispose() { release(); mesh.remove(points); geometry.dispose(); material.dispose(); } };
}

/** An outline's segments drawn as grains, each segment with its own alpha (`setAlpha`), in one colour. */
export function segmentPoints(name: string, segments: readonly number[], look: TileGrainLook, perEdge: number, jitter: number) {
  const g = segmentGrains(name, segments, perEdge, jitter), n = g.seed.length;
  const geometry = new THREE.BufferGeometry();
  attribute(geometry, 'position', g.positions, 3);
  const colour = attribute(geometry, 'aColor', new Float32Array(n * 3), 3);
  attribute(geometry, 'aBloom', new Float32Array(n * 3), 3);
  attribute(geometry, 'aSeed', g.seed, 1);
  attribute(geometry, 'aScale', g.scale, 1);
  attribute(geometry, 'aEdge', new Float32Array(n).fill(1), 1);
  const alpha = attribute(geometry, 'aAlpha', new Float32Array(n), 1);
  const { material, release } = grainMaterial(`${name}:grains`, look);
  const points = new THREE.Points(geometry, material);
  points.name = `${name}:grains`;
  points.frustumCulled = false;
  points.userData.kit = 'particles';
  points.onBeforeRender = (renderer, _scene, camera) => measure(material, renderer, camera);
  return {
    points,
    /** Every grain in this colour times emission. */
    setColour(c: THREE.Color, emission: number) {
      for (let i = 0; i < n; i += 1) colour.setXYZ(i, c.r * emission, c.g * emission, c.b * emission);
      colour.needsUpdate = true;
    },
    /** The alpha of segments [first, first + count). */
    setAlpha(first: number, count: number, value: number) {
      for (let i = first * perEdge; i < (first + count) * perEdge; i += 1) alpha.setX(i, value);
      alpha.needsUpdate = true;
    },
    dispose() { release(); geometry.dispose(); material.dispose(); },
  };
}
