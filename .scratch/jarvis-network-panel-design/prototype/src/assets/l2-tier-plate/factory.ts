/**
 * L2.1 tier-plate: the tier galaxies' ground. One thin bevelled annular sector of obsidian glass per
 * tier wedge, and one for the notes wedge (9 meshes, 9 draw calls), the top face at y = 0 and the
 * thickness below it.
 *
 * Look (one self-lit shader, colours only from the shared look): dark glass with a slow specular
 * sheen and a faint inner glow; alternate wedges a shade apart (plateGlass, plateGlassAlt), the notes
 * wedge papyrus-tinted (notesPlate); a bevel that catches a violet edge light (plateEdge).
 *
 * States, per wedge (states.ts): idle; hover (a band of light sweeps across the wedge, then repeats
 * while it is hovered, and the glass lifts); focused (the glass lifts further and its edges glow);
 * dimmed (another tier is focused). Motion: the idle sheen drifts slowly; the reveal settles each
 * plate up into place, staggered (MetaState.reveal, 0 to 1; absent means 1). Under reduced motion
 * nothing moves: no sheen drift, no sweep (the hover lift stays), and state changes are instant.
 * The low tier drops the sheen and the sweep's slant.
 *
 * Picking: each tier's mesh names its tier in `userData.id` (the notes wedge is not a pick target).
 */
import * as THREE from 'three';
import type { AssetFactory, AssetProps, AssetState, Theme } from '../../contract.ts';
import { polar, RADII, S, type Wedge } from '../../layout/index.ts';
import { legendLook, legendRecorder } from '../../legend-match.ts';
import { approach, wedgeLook, wedgeSubject } from './states.ts';

export interface TierPlateProps extends AssetProps {
  /** The tier wedges and the notes wedge, as galaxyLayout() gives them. */
  wedges: readonly Wedge[];
}

/** Plate thickness, and its bevel, in world units. */
const THICK = 0.12;
const BEVEL = 0.018;
/** One sweep crosses a wedge in this long; while hovered, it repeats this often. */
const SWEEP_S = 0.9;
const SWEEP_EVERY_S = 2.6;
/** The idle sheen's slow turn. */
const SHEEN_PERIOD_S = 48;
/** How long hover, focus and dim take to settle. */
const SETTLE_S = 0.35;
/** The reveal: how far below the plane a plate starts. */
const REVEAL_DROP = 0.5;

const vertexShader = /* glsl */ `
  varying vec3 vWorld;
  varying vec3 vNormal;
  varying vec3 vLocal;
  void main() {
    vLocal = position;
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorld = world.xyz;
    vNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

const fragmentShader = /* glsl */ `
  uniform vec3 uBase;
  uniform vec3 uEdge;
  uniform vec3 uGlow;
  uniform float uA0;
  uniform float uA1;
  uniform float uR0;
  uniform float uR1;
  uniform float uHover;
  uniform float uFocus;
  uniform float uDim;
  uniform float uSweep;
  uniform float uSheen;
  uniform float uDetail;
  uniform float uGlowLevel;
  varying vec3 vWorld;
  varying vec3 vNormal;
  varying vec3 vLocal;

  void main() {
    vec3 n = normalize(vNormal);
    vec3 v = normalize(cameraPosition - vWorld);
    float r = length(vLocal.xz);
    float a = atan(vLocal.x, -vLocal.z);
    if (a < 0.0) a += 6.28318530718;
    float t = clamp((a - uA0) / (uA1 - uA0), 0.0, 1.0);
    float u = clamp((r - uR0) / (uR1 - uR0), 0.0, 1.0);
    float top = smoothstep(0.85, 0.98, n.y);

    // obsidian: dark body, a fresnel rim of edge light, a glint from a slowly turning key
    float fres = pow(1.0 - max(dot(n, v), 0.0), 3.0);
    vec3 key = normalize(vec3(sin(uSheen) * 0.8, 1.1, -0.6 + cos(uSheen) * 0.5));
    float glint = pow(max(dot(reflect(-v, n), key), 0.0), 60.0) * uDetail;
    vec3 col = uBase * (0.85 + 0.15 * u);
    col += uGlow * (1.0 - smoothstep(0.0, 0.35, u)) * 0.35;            // faint inner glow
    col += uEdge * fres * mix(0.9, 0.35, top);                          // bevel and rim catch the edge light
    col += uEdge * glint * 0.5;

    // the wedge's edges on the top face, in world units
    float dEdge = min(min((a - uA0) * r, (uA1 - a) * r), min(r - uR0, uR1 - r));
    float edge = (1.0 - smoothstep(0.0, 0.05, dEdge)) * top;

    // hover: the glass lifts; a band of light sweeps across, slanted along the radius
    col += uGlow * uHover * 0.3;
    float band = t + (u - 0.5) * 0.18 * uDetail - uSweep;
    float sweep = exp(-band * band / 0.006) * step(-0.5, uSweep) * top;
    col += (uGlow * 1.6 + uEdge * 0.6) * sweep * uGlowLevel * 0.6;

    // focus: the glass lifts further, the edges glow
    col += uGlow * uFocus * 0.9;
    col += uEdge * edge * (0.25 + uFocus * uGlowLevel * 0.9 + uHover * 0.3);

    col *= 1.0 - 0.5 * uDim;
    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
  }
