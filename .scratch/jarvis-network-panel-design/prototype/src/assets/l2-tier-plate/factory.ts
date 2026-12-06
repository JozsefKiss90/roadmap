/**
 * L2.1 tier-plate v5 (spec revision 3, D9; ticket 34): re-roled as the per-wedge pick and hover
 * surface. One flat annular sector per tier wedge, and one for the notes wedge (9 meshes), on the
 * plane, from the plate's inner radius to its outer one. They draw nothing in any state (their
 * material is never rendered, so they cost no draw call) and stay the tiers' pick targets: each
 * tier's mesh names its tier in `userData.id`, as v4's did (the notes wedge is no pick target).
 *
 * A tier's hover and focus light that tier's stack (L1.4) and bar (L2.3) [designed: 34]; this asset
 * only keeps each wedge's hover, focus and dim levels (states.ts), for the test hook and the live
 * legend, as v4 did. Under reduced motion state changes are instant. No motion of its own.
 * Its numbers are in src/look/assets/l2-tier-plate.ts.
 */
import * as THREE from 'three';
import type { AssetFactory, AssetProps, AssetState, Theme } from '../../contract.ts';
import { polar, RADII, S, type Wedge } from '../../layout/index.ts';
import { legendLook, legendRecorder } from '../../legend-match.ts';
import type { LookAuthor } from '../../look/index.ts';
import own from '../../look/assets/l2-tier-plate.ts';
import { approach, tierLight, TIER_SETTLE_S, wedgeLook, wedgeSubject } from './states.ts';

export interface TierPlateProps extends AssetProps {
  /** The tier wedges and the notes wedge, as galaxyLayout() gives them. */
  wedges: readonly Wedge[];
}

/** A flat annular sector on the plane (world units): x = r sin a, z = −r cos a, as the layout's polar. */
function sectorGeometry(w: Wedge): THREE.BufferGeometry {
  const shape = new THREE.Shape(), steps = Math.max(8, Math.ceil((w.a1 - w.a0) / 0.02));
  const r0 = RADII.plateInner * S, r1 = RADII.plateOuter * S;
  const at = (r: number, a: number): [number, number] => [r * Math.sin(a), r * Math.cos(a)];
  shape.moveTo(...at(r1, w.a0));
  for (let i = 1; i <= steps; i++) shape.lineTo(...at(r1, w.a0 + ((w.a1 - w.a0) * i) / steps));
  for (let i = steps; i >= 0; i--) shape.lineTo(...at(r0, w.a0 + ((w.a1 - w.a0) * i) / steps));
  shape.closePath();
  // the shape's +y becomes world −z
  return new THREE.ShapeGeometry(shape, 1).rotateX(-Math.PI / 2);
}

export const createTierPlate: AssetFactory<TierPlateProps> = (props, look) => {
  const group = new THREE.Group();
  group.name = 'l2-tier-plate';
  const ids = props.wedges.map((w) => w.id);
  let theme: Theme = props.theme;

  const plates = props.wedges.map((w) => {
    const geometry = sectorGeometry(w);
    // never rendered (no draw call), still raycast: a pick and hover surface
    const material = new THREE.MeshBasicMaterial({ name: `tier-plate ${w.id}`, visible: false, side: THREE.DoubleSide, transparent: true, opacity: 0, depthWrite: false });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = `tier-plate ${w.id}`;
    mesh.layers.set(look.layers.base);
    // the tier's id, and an anchor in the group's frame for the meta prototype's measures
    mesh.userData = { id: w.id, anchor: polar((w.a0 + w.a1) / 2, RADII.tierAnchor, 0) };
    group.add(mesh);
    return { w, mesh, geometry, material, hover: 0, focus: 0, dim: 0 };
  });

  // read-only, for a test hook: each wedge's levels now (y: the surface's height, on the plane)
  group.userData.state = () => Object.fromEntries(plates.map((p) => [p.w.id, { hover: p.hover, focus: p.focus, dim: p.dim, light: Math.max(p.hover * tierLight('hover'), p.focus), y: p.mesh.position.y }]));
  // the live legend (ticket 16): how each wedge read in the last frame
  const legend = legendRecorder();
  group.userData.probe = () => ({
    legend: legend.report(),
    surface: { drawn: plates.some((p) => p.material.visible), pickTargets: plates.filter((p) => !p.w.notes).length },
    shown: Object.fromEntries(plates.map((p) => [p.w.id, { outline: 0, wash: 0 }])),
  });
  const none = { role: 'surface', colour: own.colours.light, emission: 1, alpha: 0 };
  look.report.attach(group, (): LookAuthor => ({
    family: own.family,
    theme,
    colours: own.colours,
    peak: none,
    states: { idle: none, hover: none, focused: none, dimmed: none },
    facts: {
      drawn: false,
      pickTargets: plates.filter((p) => !p.w.notes).length,
      hoverLight: tierLight('hover'),
      lightDrawnBy: 'L1.4 tier stacks and L2.3 block dial',
    },
    passes: Object.fromEntries(plates.map((p) => [p.mesh.name, { opacity: 0 }])),
  }));

  return {
    group,
    pick: plates.filter((p) => !p.w.notes).map((p) => p.mesh),
    update(dt: number, state: AssetState) {
      legend.begin();
      for (const p of plates) {
        const mode = wedgeLook(p.w.id, state, ids);
        legend.note(p.w.id, legendLook(state, wedgeSubject(p.w.id)));
        p.hover = approach(p.hover, mode === 'hover' ? 1 : 0, dt, TIER_SETTLE_S, state.reduced);
        p.focus = approach(p.focus, mode === 'focused' ? 1 : 0, dt, TIER_SETTLE_S, state.reduced);
        p.dim = approach(p.dim, mode === 'dimmed' ? 1 : 0, dt, TIER_SETTLE_S, state.reduced);
      }
      legend.end();
    },
    setTheme(next: Theme) { theme = next; },
    dispose() {
      for (const p of plates) {
        group.remove(p.mesh);
        p.geometry.dispose();
        p.material.dispose();
      }
    },
  };
};
