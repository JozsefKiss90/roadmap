import * as THREE from 'three';
import type { AssetFactory, AssetProps, AssetState, Theme } from '../../contract.ts';
import { CENTRE_RADIUS_WORLD } from '../../layout/index.ts';
import own from '../../look/assets/l3-rez-bipyramid.ts';
import { sceneBlend } from '../../look/blend.ts';
import type { LookAuthor } from '../../look/index.ts';
import { createMountPoint } from '../l3-galaxy-centre/factory.ts';
import { bipyramidParticles } from './bipyramid.ts';

const P = own.params;

// The hull stays fixed. All motion is a change in the light carried by a grain.
const particleVertex = /* glsl */ `
  attribute vec3 aNormal;
  attribute float aScale, aSeed, aKind, aEdge, aLane;
  uniform float uTime, uSize, uPxPerUnit, uMinPx, uMaxPx, uPixelRatio;
  uniform float uAlphaFace, uFresnel, uEdge, uLower, uShimmer, uRate;
  uniform vec2 uInnerAlpha, uBandAlpha;
  uniform float uSpeed, uPeriod;
  varying float vKind, vSeed, vAlpha, vHighlight;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vKind = aKind;
    vSeed = aSeed;
    vHighlight = 0.0;
    if (aKind == 0.0) {
      vec3 n = normalize(normalMatrix * aNormal);
      float grazing = 1.0 - abs(dot(n, normalize(-mv.xyz)));
      float plane = 0.84 + 0.16 * dot(n, normalize(vec3(-0.8, 0.3, 0.5)));
      float shimmer = 1.0 + uShimmer * sin(uTime * uRate + aSeed * 6.2831853);
      vHighlight = clamp(aEdge, 0.0, 1.0);
      vAlpha = uAlphaFace + uFresnel * grazing * grazing + uEdge * vHighlight;
      vAlpha *= plane * shimmer * (aNormal.y < 0.0 ? uLower : 1.0);
    } else if (aKind == 1.0) {
      vAlpha = mix(uInnerAlpha.x, uInnerAlpha.y, aSeed);
    } else {
      // The envelope and its slope both vanish where the phase wraps.
      float phase = fract((position.x - uSpeed * uTime) / uPeriod + aLane * 0.23 + aSeed * 0.08);
      vHighlight = 1.0 - smoothstep(0.0, 0.32, abs(phase - 0.5));
      vAlpha = mix(uBandAlpha.x, uBandAlpha.y, vHighlight);
    }
    float px = uSize * aScale * uPxPerUnit / max(-mv.z, 1e-3);
    gl_PointSize = clamp(px, uMinPx, uMaxPx) * uPixelRatio;
    gl_Position = projectionMatrix * mv;
  }
`;

const particleFragment = /* glsl */ `
  uniform vec3 uAmber, uGold, uHot;
  uniform float uAccentOn, uHotThreshold, uEmission, uBandEmission;
  varying float vKind, vSeed, vAlpha, vHighlight;
  void main() {
    if (vKind == 3.0 && uAccentOn < 0.5) discard;
    float d = length(gl_PointCoord - vec2(0.5));
    if (d > 0.5) discard;
    float soft = exp(-d * d * 10.0);
    bool band = vKind >= 2.0;
    float shade = smoothstep(0.35, 0.95, vSeed);
    vec3 colour = mix(uAmber, uGold, band ? 0.65 + 0.35 * shade : shade);
    if (vSeed > uHotThreshold) colour = mix(colour, uHot, smoothstep(0.4, 1.0, vHighlight));
    float glow = (band ? uBandEmission : uEmission) * mix(0.75, 1.0, vSeed);
    gl_FragColor = vec4(colour * glow, vAlpha * soft);
    #include <colorspace_fragment>
  }
`;

