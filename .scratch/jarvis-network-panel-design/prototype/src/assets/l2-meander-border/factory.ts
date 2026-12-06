/**
 * L2.2 meander-border: a Greek-key strip along each radial edge of every wedge (strips.ts), all in
 * one mesh and one draw call, on the plate tops (a hair above y = 0, drawn after them).
 *
 * Look, v2 (the cyberspace redesign, spec D10 and D14; material family M03): the look's meander strip
 * (`look.textures.meander`) stays the pattern source, and the key is redrawn as a cyberViolet contour:
 * alpha on the key's edges, not on its fills. The edge is found in the shader from the texture's own
 * coverage (its half level), and drawn as a screen-space hairline (the look's line chunk), so its
 * weight is even along the strip. Where the key is too small on screen for a measured line, the strip
 * crossfades to the band about the half level of the key's filtered coverage: still the two edges of
 * a stroke a few pixels wide, and the stroke's own hairline below that; a smooth function of a
 * mip-filtered sample, so it does not sparkle. The focused
 * wedge's two strips brighten; a hovered wedge's a little; a dimmed wedge's fade. No motion of its
 * own: a change of focus eases in, instantly under reduced motion. It fades in with the reveal.
 * Its numbers are in src/look/assets/l2-meander-border.ts.
 *
 * Texture: the asset samples a clone of the shared meander texture. The clone shares the look's
 * image (the same Source, one upload) and is the asset's to dispose; the shared one is never touched.
 */
import * as THREE from 'three';
import type { AssetFactory, AssetProps, AssetState, Theme } from '../../contract.ts';
import type { Wedge } from '../../layout/index.ts';
import { attachLook, emissionOf, lineGlsl, valueOf } from '../../look/index.ts';
import own from '../../look/assets/l2-meander-border.ts';
import { followPixelRatio } from '../l2-tier-plate/screen.ts';
import { approach, wedgeLook } from '../l2-tier-plate/states.ts';
import { meanderStrips } from './strips.ts';

export interface MeanderBorderProps extends AssetProps {
  /** The tier wedges and the notes wedge, as galaxyLayout() gives them. */
  wedges: readonly Wedge[];
  /** The strip's width in world units. */
  width?: number;
}

