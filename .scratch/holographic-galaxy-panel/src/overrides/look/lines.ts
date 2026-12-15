/**
 * HOLOGRAPHIC GALAXY PANEL MOCK-UP: a copy of src/look/lines.ts with three REZ moves added, each off
 * unless the line's name has a row in ../../moves.ts (lineMove): `shimmer` (the edge's alpha beats
 * on the shared pulse, ../../pulse.ts), `shimmerPx` (its core widens on the beat), `hot` (the core
 * pushed towards white, the bloom halo keeps the hue) and `band` (a brighter band travelling outward
 * along the line, L3.5's band). Everything else is today's file.
 *
 * The vector line, `look.lines` (spec revision 3, D3; promoted from the L3.1 folder by ticket 32): a
 * set of line segments drawn with a weight, in two draws of ONE geometry: the cores, and the halo
 * around those that have one. Used by L3.1 authority-rings, L3.3 centre-boundary and the kit
 * (src/assets/kit/ink.ts). src/assets/l3-authority-rings/vector-line.ts re-exports it for older imports.
 *
 * The line floor (D3): no core is drawn under `floorPx` device pixels (1 by default). A thinner
 * segment is drawn at the floor with its alpha scaled by its width over the floor, so it covers the
 * same share of light and never breaks into dashes where the rasteriser misses it.
 *
 * It is three's fat line (three/addons/lines: a LineSegments2 on a LineSegmentsGeometry, whose
 * segments are instances of one quad that the vertex shader widens on screen), with a material of
 * its own in place of LineMaterial. LineMaterial has one linewidth and one opacity for the whole
 * object; D9 gives every row of its table its own, and the budget (D18) gives the asset two draws.
 * So each segment carries its style in an instanced attribute:
 *
 *   instanceStyle = (core width in CSS px, core alpha, halo alpha, capped)
 *
 * Widths are CSS pixels times the device pixel ratio, constant on screen at any distance
 * (LineMaterial's worldUnits: false). The viewport and the pixel ratio are read from the renderer
 * as each object is drawn (onBeforeRender), never from the window.
 *
 * Antialiasing is analytic: the fragment shader integrates the line's profile over a box one
 * device pixel wide, which is the exact share of the pixel a line covers. It needs no multisampled
 * buffer, so the low tier and the offscreen renders draw the same line, and a 0.75 px line at
 * alpha 0.3 keeps both numbers (alphaToCoverage would quantise each to quarter steps at 4 samples).
 *
 * Segments have butt ends. A ring's neighbours share their end points, and at 256 segments a turn
 * they meet within a fiftieth of a pixel, so no joint doubles or gaps. A capped segment (a tick)
 * is drawn one filter width past each end, fading over it, so its ends are antialiased too.
 *
 * The two tiers draw the same line on screen. The composer (high tier) blends in linear light; the
 * canvas (low tier, and any target three.js encodes as it does the canvas) blends sRGB-encoded
 * values. Over black a linear-light alpha a lands where an encoded alpha a^(1/2.2) does; over the
 * lit violet plate the two agree with a smaller lift. So on an encoded target every alpha the
 * fragment writes (coverage, halo falloff, the style's alpha and the focus fade together) is raised
 * to a power between 1 and 1/2.2, given by the asset's look file. Which path it is, is read from the
 * renderer as each object is drawn.
 *
 * The halo is the second draw: `haloScale` times each segment's core width, at its halo alpha
 * across the core, falling smoothly to nothing at the halo's edge. A segment with no halo alpha is
 * not rasterised there at all.
 */
import * as THREE from 'three';
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js';
import { lineMove } from '@holo/moves.ts';
import { PULSE } from '@holo/pulse.ts';

/** One segment's style. */
export interface SegmentStyle {
  /** Core width, CSS px. */
  widthPx: number;
  /** Core alpha. */
  alpha: number;
  /** Halo alpha; 0 for a segment with no halo. */
  haloAlpha: number;
  /** True for a segment that stands alone (a tick): its ends are antialiased. False where neighbours join. */
  capped: boolean;
}

export interface VectorLineOptions {
  /** The material's name; the objects are `<name>:<core>` and `<name>:<halo>`. */
  name: string;
  /** The core object's name suffix, and the halo's. */
  coreName: string;
  haloName: string;
  /** Six numbers a segment: start x y z, end x y z, in drawing order. */
  positions: readonly number[];
  /** One style a segment, in the same order. */
  styles: readonly SegmentStyle[];
  /** The halo's width over the core's. */
  haloScale: number;
  /** The coverage filter's width, device px. */
  filterPx: number;
  /** The power every alpha is raised to where the target blends sRGB-encoded values (see above). */
  encodedAlphaPower: number;
  /** The layer both draws are on. */
  layer: number;
  /** The thinnest core drawn, device px (D3: 1). A thinner segment is widened to it and its alpha scaled down to match. */
  floorPx?: number;
}

