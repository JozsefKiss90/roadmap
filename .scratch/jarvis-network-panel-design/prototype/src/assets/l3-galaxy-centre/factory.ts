/**
 * L3.4 galaxy-centre, v3 (the owner's request of 2026-12-07; brief:
 * .scratch/jarvis-network-panel-design/rez-luminous-sphere-r3f-spec.md): a luminous particle sphere
 * floating over the centre, replacing v2's voxel step pyramid. The brief's React Three Fiber
 * components are ported to this prototype's contract (a vanilla factory the R3F asset page wraps):
 *
 *   particles        one Points object, a GPU-shaded sprite per particle: soft Gaussian falloff,
 *                    Fresnel-weighted alpha and size (dense and bright on the silhouette, hollow in
 *                    the middle), cyan-teal to aqua by seed, toward white on the rim; simplex noise
 *                    moves each along its normal (the halo drifts further and turns slower); faint
 *                    specks inside stand for the brief's inner core mesh, in the same draw
 *   orbital blocks   one instanced mesh of thin plates on three tilted, broken orbits
 *   reticle          a chamfered octagon and a centre × in one kit ink, white, crisp, turned toward
 *                    the camera with a little lag
 *
 * The particles are on the bloom layer; the blocks and the reticle are not, so they stay crisp. The
 * low tier hides the halo particles and the reticle's halo. Under reduced motion nothing moves.
 *
 * The mount point stays: an empty, named group at the origin with the reserved radius
 * (`userData.reservedRadius`), beside the sphere, never its parent. The meta prototype's stand-in
 * mounts the same group (`createMountPoint`). No pick target. Its numbers are in
 * src/look/assets/l3-galaxy-centre.ts.
 */
import * as THREE from 'three';
import type { AssetFactory, AssetProps, AssetState, Theme } from '../../contract.ts';
import { CENTRE_RADIUS_WORLD } from '../../layout/index.ts';
import own from '../../look/assets/l3-galaxy-centre.ts';
import type { LookAuthor } from '../../look/index.ts';
import { drawInks, Ink } from '../kit/ink.ts';
import { orbitalBlocks, reticleSegments, sphereParticles } from './sphere.ts';

/** The name of the empty group at the Galaxy Centre: the mount point. */
export const MOUNT_NAME = 'galaxy-centre-mount';

/** The empty, named mount point at the origin, with the reserved radius. */
export function createMountPoint(): THREE.Group {
  const mount = new THREE.Group();
  mount.name = MOUNT_NAME;
  mount.userData = { reservedRadius: CENTRE_RADIUS_WORLD };
  return mount;
}

/** What the sphere can be asked for besides the theme (the brief's props). */
export interface GalaxyCentreProps extends AssetProps {
  /** 0 to 1: the brief's reactive pulse (size, rim brightness), damped toward. */
  pulse?: number;
  showReticle?: boolean;
  showBlocks?: boolean;
}

const P = own.params;
const R = P.radius.value;
const ORBITS = [P.orbits.a, P.orbits.b, P.orbits.c] as const;
const DEG = Math.PI / 180;