const P = own.params;
/** Height above the plate tops: within the plane rule (|y| ≤ 0.005). */
const LIFT = 0.002;
const SETTLE_S = P.settleS.value;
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
  ${lineGlsl}
  uniform sampler2D uMap;
  uniform vec2 uMapSize;
  uniform vec3 uContour;
  uniform vec2 uEmission;
  uniform vec2 uAlpha;
  uniform float uDimAlpha;
  uniform float uDimColour;
  uniform float uWidthPx;
  uniform float uFeatherPx;
  uniform float uPixelRatio;
  uniform vec3 uFar;
  uniform float uFarBias;
  uniform float uFarLevel;
  uniform float uReveal;
  varying vec2 vUv;
  varying float vLight;
  void main() {
    vec2 dx = dFdx(vUv), dy = dFdy(vUv);
    // the key's coverage here, and its change across this pixel (central differences along the screen axes)
    float key = texture2D(uMap, vUv).a;
    vec2 slope = vec2(texture2D(uMap, vUv + 0.5 * dx).a - texture2D(uMap, vUv - 0.5 * dx).a, texture2D(uMap, vUv + 0.5 * dy).a - texture2D(uMap, vUv - 0.5 * dy).a);
    // the contour: the key's edge is its half level; its distance in pixels is the level's over the slope
    float px = abs(key - 0.5) / max(length(slope), 1e-4);
    float contour = lookLinePx(px, uWidthPx * uPixelRatio, uFeatherPx * uPixelRatio);
    // Too small on screen for a measured line (texels per pixel): the band about the half level of the
    // filtered coverage. On a stroke a few pixels wide it is still the stroke's two edges; on a stroke
    // under a pixel it is the stroke's own hairline. It is a smooth function of a mip-filtered sample.
    float texels = max(length(dx * uMapSize), length(dy * uMapSize));
    float blur = texture2D(uMap, vUv, uFarBias).a;
    float band = (1.0 - abs(2.0 * blur - 1.0)) * uFar.z;
    // and the edge of the filtered key itself, a hairline at a low level of its coverage: once the
    // strokes have merged it is the outline of the whole key, its two long rails
    vec2 blurSlope = vec2(texture2D(uMap, vUv + 0.5 * dx, uFarBias).a - texture2D(uMap, vUv - 0.5 * dx, uFarBias).a, texture2D(uMap, vUv + 0.5 * dy, uFarBias).a - texture2D(uMap, vUv - 0.5 * dy, uFarBias).a);
    float rail = lookLinePx(abs(blur - uFarLevel) / max(length(blurSlope), 1e-4), uWidthPx * uPixelRatio, uFeatherPx * uPixelRatio);
    float far = max(band, rail);
    float shape = mix(contour, far, smoothstep(uFar.x, uFar.y, texels));

    float lit = max(vLight, 0.0);
    float dim = clamp(-vLight, 0.0, 1.0);
    vec3 col = uContour * mix(uEmission.x, uEmission.y, lit) * mix(1.0, uDimColour, dim);
    float alpha = shape * mix(uAlpha.x, uAlpha.y, lit) * uReveal * mix(1.0, uDimAlpha, dim);
    if (alpha < 0.01) discard;
    gl_FragColor = vec4(col, alpha);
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
  const image = map.image as { width: number; height: number };
  const light = new Array<number>(MAX_WEDGES).fill(0);
  const emission = { rest: emissionOf(P.emissionRest), lit: emissionOf(P.emissionLit) };
  const alpha = { rest: valueOf(P.alphaRest), lit: valueOf(P.alphaLit) };
  const uniforms = {
    uMap: { value: map },
    uMapSize: { value: new THREE.Vector2(image.width, image.height) },
    uContour: { value: new THREE.Color() },
    uEmission: { value: new THREE.Vector2(emission.rest, emission.lit) },
    uAlpha: { value: new THREE.Vector2(alpha.rest, alpha.lit) },
    uDimAlpha: { value: P.dimAlpha.value },
    uDimColour: { value: P.dimColour.value },
    uWidthPx: { value: valueOf(P.widthPx) },
    uFeatherPx: { value: valueOf(P.featherPx) },
    uPixelRatio: { value: 1 },
    uFar: { value: new THREE.Vector3(valueOf(P.farFrom), valueOf(P.farTo), valueOf(P.farGain)) },
    uFarBias: { value: valueOf(P.farBias) },
    uFarLevel: { value: valueOf(P.farLevel) },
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
  followPixelRatio(mesh, uniforms.uPixelRatio);
  const group = new THREE.Group();
  group.name = 'l2-meander-border';
  group.add(mesh);
  // read-only, for a test hook: each wedge's strip light now (1 focused, -1 dimmed)
  group.userData.state = () => Object.fromEntries(ids.map((id, k) => [id, light[k]!]));

  let theme: Theme = props.theme;
  const setTheme = (next: Theme) => {
    theme = next;
    uniforms.uContour.value.copy(look.colour(theme, own.colours.contour));
  };
  setTheme(theme);

  // the look report: the brightest strip now, and each state a strip can be in
  const at = (lit: number, dim: number) => ({
    role: 'contour', colour: own.colours.contour,
    emission: (emission.rest + (emission.lit - emission.rest) * lit) * (1 + (P.dimColour.value - 1) * dim),
    alpha: (alpha.rest + (alpha.lit - alpha.rest) * lit) * (1 + (P.dimAlpha.value - 1) * dim) * uniforms.uReveal.value,
  });
  attachLook(group, () => {
    const brightest = ids.reduce((best, _, k) => Math.max(best, light[k]!), -1);
    return {
      family: 'M03',
      theme,
      colours: { contour: own.colours.contour },
      peak: at(Math.max(brightest, 0), Math.max(-brightest, 0)),
      states: { idle: at(0, 0), hover: at(P.hoverLight.value, 0), focused: at(1, 0), dimmed: at(0, 1) },
      facts: {
        pattern: map.name,
        alphaRest: alpha.rest,
        alphaLit: alpha.lit,
        dimAlpha: P.dimAlpha.value,
        contourOnly: true,
      },
      passes: { 'meander-border:strips': { opacity: alpha.rest * uniforms.uReveal.value, lineWidthPx: valueOf(P.widthPx) } },
    };
  });

  return {
    group,
    update(dt: number, state: AssetState) {
      uniforms.uReveal.value = Math.max(0, Math.min(1, (((state as AssetState & { reveal?: number }).reveal ?? 1) - 0.35) / 0.65));
      ids.forEach((id, k) => {
        const mode = wedgeLook(id, state, ids);
        const target = mode === 'focused' ? 1 : mode === 'hover' ? P.hoverLight.value : mode === 'dimmed' ? -1 : 0;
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