export interface VectorLine {
  /** The cores: the host. */
  core: THREE.Mesh;
  /** The halo: the second draw of the same geometry (userData.pass = 'halo'). */
  halo: THREE.Mesh;
  geometry: THREE.BufferGeometry;
  /** The colour as it is drawn: the palette colour times the emission. */
  setColour(colour: THREE.Color, emission: number): void;
  /** Multiplies every alpha (the focus fade): 1 at rest. */
  setFade(share: number): void;
  fade(): number;
  /** The power the alphas were raised to in the last render: 1 in linear light, the encoded power on an sRGB-encoded target. */
  alphaPower(): number;
  /** Every segment's style as the geometry holds it, read back from the attribute the shader draws with. */
  drawnStyles(): SegmentStyle[];
  /** The widest core and the strongest alphas among the segments. */
  peak: { widthPx: number; alpha: number; haloAlpha: number };
  dispose(): void;
}

const vertexShader = /* glsl */ `
  attribute vec3 instanceStart;
  attribute vec3 instanceEnd;
  attribute vec4 instanceStyle; // core width (CSS px), core alpha, halo alpha, capped

  uniform vec2 uResolution;   // the viewport being drawn to, device px
  uniform float uPixelRatio;
  uniform float uHalo;        // 0: the cores. 1: the halo.
  uniform float uHaloScale;
  uniform float uFilter;      // the coverage filter's width, device px
  uniform float uFloor;       // the thinnest core, device px (D3)
  uniform float uBeat;        // holo: the shared pulse, mean 0 (0 under reduced motion)
  uniform float uShimmer;     // holo: the alpha's depth on the beat
  uniform float uShimmerPx;   // holo: CSS px the core widens at the top of the beat
  varying float vRadius;      // holo: the vertex's distance from the panel's axis, world units

  varying float vAcross;      // px from the centre line, signed
  varying float vAlong;       // px past the segment's end; 0 along its body
  varying float vHalf;        // half the drawn width, px
  varying float vCore;        // half the core's width, px
  varying float vAlpha;

  // Where to cut a segment that crosses the camera plane, so its far end stays in front of the eye
  // (as three's LineMaterial does): a projected end behind the eye would turn the quad inside out.
  float trimShare(const in vec4 start, const in vec4 end) {
    float a = projectionMatrix[2][2];
    float b = projectionMatrix[3][2];
    float nearEstimate = (a > 0.0) ? (-b / (a + 1.0)) : (-0.5 * b / a);
    return (nearEstimate - start.z) / (end.z - start.z);
  }

  void main() {
    float asked = instanceStyle.x * uPixelRatio;
    float floored = max(max(asked, uFloor) + uShimmerPx * uPixelRatio * uBeat, uFloor); // the beat has a mean of 0: so has the width it adds
    // under the floor: drawn at the floor, its alpha scaled so it carries the light it would have
    float alpha = mix(instanceStyle.y, instanceStyle.z, uHalo) * (floored > 0.0 ? asked / floored : 0.0);
    float core = 0.5 * floored;
    float halfWidth = core * mix(1.0, uHaloScale, uHalo);
    vAlpha = alpha * (1.0 + uShimmer * uBeat);
    vRadius = length((modelMatrix * vec4(position.y < 0.5 ? instanceStart : instanceEnd, 1.0)).xz);
    vCore = core;
    vHalf = halfWidth;
    if (alpha <= 0.0 || halfWidth <= 0.0) {
      // nothing to draw of this segment in this pass: all its vertices in one point outside the clip volume
      vAcross = 0.0;
      vAlong = 0.0;
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      return;
    }

    vec4 start = modelViewMatrix * vec4(instanceStart, 1.0);
    vec4 end = modelViewMatrix * vec4(instanceEnd, 1.0);
    bool perspective = (projectionMatrix[2][3] == -1.0);
    if (perspective) {
      if (start.z < 0.0 && end.z >= 0.0) end.xyz = mix(start.xyz, end.xyz, trimShare(start, end));
      else if (end.z < 0.0 && start.z >= 0.0) start.xyz = mix(end.xyz, start.xyz, trimShare(end, start));
    }
    vec4 clipStart = projectionMatrix * start;
    vec4 clipEnd = projectionMatrix * end;
    vec2 pxStart = clipStart.xy / clipStart.w * 0.5 * uResolution;
    vec2 pxEnd = clipEnd.xy / clipEnd.w * 0.5 * uResolution;
    vec2 along = pxEnd - pxStart;
    float len = length(along);
    vec2 dir = len > 1e-6 ? along / len : vec2(1.0, 0.0);
    vec2 normal = vec2(dir.y, -dir.x); // the side the template winds front-facing, as LineMaterial has it

    // the quad reaches half a filter past the line's own edge, where its coverage ends
    float reach = halfWidth + 0.5 * uFilter + 0.5;
    float side = position.x < 0.0 ? -1.0 : 1.0;
    vec2 offset = normal * side * reach;
    vAcross = side * reach;
    vAlong = 0.0;
    // the template's end caps (y below 0, above 1): a capped segment fades over one filter width past its end
    float cap = instanceStyle.w * uFilter;
    if (position.y < 0.0) { offset -= dir * cap; vAlong = cap; }
    else if (position.y > 1.0) { offset += dir * cap; vAlong = cap; }

    vec4 clip = (position.y < 0.5) ? clipStart : clipEnd;
    clip.xy += offset * 2.0 / uResolution * clip.w;
    gl_Position = clip;
  }
`;

