/**
 * L1.3 ambient-glow: the calm light of the panel. A hemisphere light (violet sky, near-black
 * ground), a low soft-violet key from the front left, a cool rim from behind, and the floor: a dark
 * annulus under the plates, from the reserved centre radius out past the rim. The breath turns over
 * 12 seconds; under reduced motion it holds still.
 *
 * v2 (the cyberspace redesign, spec D10 and D14): the floor is the panel's holographic substrate
 * (material family M03). It is an unlit ShaderMaterial, opaque cyberSurface, carrying hairline polar
 * contours only where the layout already has structure: at the three guide radii and along the wedge
 * boundary angles, between the plate radii. They are drawn in screen-space pixels (the look's line
 * chunk) at a very low alpha, so that, 0.24 below the disc, they read as a parallax shadow of the
 * rings and tier boundaries and never as a second set. The breath that lived in the Lambert emissive
 * now scales the contours' alpha. Its numbers are in src/look/assets/l1-ambient-glow.ts.
 *
 * The lights cost no draw call; the floor costs one. The asset prototype adds a specimen (`specimen:
 * true`), one instanced mesh of eight small facetted stones on the mid-disc, so the light has
 * something to model; the meta prototype builds it with `specimen: false`.
 */
import * as THREE from 'three';
import type { AssetFactory, AssetProps, AssetState, Theme } from '../../contract.ts';
import { CENTRE_RADIUS, polar, RADII, S } from '../../layout/index.ts';
import { attachLook, lineGlsl, valueOf } from '../../look/index.ts';
import own from '../../look/assets/l1-ambient-glow.ts';
import { followPixelRatio } from '../l2-tier-plate/screen.ts';

export interface AmbientGlowProps extends AssetProps {
  /** Preview only: eight lit stones on the mid-disc. */
  specimen?: boolean;
  /** The layout's wedges: the floor draws a hairline contour along each wedge boundary angle (spec D10). None without them. */
  wedges?: readonly { a0: number; a1: number }[];
}

const P = own.params;
export const AMBIENT_BREATH_PERIOD_S = P.breathPeriodS.value;
const BREATH_DEPTH = P.breathDepth.value;
/** The floor: under the plates (whose underside is about 0.16 below the plane), out past the rim. */
const FLOOR_Y = -0.24;
const FLOOR_OUTER = 5.1;
/** At most this many wedge boundaries (the shader's array). */
const MAX_ANGLES = 16;

const LEVELS: Record<Theme, { sky: number; key: number; rim: number }> = {
  dark: { sky: P.lights.dark.sky.value, key: P.lights.dark.key.value, rim: P.lights.dark.rim.value },
  light: { sky: P.lights.light.sky.value, key: P.lights.light.key.value, rim: P.lights.light.rim.value },
};

/** Two wedge edges closer than this (radians) are one boundary: the layout leaves a 0.012 gap between neighbours. */
const SAME_BOUNDARY = 0.03;

/**
 * The wedge boundary angles, each once: a wedge's end and the next one's start, a hair apart, are one
 * boundary, at the middle of the gap between them. In 0 to a full turn, ascending.
 */
export function boundaryAngles(wedges: readonly { a0: number; a1: number }[]): number[] {
  const TAU = Math.PI * 2;
  const edges = wedges.flatMap((w) => [w.a0, w.a1]).map((a) => ((a % TAU) + TAU) % TAU).sort((x, y) => x - y);
  if (edges.length === 0) return [];
  const groups: number[][] = [];
  for (const a of edges) {
    const last = groups[groups.length - 1];
    if (last && a - last[last.length - 1]! < SAME_BOUNDARY) last.push(a);
    else groups.push([a]);
  }
  // the group that straddles the turn's seam: the last edges, a turn back, join the first
  const first = groups[0]!, tail = groups[groups.length - 1]!;
  if (groups.length > 1 && first[0]! + TAU - tail[tail.length - 1]! < SAME_BOUNDARY) first.unshift(...groups.pop()!.map((a) => a - TAU));
  return groups.map((each) => (((each[0]! + each[each.length - 1]!) / 2) % TAU + TAU) % TAU).sort((x, y) => x - y).slice(0, MAX_ANGLES);
}

