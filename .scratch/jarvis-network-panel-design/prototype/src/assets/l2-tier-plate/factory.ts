/**
 * L2.1 tier-plate v4: the tier galaxies' ground. One thin bevelled annular sector per tier wedge,
 * and one for the notes wedge (9 meshes, 9 draw calls), the top face at y = 0 and the thickness below it.
 *
 * Look, v3 (changed by the owner, 2026-12-04, ticket 19: "fully transparent, only becoming coloured
 * when active or selected"): at rest the plate draws nothing at all, no outline and no fill. It is
 * transparent, writes no depth, and stays whole, so it is still the tier's pick target. Hovered or
 * focused, it shows a crisp gold outline of the wedge's top face (tierGoldEdge; papyrus-gold
 * tierGoldNotes for the notes wedge): tier identity. v2 drew the outline at rest too.
 * v4 (the cyberspace redesign, spec D10 and D14, owner decision O3 taken provisionally): the faint
 * gold wash over a lit wedge's face is removed, so the face carries no colour in any state; the
 * outline's width and alpha are unchanged. Its numbers are in src/look/assets/l2-tier-plate.ts.
 *
 * States, per wedge (states.ts): idle (nothing drawn); hover (the outline toward tierGoldHot, a touch
 * wider); focused (brighter still, the whole outline); dimmed (another tier is focused: nothing drawn).
 * `rest: 'active'` (the legend's tier icon, L5.4) draws the hover look at rest instead. The reveal
 * settles each plate up into place, staggered (MetaState.reveal, 0 to 1; absent means 1). Under
 * reduced motion state changes are instant. The hover sweep and sheen clocks still run (the test
 * hook reports them) but draw nothing.
 *
 * Picking: each tier's mesh names its tier in `userData.id` (the notes wedge is not a pick target).
 */
import * as THREE from 'three';
import type { AssetFactory, AssetProps, AssetState, Theme } from '../../contract.ts';
import { polar, RADII, S, type Wedge } from '../../layout/index.ts';
import { legendLook, legendRecorder } from '../../legend-match.ts';
import { attachLook } from '../../look/index.ts';
import type { LookAuthor } from '../../look/index.ts';
import own from '../../look/assets/l2-tier-plate.ts';
import { approach, plateLook, WASH_MAX, wedgeLook, wedgeSubject } from './states.ts';
import { plateSettle, type RevealState } from '../../effects/l9-reveal-sequence/timeline.ts';

export interface TierPlateProps extends AssetProps {
  /** The tier wedges and the notes wedge, as galaxyLayout() gives them. */
  wedges: readonly Wedge[];
  /** What a wedge at rest draws: nothing (the scene, the default) or the hover look (the legend icon). */
  rest?: 'hidden' | 'active';
}

/** Plate thickness, and its bevel, in world units. */
const THICK = 0.12;
const BEVEL = 0.018;
/** One sweep crosses a wedge in this long; while hovered, it repeats this often. */
const SWEEP_S = 0.9;
const SWEEP_EVERY_S = 2.6;
/** The idle sheen's slow turn. */
const SHEEN_PERIOD_S = 48;
const P = own.params;
/** How long hover, focus and dim take to settle. */
const SETTLE_S = P.settleS.value;
/** The reveal: how far below the plane a plate starts. */
const REVEAL_DROP = 0.5;
/** The plates' render order: after the meander strips (2), so the gold outline lies on top. */
export const PLATE_ORDER = 3;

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
  uniform vec3 uEdge;
  uniform vec3 uHot;
  uniform float uA0;
  uniform float uA1;
  uniform float uR0;
  uniform float uR1;
  uniform float uHover;
  uniform float uFocus;
  uniform float uGlowLevel;
  uniform float uShow;
  uniform vec3 uOutline;   // the outline's alpha, its width (world units), and what hover or focus adds to the width
  uniform vec2 uLitShare;  // how far a hover goes toward lit, and a lit outline's share of the glow level
  varying vec3 vWorld;
  varying vec3 vNormal;
  varying vec3 vLocal;

  void main() {
    // v3 (the owner, ticket 19): nothing at rest; hovered or focused, a gold outline of the top face
    // (uShow: states.ts plateLook). v4 (O3): no wash over the face.
    if (uShow <= 0.0) discard;
    vec3 n = normalize(vNormal);
    float r = length(vLocal.xz);
    float a = atan(vLocal.x, -vLocal.z);
    if (a < 0.0) a += 6.28318530718;
    float top = smoothstep(0.85, 0.98, n.y);

    // the wedge's edges on the top face, in world units; a touch wider when hovered or focused
    float dEdge = min(min((a - uA0) * r, (uA1 - a) * r), min(r - uR0, uR1 - r));
    float width = uOutline.y + uOutline.z * max(uHover, uFocus);
    float edge = (1.0 - smoothstep(width * 0.6, width, dEdge)) * top * uShow;
    if (edge <= 0.0) discard;

    float lit = max(uHover * uLitShare.x, uFocus);
    vec3 col = mix(uEdge, uHot, lit) * (1.0 + lit * uGlowLevel * uLitShare.y);
    gl_FragColor = vec4(col, clamp(edge * uOutline.x, 0.0, 1.0));
    #include <colorspace_fragment>
  }
