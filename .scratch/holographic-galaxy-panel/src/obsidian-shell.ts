/**
 * The obsidian shell: the obsidian bipyramid asset (framework-map/prototypes/obelisk-r3f, src/bipyramid/
 * Bipyramid.tsx) set over each L3.5 tier pyramid. The same eight flat faces, cut 3% larger than L3.5's
 * hull so the facet grains stay inside the glass; the same polished black glass; the same studio to reflect.
 *
 * The body is solid and dark, and is see-through only for the pyramid's own holographic grains. The far
 * faces are the body: opaque, writing depth, so they hide whatever lies behind the stone. The grains sit in
 * front of them, so they pass the depth test and glow inside the stone. The near faces add only their
 * reflections (no body: alpha 0 under one, one-minus-source-alpha blending), drawn after the grains so they
 * shine over them. The body is on the bloom layer as well, so it hides the glow of what lies behind it too;
 * it is far darker than the bloom threshold, so it adds no glow of its own. The panel has no scene environment and no tone mapping, so the shell carries its own
 * reflection map, made from the panel's renderer the first time a shell is drawn. The studio turns with
 * the camera, as a photographer's lights go round with the camera: whatever the heading and the tilt, the
 * room stands to the view as it stands to the asset page's rest view, so a pyramid never shows only the
 * dark back of the room.
 *
 * SHELL's hull and surface, the first six STUDIO panels and shellGeometry() copy Bipyramid.tsx's BIPYRAMID,
 * BIPYRAMID_STUDIO and bipyramidGeometry() (the two are built apart): the asset is the source of truth, so
 * retune it there first and copy the numbers here.
 */
import * as THREE from 'three';

/** The obsidian bipyramid's numbers, in L3.5's world units. */
export const SHELL = {
  halfWidth: 0.245,
  halfHeight: 0.445,
  shell: 1.03,
  body: '#121318',
  surface: { roughness: 0.035, clearcoat: 1, clearcoatRoughness: 0.012, ior: 1.6, envMapIntensity: 1.45, specularIntensity: 1 },
  /** The far faces, seen from inside through the grains, reflect less than the near ones. */
  backFaces: 0.12,
  /** The panel draws without tone mapping, so the reflections are taken down to the asset's rendered level. */
  exposure: 0.65,
  /**
   * The L4.1 crystals' shine, as a share of the pyramids': their facets stand near upright, so from the
   * orbit camera they meet the side walls at grazing angles, where the glass reflects nearly all it sees;
   * at full shine they read as grey stones and wash out the violet hologram inside.
   */
  crystalShine: 0.4,
  /** The grains, then the near faces' reflections over them; the body is opaque and drawn before both. */
  order: { grains: 2, front: 3 },
  /** The asset page's rest camera, looking at the stone from here: the studio was placed for it. */
  restEye: [1.1, 0.66, 2.9],
} as const;

interface StudioPanel { colour: string; strength: number; position: [number, number, number]; size: [number, number] }

/** The obsidian bipyramid's studio, as the asset has it, and the panel's fills. */
const STUDIO: StudioPanel[] = [
  { colour: '#E6EBF2', strength: 2.4, position: [-3, 15, 9], size: [9, 3.5] },
  { colour: '#E6EBF2', strength: 0.3, position: [5.5, 4, -16], size: [8, 16] },
  { colour: '#E6EBF2', strength: 3.2, position: [-13, 9, 2], size: [2, 14] },
  { colour: '#C2C5CC', strength: 0.28, position: [12, 2, 12], size: [16, 24] },
  { colour: '#9EA3AD', strength: 0.7, position: [-2, -14, 9], size: [14, 4] },
  { colour: '#C2C5CC', strength: 0.16, position: [2, -6, -15], size: [10, 8] },
  // The panel's own: its pyramids are steeper than L3.5 (height 2.74 half-widths, not 1.82), so their faces
  // tilt only about 20° and look past the asset's lights from most sides. A dim ceiling, a dimmer floor and
  // two side walls, broad enough that no face misses them, give each face a charcoal by its tilt (the upper
  // faces lighter than the lower), so the edges between them read; the asset's lights keep the highlights.
  { colour: '#C2C5CC', strength: 0.55, position: [0, 20, 0], size: [44, 44] },
  { colour: '#9EA3AD', strength: 0.22, position: [0, -20, 0], size: [44, 44] },
  { colour: '#9EA3AD', strength: 0.4, position: [-20, 0, 0], size: [30, 16] },
  { colour: '#9EA3AD', strength: 0.4, position: [20, 0, 0], size: [30, 16] },
];