const floorVertex = /* glsl */ `
  varying vec2 vPlane;
  void main() {
    vPlane = position.xz;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const floorFragment = /* glsl */ `
  ${lineGlsl}
  uniform vec3 uSurface;
  uniform vec3 uContour;
  uniform vec3 uRadii;
  uniform vec2 uSpokes[${MAX_ANGLES}];
  uniform int uSpokeCount;
  uniform vec2 uSpan;
  uniform float uAlpha;
  uniform float uBreath;
  uniform float uWidthPx;
  uniform float uFeatherPx;
  uniform float uPixelRatio;
  varying vec2 vPlane;
  void main() {
    float core = uWidthPx * uPixelRatio, feather = uFeatherPx * uPixelRatio;
    // the guide radii: the rings' shadow
    float r = length(vPlane);
    float line = max(lookLine(r - uRadii.x, core, feather), max(lookLine(r - uRadii.y, core, feather), lookLine(r - uRadii.z, core, feather)));
    // the wedge boundaries: one radial hairline each, between the plate radii
    float spokes = 0.0;
    for (int i = 0; i < ${MAX_ANGLES}; i++) {
      if (i >= uSpokeCount) break;
      vec2 dir = uSpokes[i];
      float along = dot(dir, vPlane);
      float across = dir.x * vPlane.y - dir.y * vPlane.x;
      spokes = max(spokes, lookLine(across, core, feather) * smoothstep(uSpan.x, uSpan.x + 0.03, along) * (1.0 - smoothstep(uSpan.y - 0.03, uSpan.y, along)));
    }
    line = max(line, spokes);
    gl_FragColor = vec4(mix(uSurface, uContour, line * uAlpha * uBreath), 1.0);
    #include <colorspace_fragment>
  }
