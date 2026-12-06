/**
 * L0.1 void-backdrop: the cyberspace void behind the disc, and the background wireframe it carries
 * (redesign spec D6 rows M01 and M02, D8). One inverted sphere, one draw call, one fragment shader:
 *
 * - The void (M01): near-black at the poles, a deep violet toward the horizon, a faint glow toward
 *   the galaxy's far side (dropped on the low tier), and a vignette away from the view axis. Its hue
 *   drifts imperceptibly (a few hundredths of a radian over ninety seconds). No grain (D13).
 * - The wireframe (M02): a few long curved lines, fixed in world space, computed per fragment from
 *   the direction of the sphere point the fragment shows. Family A is a handful of latitude-like
 *   arcs about a tilted pole, unevenly spaced by a seeded hash; family B a few meridian-like curves
 *   converging toward a point below and behind the disc (D8; the look file says in which
 *   convention). The horizon fade has them gone before they reach that point, so they never meet
 *   in view, and the half of each through the point's antipode fades. At most ten curves,
 *   written out one by one when the shader is built: no loop, no texture, no second object. Each is
 *   a line of constant width in CSS pixels (its distance measured in framebuffer pixels from the
 *   field's own gradient), drawn as one union per family, so a crossing is never brighter than its
 *   lift toward the hot colour allows. The lines fade toward the nadir, where the disc covers them,
 *   and at the zenith, and they fade in with the void's own reveal. They turn a hair with the hue-drift clock and have no other motion.
 *
 * Under reduced motion the hue and the curves hold still. Under the extended reveal (L9.3) the void
 * fades in first. Every number comes from src/look/assets/l0-void-backdrop.ts; colours come only
 * from the shared look.
 */
import * as THREE from 'three';
import type { AssetFactory, AssetProps, AssetState, Theme } from '../../contract.ts';
import { voidFade, type RevealState } from '../../effects/l9-reveal-sequence/timeline.ts';
import { attachLook, curveGlsl, emissionOf, hashOf, lineGlsl, valueOf } from '../../look/index.ts';
import type { LookAuthor } from '../../look/index.ts';
import own from '../../look/assets/l0-void-backdrop.ts';

export interface VoidBackdropProps extends AssetProps {
  /** The sphere's radius in world units; it must sit inside the camera's far plane. */
  radius?: number;
}

const V = own.params.void;
const W = own.params.wire;
const PL = own.params.placement;
const DV = own.params.deviation;
const rad = THREE.MathUtils.degToRad;
/** A number as a GLSL float literal. */
const f = (value: number): string => (Number.isInteger(value) ? `${value}.0` : value.toFixed(7));

/** A unit direction from an azimuth (0 looks down -z, turning toward +x) and an elevation, in degrees: glsl.ts lookDirection. */
const direction = (azimuth: number, elevation: number): THREE.Vector3 => {
  const a = rad(azimuth), e = rad(elevation);
  return new THREE.Vector3(Math.cos(e) * Math.sin(a), Math.sin(e), -Math.cos(e) * Math.cos(a));
};
/** Family A's pole: the world up axis leaned by the tilt toward the pole's azimuth. */
const POLE = direction(PL.poleAzimuthDegrees.value, 90 - W.poleTiltDegrees.value);
/**
 * A unit direction in three.js's Spherical convention (THREE.Vector3.setFromSphericalCoords, the
 * convention the panel's own camera orbit uses): azimuth 0 points along +z and turns toward +x.
 * D8's convergence point is read in it, which puts azimuth 200 on the far side of the disc from the
 * rest camera (which sits at azimuth 0, on +z): "below and behind the disc", as D8 words it.
 */
const sphericalDirection = (azimuth: number, elevation: number): THREE.Vector3 => {
  const a = rad(azimuth), e = rad(elevation);
  return new THREE.Vector3(Math.cos(e) * Math.sin(a), Math.sin(e), Math.cos(e) * Math.cos(a));
};
/** Family B's convergence point: below and beyond the disc as the rest camera sees it (D8). */
const POINT = sphericalDirection(W.convergeAzimuthDegrees.value, W.convergeElevationDegrees.value);
const vec3 = (v: THREE.Vector3): string => `vec3(${f(v.x)}, ${f(v.y)}, ${f(v.z)})`;