`;

/** One plate as the look report reads it: its mesh name, and its levels now. */
export interface PlateShown { name: string; notes: boolean; hover: number; focus: number; show: number }

/**
 * The stated half of the plates' look report (L5.4 states the same for its one plate): the outline
 * as the shader draws it. The peak is the most visible plate's outline now; at rest in the scene
 * that is nothing (alpha 0).
 */
export function plateLookAuthor(theme: Theme, glowLevel: number, plates: readonly PlateShown[]): LookAuthor {
  const outline = (hover: number, focus: number, show: number, notes = false) => {
    const lit = Math.max(hover * P.hoverLit.value, focus);
    return { role: 'outline', colour: lit > 0.5 ? own.colours.outlineHot : notes ? own.colours.outlineNotes : own.colours.outline, emission: 1 + lit * glowLevel * P.litGlow.value, alpha: P.outlineAlpha.value * show };
  };
  const most = plates.reduce<PlateShown | null>((best, each) => (!best || each.show > best.show ? each : best), null);
  return {
    family: 'M03',
    theme,
    colours: { ...own.colours },
    peak: most ? outline(most.hover, most.focus, most.show, most.notes) : outline(0, 0, 0),
    states: {
      idle: outline(0, 0, plateLook({ hover: 0, focus: 0, dim: 0 }).outline),
      hover: outline(1, 0, plateLook({ hover: 1, focus: 0, dim: 0 }).outline),
      focused: outline(0, 1, plateLook({ hover: 0, focus: 1, dim: 0 }).outline),
      dimmed: outline(0, 0, plateLook({ hover: 0, focus: 0, dim: 1 }).outline),
    },
    facts: {
      wash: WASH_MAX,
      faceAlpha: WASH_MAX,
      outlineAlpha: P.outlineAlpha.value,
      outlineWidthWorld: P.outlineWidth.value,
      shown: plates.filter((each) => each.show > 0).length,
    },
    passes: Object.fromEntries(plates.map((each) => [each.name, { opacity: P.outlineAlpha.value * each.show }])),
  };
}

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
      uHot: { value: new THREE.Color() },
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
      uShow: { value: 0 },
      // the wash's alpha: 0 in every state since v4 (O3). The shader no longer reads it; the probe and the Node tests do.
      uWash: { value: 0 },
      uOutline: { value: new THREE.Vector3(P.outlineAlpha.value, P.outlineWidth.value, P.outlineWidthLit.value) },
      uLitShare: { value: new THREE.Vector2(P.hoverLit.value, P.litGlow.value) },
    };
    // no surface: transparent, and no depth write, so whatever lies behind the wedge shows through it
    const material = new THREE.ShaderMaterial({ name: `tier-plate ${w.id}`, uniforms, vertexShader, fragmentShader, toneMapped: false, transparent: true, depthWrite: false });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = `tier-plate ${w.id}`;
    mesh.layers.set(look.layers.base);
    // v4 (review, fix round 1): drawn after the meander strips (L2.2, render order 2), so a lit wedge's
    // gold outline lies over the strip's violet rail on its edge instead of under it. Until v3 it was 0.
    mesh.renderOrder = PLATE_ORDER;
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
      p.uniforms.uEdge.value.copy(look.colour(theme, p.w.notes ? own.colours.outlineNotes : own.colours.outline));
      p.uniforms.uHot.value.copy(look.colour(theme, own.colours.outlineHot));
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
  // v2 (ticket 19): `surface` says the plate hides nothing behind it (transparent, no depth write);
  // v3: `shown` gives each wedge's outline and wash now (0 and 0: nothing drawn), `rest` what rest draws
  const rest = props.rest ?? 'hidden';
  group.userData.probe = () => ({
    legend: legend.report(),
    surface: { transparent: plates.every((p) => p.material.transparent), depthWrite: plates.some((p) => p.material.depthWrite) },
    rest,
    shown: Object.fromEntries(plates.map((p) => [p.w.id, { outline: p.uniforms.uShow.value, wash: p.uniforms.uWash.value }])),
  });
  attachLook(group, () => plateLookAuthor(theme, look.emissive.glow, plates.map((p) => ({ name: p.mesh.name, notes: !!p.w.notes, hover: p.uniforms.uHover.value, focus: p.uniforms.uFocus.value, show: p.uniforms.uShow.value }))));

  let sheenClock = 0;
  return {
    group,
    pick: plates.filter((p) => !p.w.notes).map((p) => p.mesh),
    update(dt: number, state: AssetState) {
      const reduced = state.reduced;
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
        const shown = plateLook({ hover: u.uHover.value, focus: u.uFocus.value, dim: u.uDim.value }, rest);
        u.uShow.value = shown.outline;
        u.uWash.value = shown.wash;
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
        p.mesh.position.y = -REVEAL_DROP * (1 - plateSettle(state as RevealState, p.i)); // L9.3's timeline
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