const fragmentShader = /* glsl */ `
  uniform vec3 uColor;
  uniform float uEmission;
  uniform float uOpacity;
  uniform float uHalo;
  uniform float uFilter;
  uniform float uAlphaPower; // 1 when blended in linear light; below 1 when blended sRGB-encoded

  varying float vAcross;
  varying float vAlong;
  varying float vHalf;
  varying float vCore;
  varying float vAlpha;
  varying float vRadius;
  uniform float uHot;         // holo: share of the core pushed to white
  uniform vec4 uBand;         // holo: band (emission gain, speed in periods/s, period in world units, width share)
  uniform float uTime;
  uniform float uMotion;

  void main() {
    float d = abs(vAcross);
    float f = 0.5 * uFilter;
    // the share of a filter-wide box centred on this fragment that the band of half-width vHalf covers
    float cover = clamp((min(d + f, vHalf) - max(d - f, -vHalf)) / uFilter, 0.0, 1.0);
    // the halo: full across the core, falling smoothly to nothing at its own edge
    float glow = 1.0 - smoothstep(vCore, vHalf, d);
    float alpha = vAlpha * uOpacity * mix(cover, cover * glow, uHalo);
    alpha *= 1.0 - smoothstep(0.0, max(uFilter, 1e-4), vAlong);
    if (alpha <= 0.0005) discard;
    alpha = pow(alpha, uAlphaPower);
    vec3 colour = uColor * uEmission;
    // the laser: a hot spine down the middle of the core, the halo keeps the hue (the core pass only).
    // As L3.5's hotThreshold steps toward a hot tint of its own hue (gold to pale gold), the spine is the
    // line's colour lifted toward white, never grey: the hue stays.
    float spine = (1.0 - uHalo) * (1.0 - smoothstep(0.0, max(0.6 * vCore, 0.35), d));
    vec3 hot = mix(uColor, vec3(1.0), 0.55) * max(uEmission, 1.0);
    colour = mix(colour, hot, uHot * spine);
    // L3.5's band: one brighter stretch travelling outward along the line
    if (uBand.x > 0.0 && uMotion > 0.0) {
      float ph = fract(vRadius / uBand.z - uTime * uBand.y);
      float band = smoothstep(0.0, uBand.w * 0.5, ph) * (1.0 - smoothstep(uBand.w * 0.5, uBand.w, ph));
      colour *= 1.0 + uBand.x * band;
      alpha = min(1.0, alpha * (1.0 + 0.5 * uBand.x * band));
    }
    gl_FragColor = vec4(colour, alpha);
    #include <colorspace_fragment>
  }
`;

const viewport = new THREE.Vector4();

/** The line floor (D3): the thinnest core any vector line draws, in device px. */
export const LINE_FLOOR_PX = 1;

/**
 * True when what the renderer draws to now is blended as sRGB-encoded values: the canvas, or a
 * target three.js treats as the canvas (isXRRenderTarget), with an sRGB output. Any other target
 * holds linear light. This is the rule three.js 0.187 uses to pick a program's output encoding.
 */
function blendsEncoded(renderer: THREE.WebGLRenderer): boolean {
  const target = renderer.getRenderTarget() as (THREE.WebGLRenderTarget & { isXRRenderTarget?: boolean }) | null;
  const space = target === null ? renderer.outputColorSpace : target.isXRRenderTarget === true ? target.texture.colorSpace : THREE.LinearSRGBColorSpace;
  return THREE.ColorManagement.getTransfer(space) === THREE.SRGBTransfer;
}

