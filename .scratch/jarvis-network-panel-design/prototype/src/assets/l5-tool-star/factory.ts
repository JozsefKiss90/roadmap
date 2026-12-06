/**
 * L5.1 tool-star, with its standing statuses L6.1 to L6.5. Pure three.js, no React.
 *
 * - **Stars:** one InstancedMesh for every tool (about 850, one draw call). Each is an octahedral
 *   crystal, a little taller than wide, whose laser-edge outline is drawn in the same shader from
 *   per-vertex barycentrics, so the edges cost no extra call. It spins slowly on its own axis and
 *   ignites (grows in with a flash) on reveal and when its status becomes implemented.
 * - **Statuses** are instance states of that one mesh (form.ts gives the numbers):
 *   implemented (L6.1) full neon; raised (L6.2) the lift; catalogued (L6.3) an unlit crystal, edges
 *   at 25% (20% before the redesign); faint (L6.4) catalogued under Dim, smaller and see-through, faded out under Hide except
 *   the focused star; retired (L6.5) a desaturated crystal whose facets split apart.
 * - **Pillars (L6.2):** one InstancedMesh of laser light from the plane up to each raised star.
 * - **Strikes (L6.5):** one InstancedMesh, a dim red diagonal across each retired star.
 *
 * The meta prototype draws the three parts from three composition lines (L5.1 stars, L6.2 pillars,
 * L6.5 strikes) with `parts`; the lines of the statuses that live in the star shader (L6.1, L6.3,
 * L6.4) build with `sharedWith: 'L5.1'` and draw nothing. An asset page draws all three parts.
 *
 * Each instanced mesh names its elements in `userData.ids`; `group.userData.formOf(id)` reports
 * what is drawn for a star, read back from the instance buffers, for tests.
 *
 * The live legend (ticket 16, legend-match.ts): a hovered entry that matches a star highlights it as a
 * hover does; one that does not recedes it, and an isolated entry fades it further (opacity, edges,
 * pillar) and drops its strike. `group.userData.probe()` reports the last frame's reading.
 *
 * Redesign (ticket 21, spec D12 and D14 rows L5.1, L6.1 to L6.5): the same forms, drawn as glass.
 * An implemented star's face takes an alpha of its own, below its edge's; every edge is a line of
 * constant width on screen (the shared facet-edge chunk); a facet seen edge-on is a little brighter
 * (the shared Fresnel chunk); the pillar is fainter. Every number of the look comes from
 * src/look/assets/l5-tool-star.ts and the five l6-<status>.ts files, and the probe carries the look
 * report (`look`): `props.entry` names the registry entry a handle stands for.
 */
import * as THREE from 'three';
import type { AssetFactory, AssetProps, AssetState, NodeState, Theme } from '../../contract.ts';
import { polar, type Vec3 } from '../../layout/index.ts';
import { LEGEND_FADE, legendLook, legendRecorder } from '../../legend-match.ts';
import { ignition, type RevealState } from '../../effects/l9-reveal-sequence/timeline.ts';
import { attachLook, emissionOf, valueOf } from '../../look/index.ts';
import type { LookAuthor, PaletteName, PassOverride, PeakSpec } from '../../look/index.ts';
import starLook from '../../look/assets/l5-tool-star.ts';
import implementedLook from '../../look/assets/l6-implemented.ts';
import raisedLook from '../../look/assets/l6-raised.ts';
import cataloguedLook from '../../look/assets/l6-catalogued.ts';
import faintLook from '../../look/assets/l6-faint.ts';
import retiredLook from '../../look/assets/l6-retired.ts';
import { STAR_RADIUS, starForm, starHeight, type StarStatus } from './form.ts';

export type StarPart = 'stars' | 'pillars' | 'strikes';

/** The registry entries this one factory draws. */
export type StarEntry = 'L5.1' | 'L6.1' | 'L6.2' | 'L6.3' | 'L6.4' | 'L6.5';

/** One tool on the disc: its layout angle and radius, and its y-spread (status-independent). */
export interface StarPlace {
  id: string;
  a: number;
  r: number;
  spread: number;
  /** In [0, 1]; only read when `authorityGain` is set. */
  authority?: number;
  /** The status when the frame's state names none for this star. */
  status?: StarStatus;
}

export interface ToolStarProps extends AssetProps {
  stars: StarPlace[];
  /** Which parts this handle draws; all three if not given. */
  parts?: StarPart[];
  /** How catalogued stars are drawn: 'dim' (faint, the panel's Dim) or 'plain' (the bare L6.3 form). */
  catalogued?: 'dim' | 'plain';
  /** Lift implemented stars onto their pillars (L6.2). Off only to show L6.1 alone. */
  raise?: boolean;
  /** Size gain by authority, around the status size. 0 (the default) is the original rule. */
  authorityGain?: number;
  /** Seconds: replays every implemented star's ignite on this period (an asset-page demo of L6.1's ignite). */
  replayIgnite?: number;
  /** Draws nothing: the status is drawn by the named asset's shader (the meta prototype's L6.1, L6.3, L6.4). */
  sharedWith?: string;
  /**
   * The ids a focus relates to (its one-hop and two-hop neighbourhood, L7.2), or null when nothing
   * should dim. Under such a focus every other star dims and sinks a little (spec, story 31).
   */
  related?: (focus: string) => ReadonlySet<string> | null;
  /**
   * The registry entry this handle stands for: its look report (the probe's `look`) takes that
   * entry's family and its D12 mark as the peak. Not given, it follows the parts: pillars alone are
   * L6.2, strikes alone L6.5, anything else L5.1. Changes nothing that is drawn.
   */
  entry?: StarEntry;
}