/** One curve of the wireframe, as the shader evaluates it. */
export type WireCurve = { family: 'arc'; offset: number } | { family: 'meridian'; angle: number; bend: number };

/**
 * The wireframe's curves (spec D8): family A's sine-latitudes about the tilted pole, one in each of
 * `arcs` equal slices of the band at a seeded place inside it (so no two spacings agree), and family
 * B's planes about the convergence point, spread the same way across the fan, each with its own bow.
 * A pure function of the look file: the same seed gives the same curves.
 */
export function wireCurves(): WireCurve[] {
  const seed = W.seed.value;
  const arcs = Math.round(W.arcs.value), meridians = Math.round(W.meridians.value);
  const curves: WireCurve[] = [];
  for (let i = 0; i < arcs; i += 1) {
    curves.push({ family: 'arc', offset: PL.arcFrom.value + ((PL.arcTo.value - PL.arcFrom.value) * (i + hashOf(i, seed))) / arcs });
  }
  for (let j = 0; j < meridians; j += 1) {
    const turn = PL.fanFromDegrees.value + ((PL.fanToDegrees.value - PL.fanFromDegrees.value) * (j + hashOf(100 + j, seed))) / meridians;
    curves.push({ family: 'meridian', angle: rad(turn), bend: PL.bend.value * (2 * hashOf(200 + j, seed) - 1) });
  }
  if (curves.length > W.maxCurves.value) throw new Error(`The background wireframe has ${curves.length} curves; the spec allows ${W.maxCurves.value} (D8).`);
  return curves;
}

const vertexShader = /* glsl */ `
  varying vec3 vWorld;
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorld = world.xyz;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

/** The fragment shader, with the curves written out one after another. */
function fragmentShader(curves: readonly WireCurve[]): string {
  // two unions, one per family: the meridians carry a fade of their own near their ends
  const each = curves.map((curve) => (curve.family === 'arc'
    ? `    px = lookArcPx(w, WIRE_POLE, ${f(curve.offset)}); arcSecond = min(arcSecond, max(arcNearest, px)); arcNearest = min(arcNearest, px);`
    : `    px = lookMeridianPx(w, WIRE_POINT, ${f(curve.angle)}, ${f(curve.bend)}); merSecond = min(merSecond, max(merNearest, px)); merNearest = min(merNearest, px);`)).join('\n');
  return /* glsl */ `
  uniform vec3 uDeep;
  uniform vec3 uHorizon;
  uniform vec3 uGlow;
  uniform vec3 uVignette;
  uniform vec3 uWire;
  uniform vec3 uWireHot;
  uniform vec3 uCentre;
  uniform float uRadius;
  uniform float uPixel;
  uniform float uWireAlpha;
  uniform float uHotShare;
  uniform float uTurn;
  uniform float uHue;
  uniform float uDetail;
  uniform float uReveal;
  varying vec3 vWorld;
  ${lineGlsl}
  ${curveGlsl}

  const vec3 WIRE_POLE = ${vec3(POLE)};
  const vec3 WIRE_POINT = ${vec3(POINT)};

  vec3 hueTurn(vec3 c, float a) {
    const vec3 k = vec3(0.57735);
    float ca = cos(a);
    return c * ca + cross(k, c) * sin(a) + k * dot(k, c) * (1.0 - ca);
  }

  void main() {
    // The direction of the sphere point this fragment shows, from the ray itself: exact at every
    // pixel, where the mesh's own interpolated position bends at each facet edge.
    vec3 view = normalize(vWorld - cameraPosition);
    vec3 from = cameraPosition - uCentre;
    float along = dot(from, view);
    vec3 dir = normalize(from + (sqrt(max(along * along - dot(from, from) + uRadius * uRadius, 0.0)) - along) * view);

    // M01: the void
    vec3 col = mix(uDeep, uHorizon, exp(-abs(dir.y) * ${f(V.horizonFalloff.value)}));
    float glow = pow(max(dot(dir, normalize(vec3(0.35, 0.12, -1.0))), 0.0), ${f(V.glowPower.value)});
    col = mix(col, uGlow, glow * ${f(valueOf(V.glow))} * uDetail);
    vec3 forward = -vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]);
    float off = 1.0 - max(dot(view, forward), 0.0);
    col = mix(col, uVignette, smoothstep(${f(V.vignetteFrom.value)}, ${f(V.vignetteTo.value)}, off) * ${f(V.vignetteShare.value)});

    // M02: the wireframe. w is dir turned about the world up axis by the drift.
    float ct = cos(uTurn), st = sin(uTurn);
    vec3 w = vec3(ct * dir.x + st * dir.z, dir.y, ct * dir.z - st * dir.x);
    float arcNearest = 1e6, arcSecond = 1e6, merNearest = 1e6, merSecond = 1e6, px;