`;

/** A flat annular sector in the shape's (x, y) plane: x = r sin a, y = r cos a (world units). */
function sector(r0: number, r1: number, a0: number, a1: number): THREE.Shape {
  const shape = new THREE.Shape(), steps = Math.max(8, Math.ceil((a1 - a0) / 0.02));
  const at = (r: number, a: number): [number, number] => [r * Math.sin(a), r * Math.cos(a)];
  shape.moveTo(...at(r1, a0));
  for (let i = 1; i <= steps; i++) shape.lineTo(...at(r1, a0 + ((a1 - a0) * i) / steps));
  for (let i = steps; i >= 0; i--) shape.lineTo(...at(r0, a0 + ((a1 - a0) * i) / steps));
  shape.closePath();
  return shape;
}

/** The plate's solid: extruded down from y = 0, its bevel kept inside the wedge's outline. */
function plateGeometry(w: Wedge): THREE.BufferGeometry {
  const geometry = new THREE.ExtrudeGeometry(sector(RADII.plateInner * S, RADII.plateOuter * S, w.a0, w.a1), {
    depth: THICK, bevelEnabled: true, bevelThickness: BEVEL, bevelSize: BEVEL, bevelOffset: -BEVEL, bevelSegments: 2, curveSegments: 1,
  });
  // the shape's +y becomes world −z, the extrusion's +z becomes world +y
  geometry.rotateX(-Math.PI / 2);
  geometry.computeBoundingBox();
  geometry.translate(0, -geometry.boundingBox!.max.y, 0);
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  return geometry;
}

export const createTierPlate: AssetFactory<TierPlateProps> = (props, look) => {
  const group = new THREE.Group();
  group.name = 'l2-tier-plate';
  const ids = props.wedges.map((w) => w.id);
  let theme: Theme = props.theme;

  const plates = props.wedges.map((w, i) => {
    const geometry = plateGeometry(w);
    const uniforms = {
      uBase: { value: new THREE.Color() },
      uEdge: { value: new THREE.Color() },
      uGlow: { value: new THREE.Color() },
      uA0: { value: w.a0 },
      uA1: { value: w.a1 },
      uR0: { value: RADII.plateInner * S },
      uR1: { value: RADII.plateOuter * S },
      uHover: { value: 0 },
      uFocus: { value: 0 },
      uDim: { value: 0 },
      uSweep: { value: -1 },
      uSheen: { value: 0 },
      uDetail: { value: 1 },
      uGlowLevel: { value: look.emissive.glow },
    };
    const material = new THREE.ShaderMaterial({ name: `tier-plate ${w.id}`, uniforms, vertexShader, fragmentShader, toneMapped: false });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = `tier-plate ${w.id}`;
    mesh.layers.set(look.layers.base);
    // the tier's id, and an anchor in the group's frame for the meta prototype's measures
    mesh.userData = { id: w.id, anchor: polar((w.a0 + w.a1) / 2, RADII.tierAnchor, 0) };
    group.add(mesh);
    const base = w.notes ? 'notesPlate' : i % 2 ? 'plateGlassAlt' : 'plateGlass';
    return { w, i, base, mesh, geometry, material, uniforms, hover: 0, sweepClock: -1 };
  });

  const setTheme = (next: Theme) => {
    theme = next;
    for (const p of plates) {
      p.uniforms.uBase.value.copy(look.colour(theme, p.base));
      p.uniforms.uEdge.value.copy(look.colour(theme, 'plateEdge'));
      p.uniforms.uGlow.value.copy(look.colour(theme, 'plateGlow'));
    }
  };
  setTheme(theme);

  // read-only, for a test hook: each wedge's lift, sweep and height now
  group.userData.state = () => Object.fromEntries(plates.map((p) => [p.w.id, {
    hover: p.uniforms.uHover.value, focus: p.uniforms.uFocus.value, dim: p.uniforms.uDim.value, sweep: p.uniforms.uSweep.value, y: p.mesh.position.y,
  }]));

  // the live legend (ticket 16): how each wedge read in the last frame
  const legend = legendRecorder();
  group.userData.probe = () => ({ legend: legend.report() });

  let sheenClock = 0;
  return {
    group,
    pick: plates.filter((p) => !p.w.notes).map((p) => p.mesh),
    update(dt: number, state: AssetState) {
      const reduced = state.reduced;
      const reveal = (state as AssetState & { reveal?: number }).reveal ?? 1;
      const detail = state.tier === 'low' ? 0 : 1;
      if (!reduced) sheenClock = (sheenClock + dt) % SHEEN_PERIOD_S;
      const sheen = reduced || !detail ? 0 : (sheenClock / SHEEN_PERIOD_S) * Math.PI * 2;
      legend.begin();
      for (const p of plates) {
        const u = p.uniforms;
        const mode = wedgeLook(p.w.id, state, ids);
        legend.note(p.w.id, legendLook(state, wedgeSubject(p.w.id)));
        u.uDetail.value = detail;
        u.uSheen.value = sheen;
        u.uHover.value = approach(u.uHover.value, mode === 'hover' ? 1 : 0, dt, SETTLE_S, reduced);
        u.uFocus.value = approach(u.uFocus.value, mode === 'focused' ? 1 : 0, dt, SETTLE_S, reduced);
        u.uDim.value = approach(u.uDim.value, mode === 'dimmed' ? 1 : 0, dt, SETTLE_S, reduced);
        // the sweep: starts on hover, repeats while hovered, finishes its pass when the hover ends
        if (reduced) p.sweepClock = -1;
        else if (mode === 'hover' && p.sweepClock < 0) p.sweepClock = 0;
        else if (p.sweepClock >= 0) {
          p.sweepClock += dt;
          if (p.sweepClock >= SWEEP_EVERY_S) p.sweepClock = mode === 'hover' ? 0 : -1;
          else if (p.sweepClock >= SWEEP_S && mode !== 'hover') p.sweepClock = -1;
        }
        u.uSweep.value = p.sweepClock >= 0 && p.sweepClock < SWEEP_S ? -0.2 + 1.4 * (p.sweepClock / SWEEP_S) : -1;
        // the reveal settle: each plate rises into place in turn
        const k = Math.max(0, Math.min(1, (reveal * 1.5 - p.i * 0.06) / 0.7));
        p.mesh.position.y = reveal >= 1 ? 0 : -REVEAL_DROP * (1 - (k >= 1 ? 1 : 1 - Math.pow(2, -10 * k)));
      }
      legend.end();
    },
    setTheme,
    dispose() {
      for (const p of plates) {
        group.remove(p.mesh);
        p.geometry.dispose();
        p.material.dispose();
      }
    },
  };
};