/** The dark room with the studio's panels in it, as a reflection map. */
function studio(renderer: THREE.WebGLRenderer): THREE.Texture {
  const room = new THREE.Scene();
  const disposables: { dispose(): void }[] = [];
  const box = new THREE.BoxGeometry(60, 60, 60);
  const wall = new THREE.MeshBasicMaterial({ color: '#030304', side: THREE.BackSide });
  room.add(new THREE.Mesh(box, wall));
  disposables.push(box, wall);
  for (const p of STUDIO) {
    const plane = new THREE.PlaneGeometry(p.size[0], p.size[1]);
    const lit = new THREE.MeshBasicMaterial({ color: new THREE.Color(p.colour).multiplyScalar(p.strength), side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(plane, lit);
    mesh.position.set(...p.position);
    mesh.lookAt(0, 0, 0);
    room.add(mesh);
    disposables.push(plane, lit);
  }
  const pmrem = new THREE.PMREMGenerator(renderer);
  const texture = pmrem.fromScene(room, 0.02).texture;
  pmrem.dispose();
  for (const d of disposables) d.dispose();
  return texture;
}

/** A hull with one normal per facet, each corner taking its own facet's: flat faces, sharp edges. */
export function flatHull(hull: THREE.BufferGeometry): THREE.BufferGeometry {
  const flat = hull.index ? hull.toNonIndexed() : hull.clone();
  flat.deleteAttribute('normal');
  flat.computeVertexNormals();
  return flat;
}

/**
 * A convex hull grown about its vertices' centroid just enough that every facet plane moves out by at
 * least `margin`; the facet nearest the centroid moves out by exactly that. Grains jittered off the hull
 * by up to `margin` stay inside it.
 */
export function grownHull(hull: THREE.BufferGeometry, margin: number): THREE.BufferGeometry {
  const grown = hull.clone();
  const pos = grown.getAttribute('position') as THREE.BufferAttribute;
  const c = new THREE.Vector3();
  for (let i = 0; i < pos.count; i += 1) c.x += pos.getX(i), c.y += pos.getY(i), c.z += pos.getZ(i);
  c.divideScalar(pos.count);
  const a = new THREE.Vector3(), b = new THREE.Vector3(), d = new THREE.Vector3(), n = new THREE.Vector3();
  let nearest = Infinity;
  for (let t = 0; t < pos.count; t += 3) {
    a.fromBufferAttribute(pos, t); b.fromBufferAttribute(pos, t + 1); d.fromBufferAttribute(pos, t + 2);
    n.subVectors(b, a).cross(d.sub(a));
    if (n.lengthSq() < 1e-24) continue;
    nearest = Math.min(nearest, Math.abs(n.normalize().dot(a.sub(c))));
  }
  const s = 1 + margin / nearest;
  for (let i = 0; i < pos.count; i += 1) {
    pos.setXYZ(i, c.x + (pos.getX(i) - c.x) * s, c.y + (pos.getY(i) - c.y) * s, c.z + (pos.getZ(i) - c.z) * s);
  }
  pos.needsUpdate = true;
  grown.computeBoundingSphere();
  return grown;
}

/** The eight faces, each with its own normal, in L3.5's units about the hull's centre. */
function shellGeometry(): THREE.BufferGeometry {
  const A = SHELL.halfWidth * SHELL.shell, H = SHELL.halfHeight * SHELL.shell;
  const corners = [[A, 0, A], [A, 0, -A], [-A, 0, -A], [-A, 0, A]] as const;
  const positions: number[] = [], normals: number[] = [];
  for (const apexY of [H, -H]) {
    const apex = new THREE.Vector3(0, apexY, 0);
    for (let f = 0; f < 4; f += 1) {
      let b = new THREE.Vector3(...corners[f]!), d = new THREE.Vector3(...corners[(f + 1) % 4]!);
      const n = b.clone().sub(apex).cross(d.clone().sub(apex)).normalize();
      if (n.dot(apex.clone().add(b).add(d)) < 0) { n.negate(); [b, d] = [d, b]; }
      for (const v of [apex, b, d]) { positions.push(v.x, v.y, v.z); normals.push(n.x, n.y, n.z); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  g.computeBoundingSphere();
  return g;
}

/** The opaque dark body: the far faces, seen from inside. */
function body(): THREE.MeshPhysicalMaterial {
  const m = new THREE.MeshPhysicalMaterial({ color: SHELL.body, metalness: 0, side: THREE.BackSide, ...SHELL.surface, name: 'obsidian-shell:body' });
  m.envMapIntensity = SHELL.surface.envMapIntensity * SHELL.exposure * SHELL.backFaces;
  return m;
}

/**
 * The near faces: their reflections only, added over the grains and the body. An instanced shine takes
 * each instance's colour as a gain on its light (InstancedMesh.setColorAt): a dimmed cluster shines less.
 */
function surface(): THREE.MeshPhysicalMaterial {
  const m = new THREE.MeshPhysicalMaterial({ color: SHELL.body, metalness: 0, side: THREE.FrontSide, ...SHELL.surface, name: 'obsidian-shell:surface' });
  m.envMapIntensity = SHELL.surface.envMapIntensity * SHELL.exposure;
  m.transparent = true;
  m.opacity = 0;
  m.depthWrite = false;
  m.blending = THREE.CustomBlending;
  m.blendEquation = THREE.AddEquation;
  m.blendSrc = THREE.OneFactor;
  m.blendDst = THREE.OneMinusSrcAlphaFactor;
  // the fragment stage knows an instance colour as USE_COLOR (vColor): only the instanced shine has one
  m.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>',
      '#ifdef USE_COLOR\n  outgoingLight *= vColor.rgb;\n#endif\n#include <opaque_fragment>');
  };
  return m;
}

/**
 * The studio, once per renderer: every shell drawn by it reflects the same room. A set's dispose() leaves
 * it, since other sets on the renderer share it; it lives as long as the renderer (the panel has one).
 */
const rooms = new WeakMap<THREE.WebGLRenderer, THREE.Texture>();
const roomFor = (renderer: THREE.WebGLRenderer): THREE.Texture => {
  let room = rooms.get(renderer);
  if (!room) rooms.set(renderer, room = studio(renderer));
  return room;
};

/**
 * One set of obsidian glass, the near and the far, and its shells: `shell()` per object (the tier pyramids,
 * a child of each one's grains), `instanced()` for an asset that draws many in one batch (the L4.1 crystals).
 * The body is on the base and the bloom layer, the shine on the base layer only.
 */
export function createShells(layers: { base: number; bloom: number }) {
  const pyramid = shellGeometry();
  const near = surface();
  const far = body();
  // The rest camera's orientation, and the turn that takes the room from it to the camera's.
  const rest = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(new THREE.Vector3(...SHELL.restEye), new THREE.Vector3(), new THREE.Vector3(0, 1, 0)));
  const turn = new THREE.Quaternion(), view = new THREE.Quaternion(), turned = new THREE.Euler(0, 0, 0, 'XYZ');
  const lightUp = (renderer: THREE.WebGLRenderer, camera: THREE.Camera) => {
    const room = roomFor(renderer);
    if (near.envMap !== room) {
      near.envMap = far.envMap = room;
      near.needsUpdate = far.needsUpdate = true;
    }
    // three looks the room up through the rotation of the negated envMapRotation angles: that lookup has
    // to be rest × view⁻¹, which carries a direction seen from the camera to where the rest view sees it.
    camera.getWorldQuaternion(view);
    turn.copy(rest).multiply(view.invert());
    turned.setFromQuaternion(turn, 'XYZ');
    for (const m of [near, far]) m.envMapRotation.set(-turned.x, -turned.y, -turned.z, 'XYZ');
  };
  const dress = <T extends THREE.Mesh>(solid: T, shine: T, order: number) => {
    solid.name = 'obsidian-shell:body';
    solid.layers.set(layers.base);
    solid.layers.enable(layers.bloom);
    shine.name = 'obsidian-shell:surface';
    shine.renderOrder = order;
    shine.layers.set(layers.base);
    for (const mesh of [solid, shine]) mesh.onBeforeRender = (renderer, _scene, camera) => lightUp(renderer, camera);
    return { solid, shine };
  };
  const owned: THREE.BufferGeometry[] = [pyramid];
  return {
    /** The shell for one pyramid, about its grains' centre, in L3.5's units (it takes the grains' scale from its parent). */
    shell(): THREE.Group {
      const group = new THREE.Group();
      group.name = 'obsidian-shell';
      const { solid, shine } = dress(new THREE.Mesh(pyramid, far), new THREE.Mesh(pyramid, near), SHELL.order.front);
      group.add(solid, shine);
      return group;
    },
    /**
     * A body and a shine of `count` instances of `hull` (flat-shaded, owned and disposed with the set). The
     * shine draws at `order`, after the grains. Each shine instance starts at full light (colour white).
     */
    instanced(hull: THREE.BufferGeometry, count: number, order: number) {
      owned.push(hull);
      const pair = dress(new THREE.InstancedMesh(hull, far, count), new THREE.InstancedMesh(hull, near, count), order);
      const white = new THREE.Color(1, 1, 1);
      for (let i = 0; i < count; i += 1) pair.shine.setColorAt(i, white);
      for (const mesh of [pair.solid, pair.shine]) mesh.frustumCulled = false;
      return { body: pair.solid, shine: pair.shine };
    },
    dispose() {
      for (const g of owned) g.dispose();
      near.dispose();
      far.dispose();
    },
  };
}
