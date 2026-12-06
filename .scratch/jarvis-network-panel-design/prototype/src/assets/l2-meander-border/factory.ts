/**
 * L2.2 meander-border: a Greek-key strip along each radial edge of every wedge (strips.ts), all in
 * one mesh and one draw call, on the plate tops (a hair above y = 0, drawn after them).
 *
 * Look, v2 (the cyberspace redesign, spec D10 and D14; material family M03): the look's meander strip
 * (`look.textures.meander`) stays the pattern source, and the key is redrawn as a cyberViolet contour:
 * alpha on the key's edges, not on its fills. The edge is found in the shader from the texture's own
 * coverage (its half level), and drawn as a screen-space hairline (the look's line chunk).
 * v2, fix round 1 (review): the strip's weight no longer depends on the pixel ratio or on how large
 * the key is on screen. The contour is one CSS pixel wide but never more than a share of one stroke of
 * the key on screen; where a stroke is under a few framebuffer pixels, the inner key fades out
 * completely and only the key's two long strokes stay, each a hairline along the strip. There is no
 * band and no fill in any state. The focused wedge's two strips brighten; a hovered wedge's a little;
 * a dimmed wedge's fade. No motion of its own: a change of focus eases in, instantly under reduced
 * motion. It fades in with the reveal. Its numbers are in src/look/assets/l2-meander-border.ts.
 * v2, fix round 2 (review): between the rails and the contour lies a third regime: where one stroke is
 * one to three framebuffer pixels wide its contour has collapsed onto it, so the key's own strokes are
 * drawn as the hairline, and the key reads at DPR 2 from the panel camera. A lit wedge's strips leave
 * the band under the plate's gold outline clear (the plates keep render order 0, as today).
 *
 * Texture: the asset samples a clone of the shared meander texture. The clone shares the look's
 * image (the same Source, one upload) and is the asset's to dispose; the shared one is never touched.
 * The key's two long strokes and its stroke width are measured from that image (measureKey).
 */