${each}
    // a meridian's great circle passes through the point's antipode too: that half fades (glsl.ts lookMeridianPx)
    float ends = smoothstep(${f(PL.antipodeFadeFrom.value)}, ${f(PL.antipodeFadeTo.value)}, dot(w, WIRE_POINT));
    float core = ${f(W.widthPx.value)} * uPixel, soft = ${f(W.featherPx.value)} * uPixel;
    float line = max(lookLinePx(arcNearest, core, soft), lookLinePx(merNearest, core, soft) * ends);
    // two curves of either family within the crossing distance (a faded meridian counts as far as it shows)
    float near2 = ${f(W.crossingPx.value)} * uPixel;
    float crossing = max(1.0 - smoothstep(uPixel, near2, arcSecond),
      max(1.0 - smoothstep(uPixel, near2, max(arcNearest, merNearest)), 1.0 - smoothstep(uPixel, near2, merSecond)) * ends);
    float fade = smoothstep(${f(W.horizonFrom.value)}, ${f(DV.horizonTo.value)}, dir.y)
      * (1.0 - ${f(W.discFade.value)} * smoothstep(${f(DV.discFrom.value)}, ${f(DV.discTo.value)}, dot(view, -from * inversesqrt(max(dot(from, from), 1e-8)))))
      * (1.0 - smoothstep(${f(W.zenithFrom.value)}, ${f(W.zenithTo.value)}, dir.y));
    col = mix(col, mix(uWire, uWireHot, crossing * uHotShare), line * fade * uWireAlpha * uReveal);

    gl_FragColor = vec4(max(hueTurn(col, uHue), 0.0), 1.0);
    #include <colorspace_fragment>
    // the reveal's fade-in (L9.3): premultiplied, so the page shows through the canvas until it is opaque
    gl_FragColor *= uReveal;
  }
