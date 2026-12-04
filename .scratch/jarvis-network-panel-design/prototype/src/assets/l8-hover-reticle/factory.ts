/**
 * L8.1 hover-reticle: four white-cyan laser corner brackets that snap round whatever the pointer is
 * over (a star, a need, a free note, a cluster cartouche or a tier plate), and nothing otherwise.
 *
 * - Screen-aligned 3D: one mesh sits at the hovered element's world place; its vertex shader lays the
 *   brackets out in screen pixels round that point, so they stay square and the same size whatever the
 *   camera does. The bracket size goes by the element's kind (a plate's is the largest).
 * - Snap: when the hover moves to a new element, the brackets start 1.8 times wider and clear, and
 *   close in to rest in 120 ms (ease-out). Moving from one element to the next also slides them across.
 *   Under reduced motion they appear at rest at once.
 * - Generic: it reads only `state.hover` and asks the `locate` prop where that id is and what kind it is.
 *
 * One draw call. Pure three.js, no DOM; colours only through the shared look (`reticle`).
 * `group.userData.probe()` reports what it draws (read through `metaPanel.probe('L8.1')`), and
 * `group.userData.busy()` is true while a snap is under way, so a page can keep drawing frames.
 */
import * as THREE from 'three';
import type { AssetFactory, AssetProps, NodeState, Theme } from '../../contract.ts';
import type { Vec3 } from '../../layout/index.ts';

export type TargetKind = 'tool' | 'need' | 'note' | 'cluster' | 'tier';

/** Where an element is (world, layout frame) and what kind it is; null for an id it does not know. */
export type Locate = (id: string, nodes?: Record<string, NodeState>) => { at: Vec3; kind: TargetKind | string } | null;

export interface HoverReticleProps extends AssetProps {
  locate: Locate;
}

/** Half the bracket box, in CSS pixels, by the hovered element's kind. */
export const HALF_PX: Record<TargetKind, number> = { tool: 12, need: 13, note: 12, cluster: 18, tier: 34 };
/** The snap's length, in seconds, and how much wider the brackets start. */
export const SNAP_S = 0.12;
export const SNAP_FROM = 1.8;
/** Each arm's length as a share of the half box, and the laser line's thickness in CSS pixels. */
const ARM = 0.42;
const THICK_PX = 1.6;
const OPACITY: Record<Theme, number> = { dark: 0.95, light: 1 };

const easeOut = (t: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3);

/**
 * The four brackets as quads. `aBox` is a vertex's place in half-box units (corners at ±1), `aThick`
 * its offset in line thicknesses, so the box scales with the size while the line stays thin.
 */
function bracketGeometry(): THREE.BufferGeometry {
  const box: number[] = [], thick: number[] = [], index: number[] = [];
  const quad = (b: [number, number][], t: [number, number][]) => {
    const base = box.length / 2;
    b.forEach((p, i) => { box.push(...p); thick.push(...t[i]!); });
    index.push(base, base + 1, base + 2, base, base + 2, base + 3);
  };
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      // the horizontal arm, from the corner inward along x; its thickness runs inward along y
      quad([[sx, sy], [sx * (1 - ARM), sy], [sx * (1 - ARM), sy], [sx, sy]], [[0, 0], [0, 0], [0, -sy], [0, -sy]]);
      // the vertical arm, from the corner inward along y; its thickness runs inward along x
      quad([[sx, sy], [sx, sy * (1 - ARM)], [sx, sy * (1 - ARM)], [sx, sy]], [[0, 0], [0, 0], [-sx, 0], [-sx, 0]]);
    }
  }
  const g = new THREE.BufferGeometry();
  // every vertex sits at the mesh's origin; the shader spreads them on screen
  g.setAttribute('position', new THREE.Float32BufferAttribute(new Array((box.length / 2) * 3).fill(0), 3));
  g.setAttribute('aBox', new THREE.Float32BufferAttribute(box, 2));
  g.setAttribute('aThick', new THREE.Float32BufferAttribute(thick, 2));
  g.setIndex(index);
  return g;
}

const vertexShader = /* glsl */ `
  attribute vec2 aBox;
  attribute vec2 aThick;
  uniform float uHalf;
  uniform float uScale;
  uniform float uThick;
  uniform vec2 uViewport;
  void main() {
    vec4 c = projectionMatrix * modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
    vec2 px = aBox * uHalf * uScale + aThick * uThick;
    c.xy += px * 2.0 / uViewport * c.w;
    gl_Position = c;
  }`;
const fragmentShader = /* glsl */ `
  uniform vec3 uColour;
  uniform float uOpacity;
  void main() {
    gl_FragColor = vec4(uColour, uOpacity);
    #include <colorspace_fragment>
  }`;

export const createHoverReticle: AssetFactory<HoverReticleProps> = (props, look) => {
  const geometry = bracketGeometry();
  const material = new THREE.ShaderMaterial({
    name: 'hover-reticle',
    uniforms: {
      uColour: { value: new THREE.Color() },
      uOpacity: { value: 0 },
      uHalf: { value: HALF_PX.tool },
      uScale: { value: 1 },
      uThick: { value: THICK_PX },
      uViewport: { value: new THREE.Vector2(808, 640) },
    },
    vertexShader,
    fragmentShader,
    transparent: true,
    depthTest: false,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'hover-reticle:brackets';
  mesh.frustumCulled = false;
  mesh.renderOrder = 20;
  mesh.visible = false;
  mesh.layers.set(look.layers.base);
  // the pixel layout needs the drawing size; read it from the renderer as it draws, never from the DOM
  mesh.onBeforeRender = (renderer) => { renderer.getSize(material.uniforms.uViewport!.value as THREE.Vector2); };
  const group = new THREE.Group();
  group.name = 'l8-hover-reticle';
  group.add(mesh);

  let theme = props.theme;
  let id: string | null = null, kind: string | null = null;
  let snap = 1;
  const from = new THREE.Vector3(), to = new THREE.Vector3();

  const paint = () => {
    material.uniforms.uColour!.value.copy(look.colour(theme, 'reticle'));
  };
  paint();

  const set = (k: number) => {
    const e = easeOut(k);
    if (e >= 1) mesh.position.copy(to);
    else mesh.position.lerpVectors(from, to, e);
    material.uniforms.uScale!.value = 1 + (SNAP_FROM - 1) * (1 - e);
    material.uniforms.uOpacity!.value = OPACITY[theme] * e;
  };

  group.userData.probe = () => ({
    id, kind, visible: mesh.visible, snap,
    at: [mesh.position.x, mesh.position.y, mesh.position.z] as Vec3,
    halfPx: (material.uniforms.uHalf!.value as number) * (material.uniforms.uScale!.value as number),
    opacity: material.uniforms.uOpacity!.value as number,
  });
  group.userData.busy = () => mesh.visible && snap < 1;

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
        material.uniforms.uHalf!.value = HALF_PX[found.kind as TargetKind] ?? HALF_PX.tool;
        // the snap is timed from the frame that first sees the new element: an idle page's first dt is stale
        snap = 0;
      } else snap = Math.min(1, snap + dt / SNAP_S);
      if (state.reduced) snap = 1;
      mesh.visible = true;
      set(snap);
    },
    setTheme(next: Theme) {
      theme = next;
      paint();
      set(snap);
    },
    dispose() {
      group.remove(mesh);
      geometry.dispose();
      material.dispose();
    },
  };
};
