/**
 * L8.1 hover-reticle, v2 (spec revision 3, D11; ticket 38): four voxel-corner brackets that snap round
 * whatever the pointer is over (a star, a need, a free note, a cluster cartouche or a tier plate), and
 * nothing otherwise. Its numbers are in src/look/assets/l8-hover-reticle.ts.
 *
 * - The form `[designed: 38]`: four small kit voxels (src/assets/kit/voxel.ts, one instanced mesh,
 *   one draw call) in `hud.neon`, one at each corner of a box round the element. Each cube is turned
 *   to show its top and two sides, so it reads as a lit voxel with the kit's face shades.
 * - Screen-aligned, as v1: the mesh sits at the hovered element's world place and, as it is drawn,
 *   faces the camera and takes one CSS pixel as its unit, so the box stays square and the same size
 *   whatever the camera does. The box size goes by the element's kind (a plate's is the largest).
 * - Today's timing [G]: on a new element the corners start 1.8 times wider and clear and close in to
 *   rest in 120 ms (ease-out), sliding over from the last element. Under reduced motion they appear
 *   at rest at once.
 * - Generic: it reads only `state.hover` and asks the `locate` prop where that id is and what kind it is.
 *
 * Pure three.js, no DOM; colours only through the shared look. `group.userData.probe()` reports what
 * it draws (read through `metaPanel.probe('L8.1')`), and `group.userData.busy()` is true while a snap
 * is under way, so a page can keep drawing frames.
 */
import * as THREE from 'three';
import type { AssetFactory, AssetProps, NodeState, Theme } from '../../contract.ts';
import type { Vec3 } from '../../layout/index.ts';
import type { LookAuthor, PeakSpec } from '../../look/index.ts';
import { valueOf } from '../../look/index.ts';
import own from '../../look/assets/l8-hover-reticle.ts';
import { ease } from '../kit/reveal.ts';
import { voxels } from '../kit/voxel.ts';

export type TargetKind = 'tool' | 'need' | 'note' | 'cluster' | 'tier';

/** Where an element is (world, layout frame) and what kind it is; null for an id it does not know. */
export type Locate = (id: string, nodes?: Record<string, NodeState>) => { at: Vec3; kind: TargetKind | string } | null;

export interface HoverReticleProps extends AssetProps {
  locate: Locate;
}

const P = own.params;
/** Half the bracket box, in CSS pixels, by the hovered element's kind. */
export const HALF_PX: Record<TargetKind, number> = {
  tool: valueOf(P.halfPx.tool), need: valueOf(P.halfPx.need), note: valueOf(P.halfPx.note), cluster: valueOf(P.halfPx.cluster), tier: valueOf(P.halfPx.tier),
};
/** The snap's length, in seconds, and how much wider the brackets start. */
export const SNAP_S = valueOf(P.snapS);
export const SNAP_FROM = valueOf(P.snapFrom);
/** Each corner voxel's edge, CSS px. */
export const VOXEL_PX = valueOf(P.voxelPx);