/** What is drawn for one star, read back from the buffers. */
export interface DrawnForm {
  id: string;
  status: StarStatus;
  at: Vec3;
  /** Drawn size over an implemented star's (0 when hidden). */
  scale: number;
  edge: number;
  opacity: number;
  split: number;
  pillar: boolean;
  strike: boolean;
  /** 0 as drawn at rest, 1 fully dimmed and sunk (unrelated to the focus). */
  dimmed: number;
}

const IGNITE_S = 0.7;
const FADE_S = 0.25;
const SPIN = 0.35; // radians a second
const P = starLook.params, IMPLEMENTED = implementedLook.params, RAISED = raisedLook.params, RETIRED = retiredLook.params;
const HIGHLIGHT = valueOf(P.focusSize);
const STRETCH = 1.3; // the crystal's height over its width
const PILLAR_WIDTH = valueOf(RAISED.pillarWidth);
/**
 * The inradius of one of the crystal's facets, in the units of its half-width (1): the facet from
 * (1, 0, 0) through (0, STRETCH, 0) to (0, 0, 1), its area over its half-perimeter. Geometry, read
 * by the shader to size the edge on a small star.
 */
const FACET_INRADIUS = (() => {
  const ab = Math.hypot(1, STRETCH), ac = Math.SQRT2;
  const area = 0.5 * Math.hypot(STRETCH, 1, STRETCH);
  return area / ((2 * ab + ac) / 2);
})();
/** A float as a GLSL literal. */
const f = (x: number) => (Number.isInteger(x) ? x.toFixed(1) : String(x));
/** Under a focus, an unrelated star keeps this much of its opacity and edge, and of its height. */
export const UNRELATED = { opacity: 0.3, edge: 0.4, height: 0.65 } as const;
/** Seconds to dim and sink, or to return. */
export const DIM_S = 0.35;