import * as THREE from 'three';
import type { AssetFactory, AssetProps, AssetState, Theme } from '../../contract.ts';
import type { Wedge } from '../../layout/index.ts';
import { attachLook, emissionOf, lineGlsl, valueOf } from '../../look/index.ts';
import own from '../../look/assets/l2-meander-border.ts';
import plate from '../../look/assets/l2-tier-plate.ts';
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
  uniform float uStroke;     // one stroke of the key, in texels (measured from the texture)
  uniform float uCap;        // the contour's most width, as a share of one stroke on screen
  uniform vec2 uKeyFade;     // the stroke's width on screen (framebuffer px) over which the inner key fades in
  uniform vec2 uRails;       // the v of the key's two long strokes (measured from the texture)
  uniform vec3 uStrokeFade;  // the stroke's width on screen (framebuffer px) over which the key's own strokes replace the rails
  uniform vec2 uUnderOutline; // the v across which a lit plate's gold outline lies on the strip (its solid part, its end)
  uniform float uHoverLight; // a hovered wedge's light: from here on, the plate's outline is fully shown
  uniform float uProbeFill;  // test only (0 when drawn): 1 draws the key's raw coverage, a fill, for check-21/25's measured comparison
  uniform float uReveal;
  varying vec2 vUv;
  varying float vLight;
  void main() {
    vec2 dx = dFdx(vUv), dy = dFdy(vUv);
    // one stroke of the key on screen, in framebuffer pixels
    float texels = max(length(dx * uMapSize), length(dy * uMapSize));
    float strokePx = uStroke / max(texels, 1e-4);
    // the key's contour: its edge is the coverage's half level; its distance in pixels is the level's
    // over the slope (central differences along the screen axes). One CSS pixel wide, but never more
    // than a share of the stroke on screen, so a small key is not filled in by its own contour.
    float key = texture2D(uMap, vUv).a;
    vec2 slope = vec2(texture2D(uMap, vUv + 0.5 * dx).a - texture2D(uMap, vUv - 0.5 * dx).a, texture2D(uMap, vUv + 0.5 * dy).a - texture2D(uMap, vUv - 0.5 * dy).a);
    float px = abs(key - 0.5) / max(length(slope), 1e-4);
    float core = min(uWidthPx * uPixelRatio, strokePx * uCap);
    float contour = lookLinePx(px, core, min(uFeatherPx * uPixelRatio, core));
    // Three regimes by the stroke's width on screen (fix round 2). Above uKeyFade the key is drawn as its
    // contour. Between uStrokeFade and uKeyFade a stroke is only one to three pixels wide: its two edges
    // have merged, so the collapsed contour IS the stroke, and the key's own strokes are drawn as the
    // hairline (the texture's filtered coverage). Under uStrokeFade the inner key cannot be resolved
    // without sparkle: it fades out, and only the key's two long strokes stay, each a hairline along the
    // strip. No band and no fill in any regime.
    float inner = smoothstep(uKeyFade.x, uKeyFade.y, strokePx);
    // (the strokes are the texture's own filtered coverage, so they need the key resolved along the screen
    // axis that sees it best, and not foreshortened too hard along the other: there the mipmap would blur
    // it into hatching, and the strip stays rails. uStrokeFade.z is the share of the threshold the worse axis needs.)
    float bestTexels = min(length(dx * uMapSize), length(dy * uMapSize));
    float strokes = smoothstep(uStrokeFade.x, uStrokeFade.y, uStroke / max(bestTexels, 1e-4))
                  * smoothstep(uStrokeFade.x * uStrokeFade.z, uStrokeFade.y * uStrokeFade.z, strokePx);
    float dv = max(length(vec2(dx.y, dy.y)), 1e-7);
    float railCore = uWidthPx * uPixelRatio, railFeather = uFeatherPx * uPixelRatio;
    float rails = max(lookLinePx(abs(vUv.y - uRails.x) / dv, railCore, railFeather),
                      lookLinePx(abs(vUv.y - uRails.y) / dv, railCore, railFeather));
    float shape = mix(mix(rails, key, strokes), contour, inner);
    shape = mix(shape, key, uProbeFill);

    float lit = max(vLight, 0.0);
    float dim = clamp(-vLight, 0.0, 1.0);
    vec3 col = uContour * mix(uEmission.x, uEmission.y, lit) * mix(1.0, uDimColour, dim);
    // A lit wedge's plate (L2.1, drawn before the strips, render order 0 as today) shows its gold outline
    // along this edge: the strip leaves that band clear, so the gold is not covered by the violet.
    float under = smoothstep(0.0, uHoverLight, lit) * (1.0 - smoothstep(uUnderOutline.x, uUnderOutline.y, vUv.y)) * (1.0 - uProbeFill);
    float alpha = shape * mix(uAlpha.x, uAlpha.y, lit) * uReveal * mix(1.0, uDimAlpha, dim) * (1.0 - under);
    if (alpha < 0.01) discard;
    gl_FragColor = vec4(col, alpha);
    #include <colorspace_fragment>
  }
`;

/**
 * The key as the texture draws it, measured from its own coverage (rows in GL order, v up): the v of
 * its two long strokes (the runs of rows the key covers along at least 80 % of a period) and one
 * stroke's width in texels (the coverage summed across a long stroke, its antialiasing included).
 */
export function measureKey(image: { width: number; height: number; data: ArrayLike<number> }): { rails: [number, number]; stroke: number } {
  const { width, height, data } = image;
  const rows: number[] = [];
  for (let y = 0; y < height; y++) {
    let sum = 0;
    for (let x = 0; x < width; x++) sum += data[(y * width + x) * 4 + 3]! / 255;
    rows.push(sum / width);
  }
  const bands: Array<{ v: number; texels: number }> = [];
  let run: number[] = [];
  const close = () => {
    if (!run.length) return;
    const weight = run.reduce((a, y) => a + rows[y]!, 0);
    const centre = run.reduce((a, y) => a + (y + 0.5) * rows[y]!, 0) / weight;
    const peak = Math.max(...run.map((y) => rows[y]!));
    let lo = run[0]!, hi = run[run.length - 1]!;
    while (lo > 0 && rows[lo - 1]! > 0.02 && rows[lo - 1]! < rows[lo]!) lo--;
    while (hi < height - 1 && rows[hi + 1]! > 0.02 && rows[hi + 1]! < rows[hi]!) hi++;
    let texels = 0;
    for (let y = lo; y <= hi; y++) texels += Math.min(1, rows[y]! / peak);
    bands.push({ v: centre / height, texels });
    run = [];
  };
  rows.forEach((c, y) => { if (c >= 0.8) run.push(y); else close(); });
  close();
  if (bands.length < 2) throw new Error(`meander: expected the key's two long strokes, found ${bands.length}`);
  const first = bands[0]!, last = bands[bands.length - 1]!;
  return { rails: [first.v, last.v], stroke: (first.texels + last.texels) / 2 };
}