export const createRezBipyramid: AssetFactory<AssetProps> = (props, look) => {
  const seed = own.fixed.seed + (props.seed === undefined ? '' : `:${props.seed}`);
  const sets = bipyramidParticles(seed, P.halfWidth.value, P.halfHeight.value);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(sets.positions, 3));
  geometry.setAttribute('aNormal', new THREE.BufferAttribute(sets.normals, 3));
  geometry.setAttribute('aScale', new THREE.BufferAttribute(sets.scale, 1));
  geometry.setAttribute('aSeed', new THREE.BufferAttribute(sets.seed, 1));
  geometry.setAttribute('aKind', new THREE.BufferAttribute(sets.kind, 1));
  geometry.setAttribute('aEdge', new THREE.BufferAttribute(sets.edge, 1));
  geometry.setAttribute('aLane', new THREE.BufferAttribute(sets.lane, 1));
  geometry.computeBoundingSphere();

  const pu = {
    uTime: { value: 0 }, uAccentOn: { value: 1 },
    uSize: { value: P.points.sizeWorld.value }, uPxPerUnit: { value: 500 }, uPixelRatio: { value: 1 },
    uMinPx: { value: P.points.minPx.value }, uMaxPx: { value: P.points.maxPx.value },
    uAmber: { value: new THREE.Color() }, uGold: { value: new THREE.Color() }, uHot: { value: new THREE.Color() },
    uHotThreshold: { value: P.hotThreshold.value },
    uAlphaFace: { value: P.face.alpha.value }, uFresnel: { value: P.face.fresnel.value },
    uEdge: { value: P.face.edge.value }, uLower: { value: P.face.lower.value },
    uShimmer: { value: P.face.shimmer.value }, uRate: { value: P.face.rate.value },
    uInnerAlpha: { value: new THREE.Vector2(P.inner.minAlpha.value, P.inner.maxAlpha.value) },
    uBandAlpha: { value: new THREE.Vector2(P.band.minAlpha.value, P.band.maxAlpha.value) },
    uEmission: { value: P.face.emission.value }, uBandEmission: { value: P.band.emission.value },
    uSpeed: { value: P.band.speed.value * P.halfWidth.value },
    uPeriod: { value: P.band.period.value * P.halfWidth.value },
  };
  const material = new THREE.ShaderMaterial({
    name: 'rez-bipyramid:particles', uniforms: pu, vertexShader: particleVertex, fragmentShader: particleFragment,
    transparent: true, depthTest: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
  });
  const points = new THREE.Points(geometry, material);
  points.name = material.name;
  points.position.y = P.lift.value;
  points.userData.kit = 'particles';
  points.layers.set(look.layers.base);
  points.layers.enable(look.layers.bloom);
  const size2 = new THREE.Vector2();
  points.onBeforeRender = (renderer, _scene, camera) => {
    pu.uPixelRatio.value = renderer.getPixelRatio();
    renderer.getSize(size2);
    pu.uPxPerUnit.value = (camera.projectionMatrix.elements[5] ?? 1) * size2.y * 0.5;
  };

  const group = new THREE.Group();
  group.name = own.id;
  group.add(createMountPoint(), points);
  let theme = props.theme;
  const setTheme = (next: Theme) => {
    theme = next;
    pu.uAmber.value.copy(look.colour(next, own.colours.amber));
    pu.uGold.value.copy(look.colour(next, own.colours.gold));
    pu.uHot.value.copy(look.colour(next, own.colours.hot));
    sceneBlend(material, next, P.light.particleDensity.value);
  };
  setTheme(props.theme);

  let tier: AssetState['tier'] = 'high';
  const counts = [0, 0, 0, 0];
  for (const kind of sets.kind) counts[kind]++;
  look.report.attach(group, (): LookAuthor => ({
    family: own.family ?? 'M03', theme, colours: own.colours,
    peak: { role: 'band packet', colour: own.colours.hot, emission: P.band.emission.value, alpha: P.band.maxAlpha.value },
    states: {
      face: { role: 'facet', colour: own.colours.amber, emission: P.face.emission.value, alpha: P.face.alpha.value },
      inner: { role: 'interior', colour: own.colours.amber, emission: P.face.emission.value, alpha: P.inner.maxAlpha.value },
    },
    facts: {
      shape: 'particle bipyramid', centreY: points.position.y, face: counts[0], inner: counts[1],
      band: counts[2] + counts[3], tier, reservedRadius: CENTRE_RADIUS_WORLD, pick: false,
    },
  }));
  let disposed = false;
  return {
    group,
    update(dt, state) {
      tier = state.tier;
      pu.uAccentOn.value = tier === 'high' ? 1 : 0;
      if (state.reduced) return;
      pu.uTime.value += dt;
    },
    setTheme,
    dispose() {
      if (disposed) return;
      disposed = true;
      group.clear();
      geometry.dispose();
      material.dispose();
    },
  };
};