/** Ashima's 3D simplex noise (MIT), as the brief asks: a smooth field, no texture. */
const simplexGlsl = /* glsl */ `
  vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
  vec4 mod289(vec4 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
  vec4 permute(vec4 x) { return mod289(((x * 34.0) + 1.0) * x); }
  vec4 taylorInvSqrt(vec4 r) { return 1.79284291400159 - 0.85373472095314 * r; }
  float snoise(vec3 v) {
    const vec2 C = vec2(1.0 / 6.0, 1.0 / 3.0);
    const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
    vec3 i = floor(v + dot(v, C.yyy));
    vec3 x0 = v - i + dot(i, C.xxx);
    vec3 g = step(x0.yzx, x0.xyz);
    vec3 l = 1.0 - g;
    vec3 i1 = min(g.xyz, l.zxy);
    vec3 i2 = max(g.xyz, l.zxy);
    vec3 x1 = x0 - i1 + C.xxx;
    vec3 x2 = x0 - i2 + C.yyy;
    vec3 x3 = x0 - D.yyy;
    i = mod289(i);
    vec4 p = permute(permute(permute(i.z + vec4(0.0, i1.z, i2.z, 1.0)) + i.y + vec4(0.0, i1.y, i2.y, 1.0)) + i.x + vec4(0.0, i1.x, i2.x, 1.0));
    float n_ = 0.142857142857;
    vec3 ns = n_ * D.wyz - D.xzx;
    vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
    vec4 x_ = floor(j * ns.z);
    vec4 y_ = floor(j - 7.0 * x_);
    vec4 x = x_ * ns.x + ns.yyyy;
    vec4 y = y_ * ns.x + ns.yyyy;
    vec4 h = 1.0 - abs(x) - abs(y);
    vec4 b0 = vec4(x.xy, y.xy);
    vec4 b1 = vec4(x.zw, y.zw);
    vec4 s0 = floor(b0) * 2.0 + 1.0;
    vec4 s1 = floor(b1) * 2.0 + 1.0;
    vec4 sh = -step(h, vec4(0.0));
    vec4 a0 = b0.xzyw + s0.xzyw * sh.xxyy;
    vec4 a1 = b1.xzyw + s1.xzyw * sh.zzww;
    vec3 p0 = vec3(a0.xy, h.x);
    vec3 p1 = vec3(a0.zw, h.y);
    vec3 p2 = vec3(a1.xy, h.z);
    vec3 p3 = vec3(a1.zw, h.w);
    vec4 norm = taylorInvSqrt(vec4(dot(p0, p0), dot(p1, p1), dot(p2, p2), dot(p3, p3)));
    p0 *= norm.x; p1 *= norm.y; p2 *= norm.z; p3 *= norm.w;
    vec4 m = max(0.6 - vec4(dot(x0, x0), dot(x1, x1), dot(x2, x2), dot(x3, x3)), 0.0);
    m = m * m;
    return 42.0 * dot(m * m, vec4(dot(p0, x0), dot(p1, x1), dot(p2, x2), dot(p3, x3)));
  }
`;

const particleVertex = /* glsl */ `
  attribute float aScale;
  attribute float aSeed;
  attribute float aKind;
  uniform float uTime;
  uniform float uWobble;
  uniform float uDrift;
  uniform float uHaloTurn;
  uniform float uHaloOn;
  uniform float uSize;
  uniform float uPxPerUnit;
  uniform float uMinPx;
  uniform float uMaxPx;
  uniform float uPixelRatio;
  uniform float uFresnelPower;
  uniform float uPulse;
  uniform float uPulseSize;
  varying float vFresnel;
  varying float vSeed;
  varying float vKind;
  ${simplexGlsl}
  void main() {
    vec3 p = position;
    float halo = aKind == 1.0 ? 1.0 : 0.0;
    if (halo > 0.5) {
      float c = cos(uHaloTurn), s = sin(uHaloTurn);
      p = vec3(c * p.x + s * p.z, p.y, -s * p.x + c * p.z);
    }
    vec3 dir = normalize(p);
    float n = snoise(dir * 2.3 + vec3(uTime, uTime * 0.7, -uTime * 0.5) + aSeed * 0.15);
    p += dir * n * mix(uWobble, uDrift, halo);
    if (halo > 0.5) {
      vec3 q = p * 3.0 + uTime * 0.6;
      p += vec3(snoise(q + 17.0), snoise(q + 31.0), snoise(q + 47.0)) * uDrift * 0.5;
    }
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    vec3 normal = normalize(normalMatrix * dir);
    vec3 view = normalize(-mv.xyz);
    // the inner specks take no rim: they are not on the surface
    vFresnel = aKind == 2.0 ? 0.0 : pow(1.0 - abs(dot(normal, view)), uFresnelPower);
    vSeed = aSeed;
    vKind = aKind;
    float px = uSize * aScale * uPxPerUnit / max(-mv.z, 1e-3) * (1.0 + uPulse * uPulseSize) * mix(0.8, 1.25, vFresnel);
    px = clamp(px, uMinPx, uMaxPx);
    if (halo > 0.5 && uHaloOn < 0.5) px = 0.0;
    gl_PointSize = px * uPixelRatio;
    gl_Position = projectionMatrix * mv;
  }
`;

