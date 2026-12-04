/**
 * L1.4 rim v2 (changed by the owner, 2026-12-04, ticket 19): "a carved obsidian circular arch". v1
 * was a flat glowing magenta-to-cyan band on the plane; v2 is a full ring round the disc whose
 * cross-section is a carved, arched moulding (arc.ts archProfile: plinth steps, ledges, a cove, a
 * half-round bead with a channel cut along its crest), standing on y = 0 between the two dotted
 * orbits, clear of the sigil bezel and the cluster gems.
 *
 * Two draw calls:
 * - **The body**, opaque obsidian glass in the Obelisk tokens (DESIGN.md; archBody, archTop,
 *   archSide, archRim, archRimLit, archSheen): a near-black body, lit top and side faces, a glossy
 *   studio streak and hard specular from a fixed key, a cool Fresnel rim, crisp carved edges where
 *   the profile's runs meet. On the base layer only: it never blooms.
 * - **The edge line**, one thin steel line on the inner ledge, facing the disc (archEdgeLine), the only part on the bloom
 *   layer. A faint glint travels slowly round it, carving light (a full turn in 60 seconds; still
 *   under reduced motion).
 *
 * Hovering a tier tints that tier's arc: the crest channel fills with a soft gold and the edge line
 * turns gold over the arc. The tint eases in and out, or is instant under reduced motion. The low
 * tier drops the studio streak.
 *
 * `group.userData.probe()` reports which arc is tinted now (its tier id, once the tint is past
 * half), the arc's angles, the tint's strength, the glint's phase, the ring and the profile.
 */
import * as THREE from 'three';
import type { AssetFactory, AssetProps, AssetState, Theme } from '../../contract.ts';
import { S } from '../../layout/index.ts';
import { ARCH_HEIGHT, RIM_BAND, archProfile, hoveredArc, type ProfileRun, type RimArc } from './arc.ts';

export interface RimGlowProps extends AssetProps {
  /** The layout maths' wedges: a hovered tier's wedge is the arc the rim tints. */
  wedges: readonly { id: string; a0: number; a1: number; notes?: boolean }[];
}

const GLINT_PERIOD_S = 60;
/** How fast the hover tint follows (per second). */
const TINT_RATE = 9;
/** Segments round the ring. */
const SEGMENTS = 256;
/** The key light the obsidian mirrors (world direction, toward the light). */
const KEY = new THREE.Vector3(-0.35, 0.85, 0.4).normalize();
/** The edge line's lift off its ledge. */
const LINE_LIFT = 0.0008;