`;
}

/** The Rec. 709 relative luminance of a linear colour. */
const luminance = (c: THREE.Color): number => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;

export const createVoidBackdrop: AssetFactory<VoidBackdropProps> = (props, look) => {
  const radius = props.radius ?? 90;
  const curves = wireCurves();
  const geometry = new THREE.SphereGeometry(radius, 48, 24);
  const uniforms = {
    uDeep: { value: new THREE.Color() },
    uHorizon: { value: new THREE.Color() },
    uGlow: { value: new THREE.Color() },
    uVignette: { value: new THREE.Color() },
    uWire: { value: new THREE.Color() },
    uWireHot: { value: new THREE.Color() },
    uCentre: { value: new THREE.Vector3() },
    uRadius: { value: radius },
    uPixel: { value: 1 },
    uWireAlpha: { value: W.alpha.value },
    uHotShare: { value: 0 },
    uTurn: { value: 0 },
    uHue: { value: 0 },
    uDetail: { value: 1 },
    uReveal: { value: 1 },
  };
  const material = new THREE.ShaderMaterial({
    name: 'void-backdrop',
    uniforms,
    vertexShader,
    fragmentShader: fragmentShader(curves),
    side: THREE.BackSide,
    depthWrite: false,
    depthTest: false,
    toneMapped: false,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'void-backdrop:sphere';
  mesh.frustumCulled = false;
  mesh.renderOrder = -1000;
  mesh.layers.set(look.layers.base);
  // Where the sphere stands, and how many framebuffer pixels a CSS pixel is, as this very draw has them.
  const scale = new THREE.Vector3();
  mesh.onBeforeRender = (renderer) => {
    uniforms.uCentre.value.setFromMatrixPosition(mesh.matrixWorld);
    uniforms.uRadius.value = radius * scale.setFromMatrixScale(mesh.matrixWorld).x;
    uniforms.uPixel.value = renderer.getPixelRatio();
  };
  const group = new THREE.Group();
  group.name = 'l0-void-backdrop';
  group.add(mesh);

  let theme: Theme = props.theme;
  const setTheme = (next: Theme) => {
    theme = next;
    uniforms.uDeep.value.copy(look.colour(theme, own.colours.base));
    uniforms.uHorizon.value.copy(look.colour(theme, own.colours.horizon));
    uniforms.uGlow.value.copy(look.colour(theme, own.colours.glow)).multiplyScalar(emissionOf(V.glowEmission));
    uniforms.uVignette.value.copy(look.colour(theme, own.colours.vignette));
    const wire = look.colour(theme, own.colours.wire), hot = look.colour(theme, own.colours.wireHot);
    const emission = emissionOf(W.emission);
    // how far a crossing goes toward the hot colour: as far as keeps it within the lift, in linear luminance
    const more = luminance(hot) / luminance(wire) - 1;
    uniforms.uHotShare.value = more > 0 ? Math.min(1, (W.crossingLift.value - 1) / more) : 0;
    uniforms.uWire.value.copy(wire).multiplyScalar(emission);
    uniforms.uWireHot.value.copy(hot).multiplyScalar(emission);
  };
  setTheme(props.theme);

  // A test seam, for the measured floor of scripts/check-21/10-environment.mjs: showWire(false) draws
  // the void with no wireframe until showWire(true), so a check can measure what the lines add over
  // the void under them. A function, so it never reaches a serialized probe; nothing else calls it.
  group.userData.probe = () => ({
    wireAlpha: uniforms.uWireAlpha.value,
    showWire(on: boolean) { uniforms.uWireAlpha.value = on ? W.alpha.value : 0; },
  });
  attachLook(group, (): LookAuthor => {
    const emission = emissionOf(W.emission), alpha = W.alpha.value;
    return {
      family: 'M01',
      alsoFamily: 'M02',
      theme,
      colours: own.colours,
      // the brightest thing the void draws: a crossing, bounded by the hot colour whole at the line's alpha
      peak: { role: 'wireframe crossing (upper bound: the hot colour whole)', colour: own.colours.wireHot, emission, alpha },
      states: {
        backgroundWireframe: { role: 'wireframe line', colour: own.colours.wire, emission, alpha },
        wireframeCrossing: { role: 'wireframe crossing (upper bound: the hot colour whole)', colour: own.colours.wireHot, emission, alpha },
        voidGlow: { role: 'far-side glow', colour: own.colours.glow, emission: emissionOf(V.glowEmission), alpha: valueOf(V.glow) * uniforms.uDetail.value },
      },
      facts: {
        additionalDrawCalls: 0,
        curves: curves.length,
        arcs: curves.filter((curve) => curve.family === 'arc').length,
        meridians: curves.filter((curve) => curve.family === 'meridian').length,
        maxCurves: W.maxCurves.value,
        wireAlpha: alpha,
        wireEmission: emission,
        crossingHotShare: uniforms.uHotShare.value,
        crossingLift: W.crossingLift.value,
        lineFeatherPx: W.featherPx.value,
        convergePointX: POINT.x,
        convergePointY: POINT.y,
        convergePointZ: POINT.z,
        antipodeFadeFrom: PL.antipodeFadeFrom.value,
        antipodeFadeTo: PL.antipodeFadeTo.value,
        turn: uniforms.uTurn.value,
        reveal: uniforms.uReveal.value,
      },
      passes: { 'void-backdrop:sphere': { opacity: 1, lineWidthPx: W.widthPx.value } },
    };
  });

  let clock = 0;
  return {
    group,
    update(dt: number, state: AssetState) {
      uniforms.uDetail.value = state.tier === 'low' ? 0 : 1;
      uniforms.uReveal.value = voidFade(state as RevealState);
      if (state.reduced) {
        uniforms.uHue.value = 0;
        uniforms.uTurn.value = 0;
        return;
      }
      clock = (clock + dt) % V.hueDriftPeriod.value;
      const swing = Math.sin((clock / V.hueDriftPeriod.value) * Math.PI * 2);
      uniforms.uHue.value = V.hueDrift.value * swing;
      // the curves turn on the same clock, in step with the hue (D8)
      uniforms.uTurn.value = W.drift.value * swing;
    },
    setTheme,
    dispose() {
      group.remove(mesh);
      geometry.dispose();
      material.dispose();
    },
  };
};