/** The two draws of one set of weighted segments. Add `core` to the group first, then `halo`. */
export function createVectorLine(options: VectorLineOptions): VectorLine {
  const { positions, styles } = options;
  if (positions.length !== styles.length * 6) throw new Error(`${options.name}: ${positions.length / 6} segments, but ${styles.length} styles.`);
  const geometry = new LineSegmentsGeometry();
  geometry.setPositions(positions as number[]);
  const style = new Float32Array(styles.length * 4);
  styles.forEach((each, i) => style.set([each.widthPx, each.alpha, each.haloAlpha, each.capped ? 1 : 0], i * 4));
  geometry.setAttribute('instanceStyle', new THREE.InstancedBufferAttribute(style, 4));

  const peak = {
    widthPx: Math.max(...styles.map((each) => each.widthPx)),
    alpha: Math.max(...styles.map((each) => each.alpha)),
    haloAlpha: Math.max(...styles.map((each) => each.haloAlpha)),
  };

  const move = lineMove(options.name);
  const material = (pass: 'core' | 'halo') => {
    const made = new THREE.ShaderMaterial({
      name: pass === 'core' ? options.name : `${options.name}:halo`,
      uniforms: {
        uColor: { value: new THREE.Color() },
        uEmission: { value: 1 },
        uOpacity: { value: 1 },
        uHalo: { value: pass === 'halo' ? 1 : 0 },
        uHaloScale: { value: options.haloScale },
        uFilter: { value: options.filterPx },
        uResolution: { value: new THREE.Vector2(1, 1) },
        uPixelRatio: { value: 1 },
        uAlphaPower: { value: 1 },
        uFloor: { value: options.floorPx ?? LINE_FLOOR_PX },
        // holo: shared clock uniforms by reference; this line's move by its name
        uBeat: PULSE.uBeat, uTime: PULSE.uTime, uMotion: PULSE.uMotion,
        uShimmer: { value: move.shimmer }, uShimmerPx: { value: move.shimmerPx }, uHot: { value: move.hot },
        uBand: { value: new THREE.Vector4(move.band.emission, move.band.speed, move.band.period, move.band.width) },
      },
      vertexShader,
      fragmentShader,
      transparent: true,
      depthTest: true,
      depthWrite: false,
      toneMapped: false,
    });
    // What the look report and the hooks read of a line: the path, and the widest line of the pass in CSS px.
    made.userData.linePath = 'fat';
    made.linewidth = pass === 'core' ? peak.widthPx : peak.widthPx * options.haloScale;
    return made;
  };
  const mesh = (pass: 'core' | 'halo', name: string) => {
    const made = material(pass);
    const object = new LineSegments2(geometry, made as never) as unknown as THREE.Mesh<LineSegmentsGeometry, THREE.ShaderMaterial>;
    object.name = name;
    object.layers.set(options.layer);
    // No L3 line is a pick target, and LineSegments2's ray test reads LineMaterial's own fields.
    object.raycast = () => {};
    object.onBeforeRender = (renderer) => {
      renderer.getCurrentViewport(viewport);
      made.uniforms.uResolution!.value.set(viewport.z, viewport.w);
      made.uniforms.uPixelRatio!.value = renderer.getPixelRatio();
      made.uniforms.uAlphaPower!.value = blendsEncoded(renderer) ? options.encodedAlphaPower : 1;
    };
    return object;
  };
  // The halo is made first, so that three.js, which draws transparent objects at one depth in the
  // order they were made, lays it under the cores.
  const halo = mesh('halo', `${options.name}:${options.haloName}`);
  halo.userData.pass = 'halo';
  const core = mesh('core', `${options.name}:${options.coreName}`);

  let share = 1;
  const setFade = (next: number) => {
    share = next;
    for (const [object, top] of [[core, peak.alpha], [halo, peak.haloAlpha]] as const) {
      object.material.uniforms.uOpacity!.value = next;
      // the strongest alpha the pass draws with now, where three.js and the hooks look for it
      object.material.opacity = next * top;
    }
  };
  setFade(1);

  return {
    core,
    halo,
    geometry,
    peak,
    setColour(colour, emission) {
      for (const object of [core, halo]) {
        object.material.uniforms.uColor!.value.copy(colour);
        object.material.uniforms.uEmission!.value = emission;
      }
    },
    setFade,
    fade: () => share,
    alphaPower: () => core.material.uniforms.uAlphaPower!.value as number,
    drawnStyles() {
      const attribute = geometry.getAttribute('instanceStyle') as THREE.InstancedBufferAttribute;
      // the attribute holds 32-bit floats: back to the 6 decimals the look's numbers are written in
      const read = (value: number) => Number(value.toFixed(6));
      const out: SegmentStyle[] = [];
      for (let i = 0; i < attribute.count; i++) {
        out.push({ widthPx: read(attribute.getX(i)), alpha: read(attribute.getY(i)), haloAlpha: read(attribute.getZ(i)), capped: attribute.getW(i) === 1 });
      }
      return out;
    },
    dispose() {
      geometry.dispose();
      core.material.dispose();
      halo.material.dispose();
    },
  };
}

/** The vector line as the look hands it out: `look.lines`. */
export const LINES = Object.freeze({ create: createVectorLine, floorPx: LINE_FLOOR_PX });