/** Revolves profile runs about y: each run its own smooth strip, so run joins are hard carved edges. */
export function revolve(runs: readonly ProfileRun[], segments = SEGMENTS, lift = 0): THREE.BufferGeometry {
  const position: number[] = [], normal: number[] = [], part: number[] = [], index: number[] = [];
  for (const run of runs) {
    const pts = run.pts.map(([r, y]) => [r * S, y + lift] as const);
    const base = position.length / 3;
    const n2 = pts.map((_, i) => {
      const p = pts[Math.max(0, i - 1)]!, q = pts[Math.min(pts.length - 1, i + 1)]!;
      const dr = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dr, dy) || 1;
      return [-dy / l, dr / l] as const; // left of the inner-to-outer walk: out of the solid
    });
    for (let j = 0; j <= segments; j++) {
      const a = (j / segments) * Math.PI * 2, sa = Math.sin(a), ca = Math.cos(a);
      pts.forEach(([r, y], i) => {
        position.push(r * sa, y, -r * ca);
        const [nr, ny] = n2[i]!;
        normal.push(nr * sa, ny, -nr * ca);
        part.push(run.part);
      });
    }
    const k = pts.length;
    for (let j = 0; j < segments; j++) {
      for (let i = 0; i < k - 1; i++) {
        const v = base + j * k + i, w = v + k;
        index.push(v, w, v + 1, v + 1, w, w + 1);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  g.setAttribute('aPart', new THREE.Float32BufferAttribute(part, 1));
  g.setIndex(index);
  g.computeBoundingBox();
  g.computeBoundingSphere();
  return g;
}

const vertexShader = /* glsl */ `
  attribute float aPart;
  varying vec3 vNormal;
  varying vec3 vWorld;
  varying vec2 vPlane;
  varying float vPart;
  void main() {
    vPart = aPart;
    vPlane = position.xz;
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorld = world.xyz;
    vNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

/** The tier arc a hover tints: 1 inside [uArc.x, uArc.y], soft at its ends. */
const arcGlsl = /* glsl */ `
  #define TAU 6.283185307179586
  float inArc(vec2 plane, vec2 arc) {
    float a = mod(atan(plane.x, -plane.y) + TAU, TAU);
    return smoothstep(arc.x - 0.012, arc.x + 0.012, a) * (1.0 - smoothstep(arc.y - 0.012, arc.y + 0.012, a));
  }
`;

const bodyFragment = /* glsl */ `
  uniform vec3 uBody;
  uniform vec3 uTop;
  uniform vec3 uSide;
  uniform vec3 uRim;
  uniform vec3 uRimLit;
  uniform vec3 uSheen;
  uniform vec3 uTint;
  uniform vec3 uKey;
  uniform vec2 uArc;
  uniform float uHover;
  uniform float uDetail;
  varying vec3 vNormal;
  varying vec3 vWorld;
  varying vec2 vPlane;
  varying float vPart;
  ${arcGlsl}
  void main() {
    vec3 N = normalize(vNormal);
    vec3 V = normalize(cameraPosition - vWorld);
    // the faces: near-black glass, the top faces a shade lighter than the sides
    vec3 col = mix(uSide, uTop, smoothstep(0.25, 0.95, N.y));
    col = mix(uBody, col, 0.85) * (0.7 + 0.5 * max(dot(N, uKey), 0.0));
    // polish: a studio softbox streak and a hard specular, mirrored off the glass
    vec3 R = reflect(-V, N);
    float streak = smoothstep(0.5, 0.56, R.y) * (1.0 - smoothstep(0.7, 0.8, R.y));
    col += uSheen * streak * 0.16 * uDetail;
    col += uSheen * pow(max(dot(R, uKey), 0.0), 220.0) * 1.4;
    // the cool rim of polished stone where it turns from the eye
    float fresnel = pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 4.0);
    col += mix(uRim, uRimLit, smoothstep(0.0, 0.8, N.y)) * fresnel * 0.3;
    // the crest channel: cut deeper (darker); a hovered tier's arc fills it with soft gold
    if (vPart > 1.5 && vPart < 2.5) {
      col *= 0.55;
      col = mix(col, uTint * 0.75, inArc(vPlane, uArc) * uHover * 0.85);
    }
    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
  }
`;

const lineFragment = /* glsl */ `
  uniform vec3 uLine;
  uniform vec3 uTint;
  uniform vec2 uArc;
  uniform float uHover;
  uniform float uPhase;
  uniform float uLevel;
  varying vec3 vNormal;
  varying vec3 vWorld;
  varying vec2 vPlane;
  varying float vPart;
  ${arcGlsl}
  void main() {
    float a = mod(atan(vPlane.x, -vPlane.y) + TAU, TAU);
    // carving light: one faint glint travelling slowly round the line
    float d = abs(mod(a - uPhase + 3.14159265, TAU) - 3.14159265);
    float glint = 0.6 * exp(-d * d / 0.08);
    float tint = inArc(vPlane, uArc) * uHover;
    vec3 col = mix(uLine, uTint * 1.25, tint) * uLevel * (1.0 + glint + 0.6 * tint);
    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
  }
`;

export const createRimGlow: AssetFactory<RimGlowProps> = (props, look) => {
  const profile = archProfile();
  const bodyGeometry = revolve(profile);
  const lineGeometry = revolve(profile.filter((run) => run.part === 3), SEGMENTS, LINE_LIFT);
  const shared = {
    uTint: { value: new THREE.Color() },
    uArc: { value: new THREE.Vector2(0, 0) },
    uHover: { value: 0 },
  };
  const bodyUniforms = {
    ...shared,
    uBody: { value: new THREE.Color() },
    uTop: { value: new THREE.Color() },
    uSide: { value: new THREE.Color() },
    uRim: { value: new THREE.Color() },
    uRimLit: { value: new THREE.Color() },
    uSheen: { value: new THREE.Color() },
    uKey: { value: KEY.clone() },
    uDetail: { value: 1 },
  };
  const lineUniforms = {
    ...shared,
    uLine: { value: new THREE.Color() },
    uPhase: { value: 0 },
    uLevel: { value: 0.45 },
  };
  // the body: opaque obsidian, writes depth, base layer only
  const bodyMaterial = new THREE.ShaderMaterial({
    name: 'rim-arch:body', uniforms: bodyUniforms, vertexShader, fragmentShader: bodyFragment,
    transparent: false, depthWrite: true, toneMapped: false,
  });
  // the edge line: additive on its ledge, the only part the bloom sees
  const lineMaterial = new THREE.ShaderMaterial({
    name: 'rim-arch:edge-line', uniforms: lineUniforms, vertexShader, fragmentShader: lineFragment,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
    polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
  });
  const body = new THREE.Mesh(bodyGeometry, bodyMaterial);
  body.name = 'rim-arch:body';
  body.layers.set(look.layers.base);
  const line = new THREE.Mesh(lineGeometry, lineMaterial);
  line.name = 'rim-arch:edge-line';
  line.renderOrder = 4;
  line.layers.set(look.layers.base);
  line.layers.enable(look.layers.bloom); // only the neon edge line blooms (L9.1, ticket 17)
  const group = new THREE.Group();
  group.name = 'l1-rim-glow';
  group.add(body, line);

  const setTheme = (theme: Theme) => {
    bodyUniforms.uBody.value.copy(look.colour(theme, 'archBody'));
    bodyUniforms.uTop.value.copy(look.colour(theme, 'archTop'));
    bodyUniforms.uSide.value.copy(look.colour(theme, 'archSide'));
    bodyUniforms.uRim.value.copy(look.colour(theme, 'archRim'));
    bodyUniforms.uRimLit.value.copy(look.colour(theme, 'archRimLit'));
    bodyUniforms.uSheen.value.copy(look.colour(theme, 'archSheen'));
    lineUniforms.uLine.value.copy(look.colour(theme, 'archEdgeLine'));
    shared.uTint.value.copy(look.colour(theme, 'tierGoldEdge'));
  };
  setTheme(props.theme);

  /** The arc tinted now (kept while the tint fades out). */
  let arc: RimArc | null = null;
  let hovered: RimArc | null = null;
  group.userData.probe = () => ({
    tinted: arc && shared.uHover.value > 0.5 ? arc.id : null,
    hovered: hovered?.id ?? null,
    arc: arc ? [arc.a0, arc.a1] : null,
    strength: shared.uHover.value,
    phase: lineUniforms.uPhase.value,
    band: { ...RIM_BAND },
    arch: {
      height: ARCH_HEIGHT,
      runs: profile.length,
      carved: profile.filter((run) => run.part === 2).length,
      body: { opaque: !bodyMaterial.transparent && bodyMaterial.depthWrite, bloom: body.layers.isEnabled(look.layers.bloom) },
      line: { bloom: line.layers.isEnabled(look.layers.bloom) },
    },
  });

  let clock = 0;
  return {
    group,
    update(dt: number, state: AssetState) {
      bodyUniforms.uDetail.value = state.tier === 'low' ? 0 : 1;
      hovered = hoveredArc(props.wedges, state.hover);
      if (hovered) {
        arc = hovered;
        shared.uArc.value.set(arc.a0, arc.a1);
      }
      const target = hovered ? 1 : 0;
      if (state.reduced) shared.uHover.value = target;
      else {
        shared.uHover.value += (target - shared.uHover.value) * (1 - Math.exp(-TINT_RATE * dt));
        if (Math.abs(shared.uHover.value - target) < 1e-3) shared.uHover.value = target;
        clock = (clock + dt) % GLINT_PERIOD_S;
        lineUniforms.uPhase.value = (clock / GLINT_PERIOD_S) * Math.PI * 2;
      }
    },
    setTheme,
    dispose() {
      group.remove(body, line);
      bodyGeometry.dispose();
      lineGeometry.dispose();
      bodyMaterial.dispose();
      lineMaterial.dispose();
    },
  };
};