export const createMeanderBorder: AssetFactory<MeanderBorderProps> = (props, look) => {
  const wedges = props.wedges.slice(0, MAX_WEDGES);
  const ids = wedges.map((w) => w.id);
  const stripWidth = props.width ?? 0.11;
  const strips = meanderStrips(wedges, stripWidth);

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
  const image = map.image as { width: number; height: number; data: ArrayLike<number> };
  const keyShape = measureKey(image);
  const light = new Array<number>(MAX_WEDGES).fill(0);
  const outlineWidth = plate.params.outlineWidth.value + plate.params.outlineWidthLit.value;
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
    uStroke: { value: keyShape.stroke },
    uCap: { value: valueOf(P.contourCap) },
    uKeyFade: { value: new THREE.Vector2(valueOf(P.keyFadeFrom), valueOf(P.keyFadeTo)) },
    uRails: { value: new THREE.Vector2(keyShape.rails[0], keyShape.rails[1]) },
    uStrokeFade: { value: new THREE.Vector3(valueOf(P.strokeFadeFrom), valueOf(P.strokeFadeTo), valueOf(P.strokeWorseAxis)) },
    // the plate's lit outline is solid to 0.6 of its width (its shader): the strip is clear under that solid
    // core, from 0.45 of the width fading back in at 0.6, so the key's two long strokes' edge one goes and
    // the key above it stays whole
    uUnderOutline: { value: new THREE.Vector2(0.45 * outlineWidth / stripWidth, 0.6 * outlineWidth / stripWidth) },
    uHoverLight: { value: P.hoverLight.value },
    uProbeFill: { value: 0 },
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
  // It also carries, not enumerable, a test-only switch that draws the key's raw coverage (a fill), so
  // scripts/check-21/25-substrate.mjs can measure what the strips draw against what a fill would draw.
  const probeFill = (on: boolean) => void (uniforms.uProbeFill.value = on ? 1 : 0);
  group.userData.state = () => Object.defineProperty(Object.fromEntries(ids.map((id, k) => [id, light[k]!])), 'probeFill', { value: probeFill, enumerable: false });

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
    const peak = at(Math.max(brightest, 0), Math.max(-brightest, 0));
    return {
      family: 'M03',
      theme,
      colours: { contour: own.colours.contour },
      peak,
      states: { idle: at(0, 0), hover: at(P.hoverLight.value, 0), focused: at(1, 0), dimmed: at(0, 1) },
      facts: {
        pattern: map.name,
        alphaRest: alpha.rest,
        alphaLit: alpha.lit,
        dimAlpha: P.dimAlpha.value,
        // what the shader draws, read from its uniforms: the regimes' thresholds (framebuffer px per stroke)
        strokeFadeFromPx: uniforms.uStrokeFade.value.x,
        strokeFadeToPx: uniforms.uStrokeFade.value.y,
        strokeWorseAxis: uniforms.uStrokeFade.value.z,
        underOutlineV: uniforms.uUnderOutline.value.y,
        probeFill: uniforms.uProbeFill.value,
        rails: `${uniforms.uRails.value.x.toFixed(4)},${uniforms.uRails.value.y.toFixed(4)}`,
        strokeTexels: uniforms.uStroke.value,
        contourCap: uniforms.uCap.value,
        keyFadeFromPx: uniforms.uKeyFade.value.x,
        keyFadeToPx: uniforms.uKeyFade.value.y,
      },
      // the pass's opacity is the brightest strip's alpha now, as the peak's
      passes: { 'meander-border:strips': { opacity: peak.alpha, lineWidthPx: valueOf(P.widthPx) } },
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