const particleFragment = /* glsl */ `
  uniform vec3 uTeal;
  uniform vec3 uAqua;
  uniform vec3 uHot;
  uniform float uAlphaFace;
  uniform float uAlphaRim;
  uniform float uHaloAlpha;
  uniform float uInnerAlpha;
  uniform float uEmission;
  uniform float uPulse;
  uniform float uPulseRim;
  varying float vFresnel;
  varying float vSeed;
  varying float vKind;
  void main() {
    float d = length(gl_PointCoord - vec2(0.5));
    if (d > 0.5) discard;
    float soft = exp(-d * d * 10.0);
    vec3 colour = mix(uTeal, uAqua, smoothstep(0.2, 0.9, vSeed));
    colour = mix(colour, uHot, smoothstep(0.55, 1.0, vFresnel) * (0.35 + 0.4 * vSeed));
    float alpha = (vKind == 1.0 ? uHaloAlpha : vKind == 2.0 ? uInnerAlpha : mix(uAlphaFace, uAlphaRim, vFresnel)) * soft;
    float glow = uEmission * (1.0 + uPulse * uPulseRim * vFresnel);
    gl_FragColor = vec4(colour * glow, alpha);
    #include <colorspace_fragment>
  }
`;

export const createGalaxyCentre: AssetFactory<GalaxyCentreProps> = (props, look) => {
  const showReticle = props.showReticle ?? true, showBlocks = props.showBlocks ?? true;
  const targetPulse = Math.max(0, Math.min(1, props.pulse ?? 0));

  // ---- the sphere's frame: floating over the centre ----
  const centre = new THREE.Group();
  centre.name = 'galaxy-centre:sphere';
  centre.position.set(0, R * P.lift.value, 0);
  const spinner = new THREE.Group();
  spinner.name = 'galaxy-centre:spin';
  centre.add(spinner);

  // ---- shell, halo and inner specks: one Points ----
  const sets = sphereParticles({
    seed: own.fixed.seed,
    radius: R,
    shell: { count: P.shell.count.value, jitter: P.shell.jitter.value, scaleMin: P.shell.scaleMin.value, scaleMax: P.shell.scaleMax.value },
    halo: { count: P.halo.count.value, inner: P.halo.inner.value, outer: P.halo.outer.value },
    inner: { count: P.inner.count.value, radius: P.inner.radius.value },
  });
  const pointsGeometry = new THREE.BufferGeometry();
  pointsGeometry.setAttribute('position', new THREE.BufferAttribute(sets.positions, 3));
  pointsGeometry.setAttribute('aScale', new THREE.BufferAttribute(sets.scale, 1));
  pointsGeometry.setAttribute('aSeed', new THREE.BufferAttribute(sets.seed, 1));
  pointsGeometry.setAttribute('aKind', new THREE.BufferAttribute(sets.kind, 1));
  // the noise moves particles at most wobble/drift along their normal: bound the sphere for culling
  pointsGeometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(), R * (P.halo.outer.value + P.halo.drift.value * 1.5));
  const pu = {
    uTime: { value: 0 }, uWobble: { value: P.shell.wobble.value * R }, uDrift: { value: P.halo.drift.value * R },
    uHaloTurn: { value: 0 }, uHaloOn: { value: 1 }, uSize: { value: P.shell.sizeWorld.value }, uPxPerUnit: { value: 500 },
    uMinPx: { value: P.shell.minPx.value }, uMaxPx: { value: P.shell.maxPx.value }, uPixelRatio: { value: 1 },
    uFresnelPower: { value: P.shell.fresnelPower.value }, uPulse: { value: targetPulse }, uPulseSize: { value: P.pulse.size.value },
    uTeal: { value: new THREE.Color() }, uAqua: { value: new THREE.Color() }, uHot: { value: new THREE.Color() },
    uAlphaFace: { value: P.shell.alphaFace.value }, uAlphaRim: { value: P.shell.alphaRim.value }, uHaloAlpha: { value: P.halo.alpha.value }, uInnerAlpha: { value: P.inner.alpha.value },
    uEmission: { value: P.shell.emission.value }, uPulseRim: { value: P.pulse.rim.value },
  };
  const pointsMaterial = new THREE.ShaderMaterial({
    name: 'galaxy-centre:particles', uniforms: pu, vertexShader: particleVertex, fragmentShader: particleFragment,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
  });
  const points = new THREE.Points(pointsGeometry, pointsMaterial);
  points.name = 'galaxy-centre:particles';
  points.userData.kit = 'particles';
  points.layers.set(look.layers.base);
  points.layers.enable(look.layers.bloom);
  spinner.add(points);

  // ---- orbital blocks: one instanced mesh ----
  const blocks = orbitalBlocks({
    seed: `${own.fixed.seed}:blocks`, count: P.blocks.count.value, orbits: ORBITS.length,
    inner: P.blocks.inner.value, outer: P.blocks.outer.value, sphereRadius: R,
    size: [P.blocks.length.value, P.blocks.height.value, P.blocks.depth.value], spread: P.blocks.spread.value, gap: P.blocks.gap.value,
  });
  const blockGeometry = new THREE.BoxGeometry(1, 1, 1);
  const blockMaterial = new THREE.MeshBasicMaterial({
    name: 'galaxy-centre:blocks', transparent: true, opacity: P.blocks.alpha.value, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
  });
  const blockMesh = new THREE.InstancedMesh(blockGeometry, blockMaterial, blocks.length);
  blockMesh.name = 'galaxy-centre:blocks';
  blockMesh.layers.set(look.layers.base);
  blockMesh.visible = showBlocks;
  blockMesh.frustumCulled = false;
  centre.add(blockMesh);
  const tilts = ORBITS.map((o) => new THREE.Quaternion().setFromEuler(new THREE.Euler(o.tiltX.value * DEG, 0, o.tiltZ.value * DEG)));
  const turns = ORBITS.map(() => 0);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), qa = new THREE.Quaternion(), qr = new THREE.Quaternion();
  const at = new THREE.Vector3(), scale = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);
  const placeBlocks = () => {
    blocks.forEach((b, i) => {
      const a = b.angle + turns[b.orbit]!;
      qa.setFromAxisAngle(Y, a);
      qr.setFromAxisAngle(Z, b.roll);
      q.copy(tilts[b.orbit]!).multiply(qa);
      at.set(b.radius, 0, 0).applyQuaternion(q);
      q.multiply(qr);
      // the plate's length runs along the orbit (z, at angle 0), its height across the orbit plane
      scale.set(b.size[2], b.size[1], b.size[0]);
      blockMesh.setMatrixAt(i, m.compose(at, q, scale));
    });
    blockMesh.instanceMatrix.needsUpdate = true;
  };
  placeBlocks();

  // ---- reticle: one kit ink, turned toward the camera ----
  const reticle = new THREE.Group();
  reticle.name = 'galaxy-centre:reticle';
  reticle.visible = showReticle;
  const ink = new Ink(look.colour(props.theme, own.colours.hot), 1);
  const size = R * P.reticle.size.value;
  for (const [x0, y0, x1, y1] of reticleSegments(size, size * P.reticle.bevel.value, size * P.reticle.tick.value)) {
    ink.seg([x0, y0, 0], [x1, y1, 0], P.reticle.widthPx.value, P.reticle.alpha.value, P.reticle.haloAlpha.value);
  }
  const [line] = drawInks('galaxy-centre:reticle', [ink], { layer: look.layers.base });
  line!.core.renderOrder = 10;
  line!.halo.renderOrder = 9;
  reticle.add(line!.core, line!.halo);
  centre.add(reticle);

  // The reticle follows the camera: the sphere's points hand over the camera as they are drawn (first
  // of the sphere's objects), and update() turns the reticle toward it (at once the first time and
  // under reduced motion, damped otherwise).
  const wantAt = new THREE.Vector3(), wantQ = new THREE.Quaternion(), camAt = new THREE.Vector3(), parentQ = new THREE.Quaternion();
  const size2 = new THREE.Vector2();
  let seen = false, reducedNow = true;
  const aim = (camera: THREE.Camera) => {
    centre.updateWorldMatrix(true, false);
    camera.getWorldPosition(camAt);
    centre.worldToLocal(camAt);
    wantAt.copy(camAt).normalize().multiplyScalar(R * P.reticle.forward.value);
    centre.getWorldQuaternion(parentQ).invert();
    camera.getWorldQuaternion(wantQ);
    wantQ.premultiply(parentQ);
  };
  const snap = () => {
    reticle.position.copy(wantAt);
    reticle.quaternion.copy(wantQ);
    reticle.updateMatrixWorld(true);
  };
  points.onBeforeRender = (renderer, _scene, camera) => {
    pu.uPixelRatio.value = renderer.getPixelRatio();
    renderer.getSize(size2);
    // CSS px per world unit at distance 1: half the viewport's height over tan(fov / 2)
    pu.uPxPerUnit.value = (camera.projectionMatrix.elements[5] ?? 1) * size2.y * 0.5;
    aim(camera);
    if (!seen || reducedNow) snap();
    seen = true;
  };

  const group = new THREE.Group();
  group.name = 'l3-galaxy-centre';
  group.add(createMountPoint(), centre);

  let theme: Theme = props.theme;
  const setTheme = (next: Theme) => {
    theme = next;
    pu.uTeal.value.copy(look.colour(next, own.colours.teal));
    pu.uAqua.value.copy(look.colour(next, own.colours.aqua));
    pu.uHot.value.copy(look.colour(next, own.colours.hot));
    blockMaterial.color.copy(look.colour(next, own.colours.teal));
    line!.setColour(look.colour(next, own.colours.hot), 1);
  };
  setTheme(props.theme);

  let tier: AssetState['tier'] = 'high';
  look.report.attach(group, (): LookAuthor => ({
    // no family in D14; the report states M03, the family of the other particles (L3.2), for its sake
    family: own.family ?? 'M03',
    theme,
    colours: own.colours,
    peak: { role: 'shell rim', colour: own.colours.hot, emission: P.shell.emission.value, alpha: P.shell.alphaRim.value },
    states: {
      shellFace: { role: 'shell facing the camera', colour: own.colours.teal, emission: P.shell.emission.value, alpha: P.shell.alphaFace.value },
      halo: { role: 'halo dust', colour: own.colours.aqua, emission: P.shell.emission.value, alpha: P.halo.alpha.value },
      blocks: { role: 'orbital block', colour: own.colours.teal, emission: 1, alpha: P.blocks.alpha.value },
      reticle: { role: 'reticle', colour: own.colours.hot, emission: 1, alpha: P.reticle.alpha.value },
    },
    facts: {
      shape: 'particle sphere', radius: R, centreY: centre.position.y, shell: sets.shell, halo: sets.haloCount, blocks: blocks.length,
      inner: sets.innerCount, orbits: ORBITS.length, reticle: showReticle, tier, haloShown: pu.uHaloOn.value > 0.5,
      reservedRadius: CENTRE_RADIUS_WORLD, pick: false, streams: false,
    },
  }));

  const spin = P.motion.spin.value, precession = P.motion.precession.value, precessionRate = P.motion.precessionRate.value;
  let elapsed = 0;
  return {
    group,
    update(dt: number, state: AssetState) {
      reducedNow = state.reduced;
      tier = state.tier;
      pu.uHaloOn.value = state.tier === 'high' ? 1 : 0;
      line!.halo.visible = state.tier === 'high';
      if (state.reduced) {
        pu.uPulse.value = targetPulse;
        if (seen) snap();
        return; // nothing moves
      }
      elapsed += dt;
      spinner.rotation.y = (spinner.rotation.y + dt * spin) % (Math.PI * 2);
      spinner.rotation.x = Math.sin(elapsed * precessionRate) * precession;
      pu.uHaloTurn.value = (pu.uHaloTurn.value - dt * spin * (1 - P.motion.haloShare.value)) % (Math.PI * 2);
      pu.uTime.value = elapsed * P.motion.noiseRate.value;
      pu.uPulse.value = THREE.MathUtils.lerp(pu.uPulse.value, targetPulse, 1 - Math.exp(-dt * P.pulse.damping.value));
      ORBITS.forEach((o, i) => { turns[i] = (turns[i]! + dt * o.rate.value) % (Math.PI * 2); });
      if (showBlocks) placeBlocks();
      if (seen) {
        const k = 1 - Math.exp(-dt * P.reticle.follow.value);
        reticle.position.lerp(wantAt, k);
        reticle.quaternion.slerp(wantQ, k);
      }
    },
    setTheme,
    dispose() {
      group.clear();
      pointsGeometry.dispose();
      pointsMaterial.dispose();
      blockGeometry.dispose();
      blockMaterial.dispose();
      blockMesh.dispose();
      line!.dispose();
    },
  };
};