const CORNERS = [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const;
const deg = THREE.MathUtils.degToRad;

export const createHoverReticle: AssetFactory<HoverReticleProps> = (props, look) => {
  const set4 = voxels('hover-reticle:brackets', CORNERS.map(() => ({ at: [0, 0, 0], size: VOXEL_PX, colour: look.colour(props.theme, own.colours.voxel) })), valueOf(P.buildOpacity));
  const mesh = set4.mesh;
  const material = mesh.material as THREE.MeshBasicMaterial;
  material.transparent = true;
  material.depthTest = false;
  material.depthWrite = false;
  mesh.renderOrder = valueOf(P.renderOrder);
  mesh.visible = false;
  mesh.layers.set(look.layers.base);
  mesh.raycast = () => {};

  // each cube turned about the screen's vertical, then tipped toward the viewer: its top and two sides show
  const turn = new THREE.Quaternion().setFromEuler(new THREE.Euler(deg(valueOf(P.tiltDeg)), deg(valueOf(P.yawDeg)), 0, 'XYZ'));
  const m = new THREE.Matrix4(), v = new THREE.Vector3(), unit = new THREE.Vector3(VOXEL_PX, VOXEL_PX, VOXEL_PX);
  const layoutCorners = (halfPx: number) => {
    CORNERS.forEach(([sx, sy], i) => mesh.setMatrixAt(i, m.compose(v.set(sx * halfPx, sy * halfPx, 0), turn, unit)));
    mesh.instanceMatrix.needsUpdate = true;
  };

  // as it is drawn: face the camera, and take one CSS pixel at the element's depth as the mesh's unit
  const size = new THREE.Vector2(), view = new THREE.Vector3();
  mesh.onBeforeRender = (renderer, _scene, camera) => {
    renderer.getSize(size);
    view.setFromMatrixPosition(mesh.matrixWorld).applyMatrix4(camera.matrixWorldInverse);
    const persp = camera as THREE.PerspectiveCamera;
    const perPx = persp.isPerspectiveCamera
      ? (2 * Math.max(1e-6, -view.z) * Math.tan(deg(persp.fov) / 2)) / Math.max(1, size.y)
      : ((camera as THREE.OrthographicCamera).top - (camera as THREE.OrthographicCamera).bottom) / Math.max(1, size.y);
    mesh.quaternion.copy(camera.quaternion);
    mesh.scale.setScalar(perPx);
    mesh.updateMatrixWorld(true);
  };

  const group = new THREE.Group();
  group.name = 'l8-hover-reticle';
  group.add(mesh);

  let theme = props.theme;
  let id: string | null = null, kind: string | null = null;
  let snap = 1, halfPx = HALF_PX.tool, scale = 1, opacity = 0;
  const from = new THREE.Vector3(), to = new THREE.Vector3();
  const c = new THREE.Color();

  const paint = () => {
    c.copy(look.colour(theme, own.colours.voxel));
    for (let i = 0; i < CORNERS.length; i += 1) mesh.setColorAt(i, c);
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  };
  paint();

  const place = (k: number) => {
    const e = ease(Math.min(1, Math.max(0, k)));
    if (e >= 1) mesh.position.copy(to);
    else mesh.position.lerpVectors(from, to, e);
    scale = 1 + (SNAP_FROM - 1) * (1 - e);
    opacity = valueOf(P.opacity) * e;
    material.opacity = opacity;
    layoutCorners(halfPx * scale);
  };

  group.userData.probe = () => ({
    id, kind, visible: mesh.visible, snap,
    at: [mesh.position.x, mesh.position.y, mesh.position.z] as Vec3,
    halfPx: halfPx * scale,
    voxelPx: VOXEL_PX,
    voxels: mesh.count,
    opacity,
  });
  group.userData.busy = () => mesh.visible && snap < 1;

  const peak: PeakSpec = { role: 'corner voxel', colour: own.colours.voxel, emission: 1, alpha: valueOf(P.opacity) };
  look.report.attach(group, (): LookAuthor => ({
    family: own.family,
    theme,
    colours: own.colours,
    peak,
    states: { hover: peak },
    facts: { kit: 'voxel', voxels: CORNERS.length, voxelPx: VOXEL_PX, snapS: SNAP_S, snapFrom: SNAP_FROM, layout: 'screen px' },
  }));

  return {
    group,
    update(dt, state) {
      const next = state.hover ?? null;
      const found = next ? props.locate(next, state.nodes) : null;
      if (!found) {
        id = null; kind = null; snap = 1;
        mesh.visible = false;
        return;
      }
      to.set(...found.at);
      if (next !== id) {
        // a new element: slide over from the last one if the brackets were showing, else close in where it is
        from.copy(mesh.visible ? mesh.position : to);
        id = next; kind = found.kind;
        halfPx = HALF_PX[found.kind as TargetKind] ?? HALF_PX.tool;
        // the snap is timed from the frame that first sees the new element: an idle page's first dt is stale
        snap = 0;
      } else snap = Math.min(1, snap + dt / SNAP_S);
      if (state.reduced) snap = 1;
      mesh.visible = true;
      place(snap);
    },
    setTheme(next: Theme) {
      theme = next;
      paint();
      place(snap);
    },
    dispose() {
      group.remove(mesh);
      set4.dispose();
    },
  };
};