/** A non-indexed octahedron with flat face normals and per-vertex barycentrics (for the edges). */
export function crystalGeometry(): THREE.BufferGeometry {
  const v = [[1, 0, 0], [-1, 0, 0], [0, STRETCH, 0], [0, -STRETCH, 0], [0, 0, 1], [0, 0, -1]];
  const faces = [[0, 2, 4], [4, 2, 1], [1, 2, 5], [5, 2, 0], [0, 4, 3], [4, 1, 3], [1, 5, 3], [5, 0, 3]];
  const position: number[] = [], normal: number[] = [], bary: number[] = [];
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3();
  for (const [i, j, k] of faces) {
    a.fromArray(v[i!]!); b.fromArray(v[j!]!); c.fromArray(v[k!]!);
    n.subVectors(c, b).cross(new THREE.Vector3().subVectors(a, b)).normalize();
    if (n.dot(a) < 0) n.negate();
    for (const p of [a, b, c]) { position.push(p.x, p.y, p.z); normal.push(n.x, n.y, n.z); }
    bary.push(1, 0, 0, 0, 1, 0, 0, 0, 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  g.setAttribute('bary', new THREE.Float32BufferAttribute(bary, 3));
  return g;
}

/** Two crossed vertical quads from y = -1 (the plane, once scaled) to y = 0 (the star). */
function pillarGeometry(): THREE.BufferGeometry {
  const w = PILLAR_WIDTH / 2, position: number[] = [], uv: number[] = [];
  for (const [dx, dz] of [[w, 0], [0, w]] as const) {
    const quad = [[-dx, -1, -dz, 0, 0], [dx, -1, dz, 1, 0], [dx, 0, dz, 1, 1], [-dx, -1, -dz, 0, 0], [dx, 0, dz, 1, 1], [-dx, 0, -dz, 0, 1]];
    for (const [x, y, z, u, t] of quad) { position.push(x!, y!, z!); uv.push(u!, t!); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return g;
}

/** A thin bar across the unit star, struck at 45°. */
function strikeGeometry(): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(2.7, 0.08, 0.08);
  g.rotateZ(Math.PI / 4);
  g.rotateY(-Math.PI / 10);
  return g;
}

const crystalVertex = /* glsl */ `
  attribute vec3 bary;
  attribute vec4 aForm;  // status, edge, opacity, split
  attribute vec4 aLife;  // flash, seed, highlight, faint
  uniform float uTime;
  uniform float uTargetPx;  // the height of the target being drawn, in its pixels
  varying vec3 vBary;
  varying vec3 vNormal;
  varying vec4 vForm;
  varying vec4 vLife;
  varying vec3 vViewNormal;
  varying vec3 vViewPosition;
  varying float vFacetPx;
  void main() {
    float ang = uTime * ${SPIN.toFixed(3)} + aLife.y * 6.2831853;
    float c = cos(ang), s = sin(ang);
    mat3 spin = mat3(c, 0.0, -s, 0.0, 1.0, 0.0, s, 0.0, c);
    vec3 p = spin * (position + normal * aForm.w);
    vNormal = spin * normal;
    vBary = bary;
    vForm = aForm;
    vLife = aLife;
    // an instance is a translation and a uniform scale, so its matrix turns a normal as it is
    vec4 mv = modelViewMatrix * instanceMatrix * vec4(p, 1.0);
    vViewNormal = mat3(modelViewMatrix) * mat3(instanceMatrix) * vNormal;
    vViewPosition = mv.xyz;
    gl_Position = projectionMatrix * mv;
    // the star's own size on screen, the same for every facet of it: a facet's inradius seen face-on,
    // in pixels (the crystal's unit facet inradius times its scale, projected at its centre)
    mat4 toView = modelViewMatrix * instanceMatrix;
    vec4 centre = projectionMatrix * toView * vec4(0.0, 0.0, 0.0, 1.0);
    vFacetPx = ${FACET_INRADIUS.toFixed(4)} * length(toView[0].xyz) * projectionMatrix[1][1] * 0.5 * uTargetPx / max(centre.w, 1e-6);
  }
`;

const crystalFragment = (glsl: { facetEdge: string; fresnel: string }) => /* glsl */ `
  uniform vec3 uCore;
  uniform vec3 uHot;
  uniform vec3 uEdge;
  uniform vec3 uCatalogued;
  uniform vec3 uFaint;
  uniform vec3 uRetired;
  uniform float uNeon;
  uniform float uGlow;
  uniform float uDetail;
  uniform float uEdgePx;      // the edge's core, in framebuffer pixels of the target being drawn
  uniform float uFeatherPx;   // its antialiasing falloff, in the same pixels
  uniform float uReachShare;  // the line reaches at most this share of the star's facet inradius on screen
  uniform float uFeatherFloorPx; // the feather never falls below this, in the target's pixels
  uniform float uFaceAlphaImplemented;  // each face's own alpha
  uniform float uFaceAlphaCatalogued;
  uniform float uFaceAlphaRetired;
  uniform float uEdgeOn;
  uniform float uFocusBoost;  // what a hover, a focus or a legend highlight adds to the edge
  varying vec3 vBary;
  varying vec3 vNormal;
  varying vec4 vForm;
  varying vec4 vLife;
  varying vec3 vViewNormal;
  varying vec3 vViewPosition;
  varying float vFacetPx;
  ${glsl.facetEdge}
  ${glsl.fresnel}
  void main() {
    float e = min(min(vBary.x, vBary.y), vBary.z);
    // on a star a few pixels across the line would fill its facets: its core is narrowed so that its
    // reach stays inside a share of the star's facet inradius (one value per star, so a facet seen
    // edge-on keeps the star's line), and its feather never drops below about a pixel, so the outline
    // stays closed. What the narrowed line gives up, an implemented face takes back as coverage (below)
    float narrow = min(1.0, uReachShare * vFacetPx / (0.5 * uEdgePx + uFeatherPx));
    float line = lookFacetEdge(vBary, uEdgePx * narrow, max(uFeatherPx * narrow, uFeatherFloorPx));
    float halo = (1.0 - smoothstep(0.0, ${f(valueOf(P.innerGlowReach))}, e)) * uDetail;
    float shade = ${f(valueOf(P.shadeFloor))} + ${f(1 - valueOf(P.shadeFloor))} * max(dot(normalize(vNormal), normalize(vec3(0.4, 0.85, 0.35))), 0.0);
    float glance = 1.0;
    float status = vForm.x;
    float level = vForm.y * (1.0 + uFocusBoost * vLife.z);
    vec3 core;
    vec3 edge;
    float faceAlpha;
    float fill = 0.0;            // how far the face moves to its edge: an implemented star too small for its line
    if (status > 1.5) {          // retired: cold grey glass, dull edges
      core = uRetired * shade * ${f(valueOf(RETIRED.face))};
      edge = uRetired * ${f(valueOf(RETIRED.edgeGain))};
      faceAlpha = uFaceAlphaRetired;
    } else if (status > 0.5) {   // implemented: the glow core behind a see-through face, full neon edges
      // the glow core, tinted toward the edge's green so the see-through face reads as green glass
      core = mix(mix(uCore, uHot, ${f(valueOf(IMPLEMENTED.coreHot))}), uEdge, ${f(valueOf(IMPLEMENTED.faceTint))}) * (${f(valueOf(IMPLEMENTED.coreFloor))} + ${f(1 - valueOf(IMPLEMENTED.coreFloor))} * shade) * uGlow * (1.0 + ${f(valueOf(P.focusCore) - 1)} * vLife.z);
      edge = uEdge * uNeon;
      faceAlpha = uFaceAlphaImplemented;
      // a facet seen edge-on is brighter (implemented only, so no other face rises above its edge)
      glance = 1.0 + uEdgeOn * lookFresnel(vViewNormal, -vViewPosition, ${f(valueOf(P.edgeOnPower))});
      // a star a few pixels across stays a solid point: its face becomes its edge as its line narrows
      fill = min(1.0, ${f(valueOf(P.smallFillGain))} * (1.0 - narrow));
    } else {                     // catalogued (faint under Dim): unlit
      core = mix(uCatalogued, uFaint, vLife.w) * shade;
      edge = uEdge * uNeon;
      faceAlpha = uFaceAlphaCatalogued;
    }
    vec3 lit = edge * level;
    float cover = max(line, fill);
    vec3 col = mix(core * glance, lit, cover) + lit * halo * ${f(valueOf(P.innerGlow))} * step(0.5, status) * step(status, 1.5);
    col += uHot * vLife.x * uNeon * ${f(valueOf(IMPLEMENTED.igniteFlash))};
    // the face's alpha is its own; the edge keeps the whole fragment's (the form's opacity)
    gl_FragColor = vec4(col, vForm.z * mix(faceAlpha, 1.0, cover));
    #include <colorspace_fragment>
  }
`;

const pillarVertex = /* glsl */ `
  attribute float aFade;
  varying vec2 vUv;
  varying float vFade;
  void main() {
    vUv = uv;
    vFade = aFade;
    gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
  }
`;

const pillarFragment = /* glsl */ `
  uniform vec3 uBeam;
  uniform float uGlow;
  uniform float uTime;
  uniform float uShimmer;
  uniform float uAlpha;
  varying vec2 vUv;
  varying float vFade;
  void main() {
    float across = pow(max(1.0 - abs(vUv.x - 0.5) * 2.0, 0.0), 1.5); // max: a NaN would smear through the bloom
    float up = mix(${f(valueOf(RAISED.foot))}, ${f(valueOf(RAISED.top))}, vUv.y) + ${f(valueOf(RAISED.cap))} * smoothstep(0.9, 1.0, vUv.y);
    float shimmer = 1.0 + uShimmer * ${f(valueOf(RAISED.shimmer))} * sin(vUv.y * 46.0 - uTime * 5.0);
    float a = across * up * shimmer * vFade * uAlpha;
    gl_FragColor = vec4(uBeam * uGlow * a, a);
    #include <colorspace_fragment>
  }
`;

export const ease = (k: number) => 1 - Math.pow(1 - k, 3);
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const seedOf = (id: string) => {
  let h = 2166136261;
  for (const c of id) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return ((h >>> 0) % 10000) / 10000;
};

/** The star's edge in a status, as the shader draws it: the neon level times the form's edge strength, at the form's opacity. */
const edgeOf = (status: StarStatus, catalogued: 'dim' | 'plain', boost = 1): PeakSpec => {
  const form = starForm(status, { catalogued });
  return status === 2
    ? { role: 'edge', colour: retiredLook.colours.crystal, emission: valueOf(RETIRED.edgeGain) * form.edge * boost, alpha: form.opacity }
    : { role: 'edge', colour: starLook.colours.edge, emission: emissionOf(IMPLEMENTED.edge) * form.edge * boost, alpha: form.opacity };
};
/** The pillar where it is brightest at rest (its foot, on its axis), and the strike. */
const PILLAR_PEAK: PeakSpec = { role: 'pillar', colour: raisedLook.colours.pillar, emission: emissionOf(RAISED.pillar), alpha: valueOf(RAISED.foot) * valueOf(RAISED.pillarAlpha) };
const STRIKE_PEAK: PeakSpec = { role: 'strike', colour: retiredLook.colours.strike, emission: valueOf(RETIRED.strikeEmission), alpha: valueOf(RETIRED.strikeAlpha) };
const ENTRY_LOOK = { 'L5.1': starLook, 'L6.1': implementedLook, 'L6.2': raisedLook, 'L6.3': cataloguedLook, 'L6.4': faintLook, 'L6.5': retiredLook } as const;
/** Each entry's D12 row (report.ts LUMINANCE_TABLE): its mark is the report's peak. L5.1 has no row of its own: its brightest mark is the implemented star. */
const ENTRY_ROW: Readonly<Record<StarEntry, string>> = { 'L5.1': 'implementedStar', 'L6.1': 'implementedStar', 'L6.2': 'raisedStar', 'L6.3': 'cataloguedStar', 'L6.4': 'faintStar', 'L6.5': 'retiredStar' };

/**
 * What the factory states for its look report (spec "The one seam, extended"). The states are the
 * D12 rows the star answers for, by row id, each computed from the forms table and the look files,
 * so they are what the shader draws; `focusedMark` is a hovered, focused or legend-highlighted
 * implemented star. The pillar and the strike are listed beside them.
 */
/** The shader's live values the report states: read from the material when there is one, so the report says what is drawn. */
interface LiveLook { faceAlphaImplemented: number; faceAlphaCatalogued: number; faceAlphaRetired: number; focusBoost: number; drawn?: DrawnPx }
/** The edge as last drawn, in the target's pixels: into a frame-sized target (share 1) and into a smaller one (the bloom source). */
interface DrawnEdge { edgePx: number; featherPx: number; pixelRatio: number; share: number }
interface DrawnPx { frame: DrawnEdge | null; reduced: DrawnEdge | null }
const LOOK_FILES: LiveLook = {
  faceAlphaImplemented: valueOf(IMPLEMENTED.faceAlpha), faceAlphaCatalogued: valueOf(cataloguedLook.params.faceAlpha),
  faceAlphaRetired: valueOf(RETIRED.faceAlpha), focusBoost: valueOf(P.focusBoost),
};

function lookAuthor(entry: StarEntry, theme: Theme, parts: ReadonlySet<StarPart>, instances: number, sharedWith?: string, live: LiveLook = LOOK_FILES): LookAuthor {
  const own = ENTRY_LOOK[entry];
  const states: Record<string, PeakSpec> = {
    implementedStar: edgeOf(1, 'dim'),
    raisedStar: edgeOf(1, 'dim'),
    cataloguedStar: edgeOf(0, 'plain'),
    faintStar: edgeOf(0, 'dim'),
    retiredStar: edgeOf(2, 'dim'),
    focusedMark: edgeOf(1, 'dim', live.focusBoost),
    pillar: PILLAR_PEAK,
    strike: STRIKE_PEAK,
  };
  const passes: Record<string, PassOverride> = {};
  // the edge is opaque (alpha 1 at rest); the face's own alpha is in the facts. lineWidthPx is the
  // line's core; its half-coverage width is core + feather (facts.edgeFeatherPx)
  if (parts.has('stars')) passes['tool-star:stars'] = { opacity: valueOf(IMPLEMENTED.edgeAlpha), lineWidthPx: valueOf(P.edgeWidthPx) };
  if (parts.has('pillars')) passes['tool-star:pillars'] = { opacity: PILLAR_PEAK.alpha };
  const colours: Record<string, PaletteName> = { ...starLook.colours, pillar: raisedLook.colours.pillar, strike: retiredLook.colours.strike };
  return {
    family: own.family,
    ...('alsoFamily' in own ? { alsoFamily: own.alsoFamily } : {}),
    theme,
    colours,
    peak: states[ENTRY_ROW[entry]]!,
    states,
    passes,
    facts: {
      entry,
      row: ENTRY_ROW[entry],
      ...(sharedWith === undefined ? {} : { sharedWith }),
      instances,
      faceAlpha: live.faceAlphaImplemented,
      faceAlphaCatalogued: live.faceAlphaCatalogued,
      faceAlphaRetired: live.faceAlphaRetired,
      edgeWidthPx: valueOf(P.edgeWidthPx),
      edgeLineWidthIs: 'core',
      edgeFeatherPx: valueOf(P.edgeFeatherPx),
      edgeReachShare: valueOf(P.edgeReachShare),
      // lineWidthPx (the pass) is the line's maximum: on a star whose facet inradius on screen is
      // below (core / 2 + feather) / edgeReachShare the core narrows, its feather is held at or above
      // edgeFeatherFloorPx device px, and an implemented face takes up the coverage (smallFillGain)
      edgeWidthIs: 'maximum; narrowed on small stars to edgeReachShare of the facet inradius',
      edgeFeatherFloorPx: valueOf(P.edgeFeatherFloorPx),
      smallFillGain: valueOf(P.smallFillGain),
      faceTint: valueOf(IMPLEMENTED.faceTint),
      // the edge as last drawn, in each target's own pixels: frame-sized (share 1) and smaller (the bloom source)
      ...(live.drawn?.frame ? { edgePxFrame: live.drawn.frame.edgePx, featherPxFrame: live.drawn.frame.featherPx, pixelRatioFrame: live.drawn.frame.pixelRatio } : {}),
      ...(live.drawn?.reduced ? { edgePxReduced: live.drawn.reduced.edgePx, featherPxReduced: live.drawn.reduced.featherPx, shareReduced: live.drawn.reduced.share } : {}),
      edgeOn: valueOf(P.edgeOn),
      edgeOnStatuses: 'implemented',
      focusBoost: live.focusBoost,
      // the high tier's inner glow lifts every implemented edge by this share, the reference and the
      // focused mark alike, and is left out of the indices (their ratio is unchanged)
      innerGlow: valueOf(P.innerGlow),
      igniteFlash: valueOf(IMPLEMENTED.igniteFlash),
      pillarAlpha: valueOf(RAISED.pillarAlpha),
      retiredEdgeEmission: valueOf(RETIRED.edgeGain) * valueOf(RETIRED.edge),
    },
  };
}

export const createToolStar: AssetFactory<ToolStarProps> = (props, look) => {
  const group = new THREE.Group();
  group.name = 'l5-tool-star';
  if (props.sharedWith) {
    // This status is an instance state of the star shader, drawn by the named asset.
    group.userData.sharedWith = props.sharedWith;
    group.userData.formOf = () => null;
    let shared: Theme = props.theme;
    attachLook(group, () => lookAuthor(props.entry ?? 'L5.1', shared, new Set(), 0, props.sharedWith));
    return { group, update() {}, setTheme(theme) { shared = theme; }, dispose() {} };
  }

  const parts = new Set<StarPart>(props.parts ?? ['stars', 'pillars', 'strikes']);
  const stars = props.stars;
  const n = stars.length;
  const ids = stars.map((s) => s.id);
  const indexOf = new Map(ids.map((id, i) => [id, i]));
  const catalogued = props.catalogued ?? 'dim';
  const raise = props.raise !== false;
  const gain = props.authorityGain ?? 0;
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const own = <T extends THREE.BufferGeometry>(g: T) => (geometries.push(g), g);
  const mat = <T extends THREE.Material>(m: T) => (materials.push(m), m);

  // ---- stars ----
  let starMesh: THREE.InstancedMesh | null = null;
  let aForm: THREE.InstancedBufferAttribute | null = null;
  let aLife: THREE.InstancedBufferAttribute | null = null;
  const crystalUniforms = {
    uCore: { value: new THREE.Color() }, uHot: { value: new THREE.Color() }, uEdge: { value: new THREE.Color() },
    uCatalogued: { value: new THREE.Color() }, uFaint: { value: new THREE.Color() }, uRetired: { value: new THREE.Color() },
    uNeon: { value: emissionOf(IMPLEMENTED.edge) }, uGlow: { value: emissionOf(IMPLEMENTED.core) }, uDetail: { value: 1 }, uTime: { value: 0 },
    uEdgePx: { value: valueOf(P.edgeWidthPx) }, uFeatherPx: { value: valueOf(P.edgeFeatherPx) }, uReachShare: { value: valueOf(P.edgeReachShare) },
    uFeatherFloorPx: { value: valueOf(P.edgeFeatherFloorPx) }, uTargetPx: { value: 1 },
    uFaceAlphaImplemented: { value: valueOf(IMPLEMENTED.faceAlpha) },
    uFaceAlphaCatalogued: { value: valueOf(cataloguedLook.params.faceAlpha) },
    uFaceAlphaRetired: { value: valueOf(RETIRED.faceAlpha) },
    uEdgeOn: { value: valueOf(P.edgeOn) }, uFocusBoost: { value: valueOf(P.focusBoost) - 1 },
  };
  const targetSize = new THREE.Vector2();
  const drawnPx: DrawnPx = { frame: null, reduced: null };
  if (parts.has('stars')) {
    const geometry = own(crystalGeometry());
    aForm = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4);
    aLife = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4);
    aForm.setUsage(THREE.DynamicDrawUsage);
    aLife.setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute('aForm', aForm);
    geometry.setAttribute('aLife', aLife);
    const material = mat(new THREE.ShaderMaterial({
      name: 'tool-star:crystal', uniforms: crystalUniforms, vertexShader: crystalVertex, fragmentShader: crystalFragment(look.glsl),
      transparent: true, depthWrite: true, toneMapped: false,
    }));
    starMesh = new THREE.InstancedMesh(geometry, material, n);
    starMesh.name = 'tool-star:stars';
    starMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    starMesh.frustumCulled = false;
    starMesh.userData.ids = ids;
    starMesh.layers.enable(look.layers.bloom);
    // The edge and its feather are CSS px on the display: in framebuffer pixels that is times the
    // pixel ratio, and times the share of the frame a smaller target holds (the half-size bloom source).
    starMesh.onBeforeRender = (renderer) => {
      const target = renderer.getRenderTarget();
      const frame = renderer.getDrawingBufferSize(targetSize).y;
      const share = target ? Math.min(1, target.height / Math.max(1, frame)) : 1;
      const scale = renderer.getPixelRatio() * share;
      crystalUniforms.uEdgePx.value = valueOf(P.edgeWidthPx) * scale;
      crystalUniforms.uFeatherPx.value = valueOf(P.edgeFeatherPx) * scale;
      crystalUniforms.uTargetPx.value = target ? target.height : frame;
      // what the last frame-sized target (share 1) and the last smaller one were drawn with, for the report
      drawnPx[share === 1 ? 'frame' : 'reduced'] = { edgePx: crystalUniforms.uEdgePx.value, featherPx: crystalUniforms.uFeatherPx.value, pixelRatio: renderer.getPixelRatio(), share };
    };
    group.add(starMesh);
  }

  // ---- pillars ----
  let pillarMesh: THREE.InstancedMesh | null = null;
  let aFade: THREE.InstancedBufferAttribute | null = null;
  const pillarIds: string[] = [];
  const pillarUniforms = { uBeam: { value: new THREE.Color() }, uGlow: { value: emissionOf(RAISED.pillar) }, uTime: { value: 0 }, uShimmer: { value: 1 }, uAlpha: { value: valueOf(RAISED.pillarAlpha) } };
  if (parts.has('pillars')) {
    const geometry = own(pillarGeometry());
    aFade = new THREE.InstancedBufferAttribute(new Float32Array(n), 1);
    aFade.setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute('aFade', aFade);
    const material = mat(new THREE.ShaderMaterial({
      name: 'tool-star:pillar', uniforms: pillarUniforms, vertexShader: pillarVertex, fragmentShader: pillarFragment,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false,
    }));
    pillarMesh = new THREE.InstancedMesh(geometry, material, Math.max(n, 1));
    pillarMesh.name = 'tool-star:pillars';
    pillarMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    pillarMesh.frustumCulled = false;
    pillarMesh.userData.ids = pillarIds;
    pillarMesh.layers.enable(look.layers.bloom);
    group.add(pillarMesh);
  }

  // ---- strikes ----
  let strikeMesh: THREE.InstancedMesh | null = null;
  const strikeIds: string[] = [];
  const strikeMaterial = new THREE.MeshBasicMaterial({ name: 'tool-star:strike', toneMapped: false });
  if (parts.has('strikes')) {
    strikeMesh = new THREE.InstancedMesh(own(strikeGeometry()), mat(strikeMaterial), Math.max(n, 1));
    strikeMesh.name = 'tool-star:strikes';
    strikeMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    strikeMesh.frustumCulled = false;
    strikeMesh.userData.ids = strikeIds;
    group.add(strikeMesh);
  } else strikeMaterial.dispose();

  let painted: Theme = props.theme;
  const setTheme = (theme: Theme) => {
    painted = theme;
    // v2 (ticket 19, the owner's call): green, so the tools stand out from the violet scene
    crystalUniforms.uCore.value.copy(look.colour(theme, starLook.colours.core));
    crystalUniforms.uHot.value.copy(look.colour(theme, starLook.colours.hot));
    crystalUniforms.uEdge.value.copy(look.colour(theme, starLook.colours.edge));
    crystalUniforms.uCatalogued.value.copy(look.colour(theme, starLook.colours.catalogued));
    crystalUniforms.uFaint.value.copy(look.colour(theme, starLook.colours.faint));
    crystalUniforms.uRetired.value.copy(look.colour(theme, starLook.colours.retired));
    pillarUniforms.uBeam.value.copy(look.colour(theme, raisedLook.colours.pillar));
    strikeMaterial.color.copy(look.colour(theme, retiredLook.colours.strike));
  };
  setTheme(props.theme);
  const live = (): LiveLook => (starMesh ? {
    faceAlphaImplemented: crystalUniforms.uFaceAlphaImplemented.value, faceAlphaCatalogued: crystalUniforms.uFaceAlphaCatalogued.value,
    faceAlphaRetired: crystalUniforms.uFaceAlphaRetired.value, focusBoost: 1 + crystalUniforms.uFocusBoost.value,
    drawn: { frame: drawnPx.frame && { ...drawnPx.frame }, reduced: drawnPx.reduced && { ...drawnPx.reduced } },
  } : LOOK_FILES);
  attachLook(group, () => lookAuthor(props.entry ?? (parts.size === 1 && parts.has('pillars') ? 'L6.2' : parts.size === 1 && parts.has('strikes') ? 'L6.5' : 'L5.1'), painted, parts, n, undefined, live()));

  // ---- per-star state that outlives a frame ----
  const lastStatus = new Int8Array(n).fill(-1);
  const sinceImplemented = new Float32Array(n).fill(Infinity); // seconds since the status became implemented
  const fade = new Float32Array(n).fill(-1); // 1 shown, 0 hidden; -1 before the first frame
  const pillarOf = new Uint8Array(n);
  const strikeOf = new Uint8Array(n);
  const dimOf = new Float32Array(n).fill(-1); // 0 at rest, 1 dimmed and sunk; -1 before the first frame
  let focusSeen: string | null = null, related: ReadonlySet<string> | null = null;
  let clock = 0, replayClock = 0;
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3();
  const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
  const legend = legendRecorder();

  function update(dt: number, state: AssetState) {
    const reduced = state.reduced;
    const nodes = state.nodes ?? {};
    const step = reduced ? 0 : dt;
    if (!reduced) clock += dt;
    crystalUniforms.uTime.value = reduced ? 0 : clock;
    pillarUniforms.uTime.value = reduced ? 0 : clock;
    crystalUniforms.uDetail.value = state.tier === 'low' ? 0 : 1;
    pillarUniforms.uShimmer.value = state.tier === 'low' || reduced ? 0 : 1;
    let replay = false;
    if (props.replayIgnite && !reduced) {
      replayClock += dt;
      if (replayClock >= props.replayIgnite) { replayClock = 0; replay = true; }
    }
    pillarIds.length = 0;
    strikeIds.length = 0;
    const focus = state.focus ?? '';
    if (focus !== focusSeen) { focusSeen = focus; related = focus && props.related ? props.related(focus) : null; }
    legend.begin();
    for (let i = 0; i < n; i++) {
      const star = stars[i]!;
      const node: NodeState | undefined = nodes[star.id];
      const status = (node?.status ?? star.status ?? 0) as StarStatus;
      const hidden = !!node?.hidden;
      // ignite when the status becomes implemented (not on the first frame: the reveal covers that)
      if (lastStatus[i] !== -1 && lastStatus[i] !== status && status === 1) sinceImplemented[i] = 0;
      if (replay && status === 1) sinceImplemented[i] = 0;
      lastStatus[i] = status;
      sinceImplemented[i] = reduced ? Infinity : sinceImplemented[i]! + step;
      // fade on the Hide toggle
      const target = hidden ? 0 : 1;
      if (fade[i]! < 0 || reduced) fade[i] = target;
      else fade[i] = target > fade[i]! ? Math.min(target, fade[i]! + dt / FADE_S) : Math.max(target, fade[i]! - dt / FADE_S);
      // the reveal (L9.3): from the centre outward, or the carried-over sweep round the disc
      const revealK = ignition(state as RevealState, star.a, star.r);
      const igniteK = Math.min(revealK, clamp01(sinceImplemented[i]! / IGNITE_S));
      const form = starForm(status, { catalogued, raise });
      const legendView = legendLook(state, { id: star.id, kind: 'tool', code: 'L5.1', node: { status, live: node?.live ?? 0 } });
      const dim = LEGEND_FADE[legendView.level];
      const on = state.hover === star.id || state.focus === star.id || legendView.lit;
      const authority = gain ? 1 + gain * ((star.authority ?? 0.5) - 0.5) : 1;
      const size = STAR_RADIUS * form.scale * authority * (on ? HIGHLIGHT : 1) * fade[i]! * (0.3 + 0.7 * ease(igniteK));
      // under a focus, stars outside its neighbourhood dim and sink
      const dimTarget = related && !related.has(star.id) ? 1 : 0;
      if (dimOf[i]! < 0 || reduced) dimOf[i] = dimTarget;
      else dimOf[i] = dimTarget > dimOf[i]! ? Math.min(dimTarget, dimOf[i]! + dt / DIM_S) : Math.max(dimTarget, dimOf[i]! - dt / DIM_S);
      const d = ease(dimOf[i]!);
      const at = polar(star.a, star.r, starHeight(status, star.spread, { raise }) * (1 - (1 - UNRELATED.height) * d));
      const visible = size > 0 && revealK > 0;
      pillarOf[i] = visible && form.pillar ? 1 : 0;
      strikeOf[i] = visible && form.strike ? 1 : 0;
      if (starMesh ? visible : pillarMesh ? pillarOf[i] : strikeOf[i]) legend.note(star.id, legendView);
      if (legendView.level === 2) strikeOf[i] = 0; // isolated away: the strike goes, the faded star stays
      if (starMesh) {
        if (visible) starMesh.setMatrixAt(i, m.compose(p.set(at[0], at[1], at[2]), q.identity(), s.setScalar(size)));
        else starMesh.setMatrixAt(i, ZERO);
        aForm!.setXYZW(i, status, form.edge * dim * (1 - (1 - UNRELATED.edge) * d), form.opacity * fade[i]! * dim * (1 - (1 - UNRELATED.opacity) * d), form.split);
        aLife!.setXYZW(i, Math.sin(Math.PI * igniteK) * (igniteK < 1 ? 1 : 0), seedOf(star.id), on ? 1 : 0, catalogued === 'dim' && status === 0 ? 1 : 0);
      }
      if (pillarMesh && pillarOf[i]) {
        const k = pillarIds.length;
        pillarMesh.setMatrixAt(k, m.compose(p.set(at[0], at[1], at[2]), q.identity(), s.set(1, at[1], 1)));
        aFade!.setX(k, fade[i]! * ease(igniteK) * dim * (1 - (1 - UNRELATED.opacity) * d));
        pillarIds.push(star.id);
      }
      if (strikeMesh && strikeOf[i]) {
        const k = strikeIds.length;
        strikeMesh.setMatrixAt(k, m.compose(p.set(at[0], at[1], at[2]), q.identity(), s.setScalar(STAR_RADIUS * form.scale * fade[i]!)));
        strikeIds.push(star.id);
      }
    }
    legend.end();
    if (starMesh) {
      starMesh.instanceMatrix.needsUpdate = true;
      aForm!.needsUpdate = true;
      aLife!.needsUpdate = true;
      starMesh.boundingSphere = null;
    }
    if (pillarMesh) {
      pillarMesh.count = pillarIds.length;
      pillarMesh.visible = pillarIds.length > 0;
      pillarMesh.instanceMatrix.needsUpdate = true;
      aFade!.needsUpdate = true;
    }
    if (strikeMesh) {
      strikeMesh.count = strikeIds.length;
      strikeMesh.visible = strikeIds.length > 0;
      strikeMesh.instanceMatrix.needsUpdate = true;
    }
  }

  /** What is drawn for one star, read back from the instance buffers. */
  function formOf(id: string): DrawnForm | null {
    const i = indexOf.get(id);
    if (i === undefined || !starMesh) return null;
    starMesh.getMatrixAt(i, m);
    m.decompose(p, q, s);
    const scale = Math.hypot(m.elements[0]!, m.elements[1]!, m.elements[2]!) / STAR_RADIUS;
    return {
      id, status: aForm!.getX(i) as StarStatus, at: [p.x, p.y, p.z], scale,
      edge: aForm!.getY(i), opacity: aForm!.getZ(i), split: aForm!.getW(i),
      pillar: pillarOf[i] === 1, strike: strikeOf[i] === 1, dimmed: Math.max(0, dimOf[i]!),
    };
  }
  group.userData.formOf = formOf;
  group.userData.probe = () => ({ legend: legend.report() });

  return {
    group,
    update,
    setTheme,
    ...(starMesh ? { pick: [starMesh] } : {}),
    dispose() {
      group.clear();
      geometries.forEach((g) => g.dispose());
      materials.forEach((x) => x.dispose());
    },
  };
};