`;

export const createAmbientGlow: AssetFactory<AmbientGlowProps> = (props, look) => {
  const group = new THREE.Group();
  group.name = 'l1-ambient-glow';

  // Colours are set from the look by setTheme below.
  const sky = new THREE.HemisphereLight();
  sky.name = 'ambient-glow:hemisphere';
  const key = new THREE.DirectionalLight();
  key.name = 'ambient-glow:key';
  key.position.set(-6, 3.2, 5);
  const rim = new THREE.DirectionalLight();
  rim.name = 'ambient-glow:rim';
  rim.position.set(4.5, 2.4, -7);
  group.add(sky, key, rim);

  const floorGeometry = new THREE.RingGeometry(CENTRE_RADIUS * S, FLOOR_OUTER, 128, 1);
  floorGeometry.rotateX(-Math.PI / 2);
  // M03: unlit, and opaque as today (it writes depth); on the base layer only
  const spokes = boundaryAngles(props.wedges ?? []);
  const floorUniforms = {
    uSurface: { value: new THREE.Color() },
    uContour: { value: new THREE.Color() },
    uRadii: { value: new THREE.Vector3(RADII.guideRings[0] * S, RADII.guideRings[1] * S, RADII.guideRings[2] * S) },
    // each boundary as its direction in the floor's (x, z) plane: angle 0 at -z, clockwise from above
    uSpokes: { value: Array.from({ length: MAX_ANGLES }, (_, i) => (i < spokes.length ? new THREE.Vector2(Math.sin(spokes[i]!), -Math.cos(spokes[i]!)) : new THREE.Vector2(0, 0))) },
    uSpokeCount: { value: spokes.length },
    uSpan: { value: new THREE.Vector2(RADII.plateInner * S, RADII.plateOuter * S) },
    uAlpha: { value: valueOf(P.contourAlpha) },
    uBreath: { value: 1 },
    uWidthPx: { value: valueOf(P.contourWidthPx) },
    uFeatherPx: { value: valueOf(P.contourFeatherPx) },
    uPixelRatio: { value: 1 },
  };
  const floorMaterial = new THREE.ShaderMaterial({
    name: 'ambient-glow:floor', uniforms: floorUniforms, vertexShader: floorVertex, fragmentShader: floorFragment,
    transparent: false, depthWrite: true, toneMapped: false,
  });
  const floor = new THREE.Mesh(floorGeometry, floorMaterial);
  floor.name = 'ambient-glow:floor';
  floor.position.y = FLOOR_Y;
  followPixelRatio(floor, floorUniforms.uPixelRatio);
  group.add(floor);

  const owned: { dispose(): void }[] = [floorGeometry, floorMaterial];
  let specimenMaterial: THREE.MeshPhongMaterial | null = null;
  if (props.specimen) {
    const geometry = new THREE.IcosahedronGeometry(0.22, 0);
    specimenMaterial = new THREE.MeshPhongMaterial({ name: 'ambient-glow:specimen', shininess: 60, flatShading: true });
    const stones = new THREE.InstancedMesh(geometry, specimenMaterial, 8);
    stones.name = 'ambient-glow:specimen';
    const m = new THREE.Matrix4();
    for (let i = 0; i < 8; i += 1) {
      const [x, , z] = polar((i / 8) * Math.PI * 2 + 0.3, 260, 0);
      stones.setMatrixAt(i, m.makeRotationY(i * 0.7).setPosition(x, 0.24, z));
    }
    group.add(stones);
    owned.push(geometry, specimenMaterial, stones);
  }

  let theme: Theme = props.theme;
  let levels = LEVELS[theme];
  // The floor breathes through its contours' alpha (a uniform, which a motion signature sees);
  // light intensities are not material state.
  const apply = (b: number) => {
    sky.intensity = levels.sky * b;
    key.intensity = levels.key * b;
    rim.intensity = levels.rim * b;
    floorUniforms.uBreath.value = b;
  };
  const setTheme = (next: Theme) => {
    theme = next;
    levels = LEVELS[theme];
    sky.color.copy(look.colour(theme, own.colours.sky));
    sky.groundColor.copy(look.colour(theme, own.colours.ground));
    key.color.copy(look.colour(theme, own.colours.key));
    rim.color.copy(look.colour(theme, own.colours.rim));
    floorUniforms.uSurface.value.copy(look.colour(theme, own.colours.surface));
    floorUniforms.uContour.value.copy(look.colour(theme, own.colours.contour));
    specimenMaterial?.color.copy(look.colour(theme, own.colours.sky));
    apply(1);
  };
  setTheme(theme);

  /** The breath now, for a test to read. */
  let breath = 1;
  const contourAlpha = () => floorUniforms.uAlpha.value * floorUniforms.uBreath.value;
  // the radii the shader draws its contours at, read back from its uniform, in layout units
  const drawnRadii = () => [floorUniforms.uRadii.value.x, floorUniforms.uRadii.value.y, floorUniforms.uRadii.value.z].map((r) => Math.round((r / S) * 1000) / 1000);
  // floorEmissive: v1's Lambert emissive, gone with that material (v2 is unlit); the field stays, at 0
  group.userData.probe = () => ({
    breath, lights: { hemisphere: sky.intensity, key: key.intensity, rim: rim.intensity }, floorEmissive: 0,
    floor: { contourAlpha: contourAlpha(), radii: drawnRadii(), boundaries: floorUniforms.uSpokeCount.value },
  });
  attachLook(group, () => ({
    family: 'M03',
    theme,
    colours: { surface: own.colours.surface, contour: own.colours.contour },
    // the mark: a contour, drawn as the colour itself (no emission) at its alpha over the floor
    peak: { role: 'contour', colour: own.colours.contour, emission: 1, alpha: contourAlpha() },
    facts: {
      floorOpaque: !floorMaterial.transparent && floorMaterial.depthWrite,
      floorColour: own.colours.surface,
      contourAlpha: valueOf(P.contourAlpha),
      contourWidthPx: valueOf(P.contourWidthPx),
      // what the shader draws with (its uniforms), not the constants they were made from
      contourRadii: drawnRadii().join(','),
      wedgeBoundaries: floorUniforms.uSpokeCount.value,
      lit: false,
    },
    passes: { 'ambient-glow:floor': { opacity: P.floorAlpha.value, lineWidthPx: valueOf(P.contourWidthPx) } },
  }));

  let clock = 0;
  return {
    group,
    update(dt: number, state: AssetState) {
      if (state.reduced) breath = 1;
      else {
        clock = (clock + dt) % (AMBIENT_BREATH_PERIOD_S * 100);
        breath = 1 + BREATH_DEPTH * Math.sin((clock / AMBIENT_BREATH_PERIOD_S) * Math.PI * 2);
      }
      apply(breath);
    },
    setTheme,
    dispose() {
      group.clear();
      owned.forEach((each) => each.dispose());
    },
  };
};
