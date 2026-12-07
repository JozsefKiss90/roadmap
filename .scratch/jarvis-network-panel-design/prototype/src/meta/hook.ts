/**
 * The meta prototype's read-only test hook, `window.metaPanel`. Playwright reads measured facts
 * through it (scene-graph queries, screen boxes), never pixels. Nothing here changes the page.
 * The page's ready signal is `html[data-ready="true"]`.
 *
 * Spec revision 3 (ticket 32) adds three seams (Testing, "Seams added in S1"):
 *   - `anchors()`: every map position the panel draws from (src/meta/anchors.ts: radii, heights,
 *     wedge angles, star, need and note positions, gem slots, dial places, bands, label anchors),
 *     plus every pick target's ids and the camera. AC-1 compares it with captures/redesign-21/anchors.json.
 *   - `luminance(code)`: p99 and mean linear luminance of one asset rendered alone at the rest camera.
 *   - `features(code)`: the thinnest on-screen line and the smallest voxel edge, in device px, at the rest camera (AC-7).
 */
import * as THREE from 'three';
import { displayLuminance, geometryFingerprint, materialFacts } from '../fingerprint.ts';
import { CENTRE_RADIUS_WORLD, constellations, SPREAD_MAX, type Vec3 } from '../layout/index.ts';
import { look } from '../look/index.ts';
import { REGISTRY } from '../registry.ts';
import { resolveMode } from './compose.ts';
import { MOUNT_NAME, type MetaContext } from './context.ts';
import { HOME, type Panel, type PanelInner } from './panel.ts';
import { mapAnchors } from './anchors.ts';
import type { PanelView } from './overlays.ts';

/** Where each DOM-drawn asset lives on the page. */
const DOM_ASSETS: Record<string, string> = {
  'L2.4': '.g-label[data-focus]', 'L2.5': '.g-label[data-wedge="notes"]', 'L8.3': '.g-hover', 'L8.4': '.g-legend',
  'L8.5': '.g-ctl', 'L8.6': '.g-word', 'L8.7': '.g-hint', 'L8.8': '.region > .rh',
};
/** What the shell does for each effect while none is approved. */
const EFFECTS: Record<string, string> = {
  'L9.1': 'off (not approved)', 'L9.2': 'off (not approved); the page keeps its scan lines', 'L9.3': 'carried over (plates settle, stars sweep in)',
  'L9.4': 'carried over (orbit tween flights)', 'L9.5': 'off (not approved)', 'L9.6': 'off (not approved)', 'L9.7': 'off (not approved)',
};

/** The network panel's region: the page's only region on the meta prototype, the centre region in the Jarvis layout (ticket 20). */
const region = (): ParentNode => document.querySelector('[data-region=centre]') ?? document;

const box = (el: Element | null) => {
  if (!el) return null;
  const r = el.getBoundingClientRect();
  return { x: r.x, y: r.y, w: r.width, h: r.height };
};

/**
 * Each drawn segment of a fat line (LineSegmentsGeometry), its two ends mapped by `local`; false when
 * `o` is not a fat line. Its `position` is the quad template; the line's own points are the instanced
 * segment ends, as in src/fingerprint.ts. A zero-length segment (start = end) rasterises nothing: it is
 * a spare slot of a line set allocated to its capacity (the kit's tool outlines, stems, retired cubes and
 * free notes park theirs at the origin, tickets 36 and 37), so it is left out (ticket 40). The two
 * vectors handed to `each` are reused between calls.
 */
function eachSegment(o: THREE.Object3D, local: THREE.Matrix4, each: (a: THREE.Vector3, b: THREE.Vector3) => void): boolean {
  const at = (o as THREE.Mesh).geometry?.attributes;
  if (!at?.instanceStart || !at.instanceEnd) return false;
  const starts = at.instanceStart as THREE.BufferAttribute, ends = at.instanceEnd as THREE.BufferAttribute;
  const a = new THREE.Vector3(), b = new THREE.Vector3();
  for (let i = 0; i < starts.count; i++) {
    a.fromBufferAttribute(starts, i); b.fromBufferAttribute(ends, i);
    if (a.equals(b)) continue;
    each(a.applyMatrix4(local), b.applyMatrix4(local));
  }
  return true;
}

/** Each visible vertex of an object, in the frame of `root` (the layout frame for a part's group). */
function vertices(object: THREE.Object3D, root: THREE.Object3D, each: (v: THREE.Vector3) => void) {
  root.updateMatrixWorld(true);
  const toRoot = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const m = new THREE.Matrix4(), v = new THREE.Vector3();
  object.traverseVisible((o) => {
    const attributes = (o as THREE.Mesh).geometry?.attributes;
    if (!attributes?.position) return;
    const local = new THREE.Matrix4().multiplyMatrices(toRoot, o.matrixWorld);
    // a fat line: its drawn segment ends (eachSegment)
    if (eachSegment(o, local, (a, b) => { each(a); each(b); })) return;
    const position = attributes.position;
    const instanced = (o as THREE.InstancedMesh).isInstancedMesh ? (o as THREE.InstancedMesh) : null;
    for (let k = 0; k < (instanced ? instanced.count : 1); k++) {
      const frame = local.clone();
      if (instanced) { instanced.getMatrixAt(k, m); if (m.elements[0] === 0 && m.elements[5] === 0 && m.elements[10] === 0) continue; frame.multiply(m); }
      for (let i = 0; i < position.count; i++) each(v.fromBufferAttribute(position, i).applyMatrix4(frame));
    }
  });
}

/** Per-instance positions of every instanced pick mesh in a part (its ids), in the layout frame. */
function placed(group: THREE.Object3D, root: THREE.Object3D): { id: string; at: Vec3; shown: boolean }[] {
  const out: { id: string; at: Vec3; shown: boolean }[] = [];
  root.updateMatrixWorld(true);
  const toRoot = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const m = new THREE.Matrix4(), p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3();
  group.traverse((o) => {
    const ids = o.userData.ids as string[] | undefined;
    const local = new THREE.Matrix4().multiplyMatrices(toRoot, o.matrixWorld);
    if ((o as THREE.InstancedMesh).isInstancedMesh && ids) {
      const mesh = o as THREE.InstancedMesh;
      // a mesh of several voxels a mark (the liveness marks: `userData.piecesPerMark`) names one id a
      // mark, not one an instance; each piece answers for its mark's id (ticket 40)
      const per = (o.userData.piecesPerMark as number | undefined) ?? 1;
      for (let k = 0; k < mesh.count; k++) {
        mesh.getMatrixAt(k, m);
        // a hidden instance is scaled to zero; decompose() would report scale 1 for it, so read the column
        const scaled = Math.hypot(m.elements[0]!, m.elements[1]!, m.elements[2]!) > 0;
        new THREE.Matrix4().multiplyMatrices(local, m).decompose(p, q, s);
        out.push({ id: ids[Math.floor(k / per)]!, at: [p.x, p.y, p.z], shown: o.visible && scaled });
      }
    } else if (typeof o.userData.id === 'string') {
      const anchor = o.userData.anchor as Vec3 | undefined;
      p.set(...(anchor ?? [0, 0, 0])).applyMatrix4(anchor ? new THREE.Matrix4().multiplyMatrices(toRoot, o.parent!.matrixWorld) : local);
      out.push({ id: o.userData.id, at: [p.x, p.y, p.z], shown: o.visible });
    }
  });
  return out;
}

// ---------- ticket 21: the measurement seam of the redesign (spec D17, step 1) ----------

/** How the page's own frame reaches the display: through the effect composer, or straight to the canvas. */
type DisplayPath = 'composer' | 'canvas';

interface PlainRender {
  target: THREE.WebGLRenderTarget;
  path: DisplayPath;
  /** The target's size: the canvas's, in device pixels. */
  width: number;
  height: number;
  /** renderer.info.render after the one render. */
  calls: number;
  triangles: number;
  lines: number;
  points: number;
}

/**
 * Draws the scene once, plainly (no composer, so no bloom and no grade), into an offscreen target of
 * the canvas's own size in device pixels, hands the target to `read`, and frees it. With `only`,
 * every drawable outside that object is left out of the render; lights stay, so what is drawn is lit
 * as it is on the page.
 *
 * The target follows the way the page's own frame reaches the display now, so the render uses the
 * very shader programs that frame uses, and compiles none:
 *   - 'composer' (the high tier with an approved effect): half floats in linear light with four
 *     samples, as the composer's own input buffer. The scene is drawn and blended in linear light;
 *   - 'canvas' (the low tier, or no approved effect): 8 bits with the canvas's own sample count,
 *     written sRGB-encoded by each material's shader and blended as encoded values. A render target
 *     is made to behave as the canvas does by `isXRRenderTarget`, which is how three.js 0.187 picks
 *     the output encoding of the default framebuffer for a target, and by a plain RGBA8 store, so
 *     WebGL converts nothing on the way in or out.
 *
 * Nothing of the page is left changed: the visible canvas is never drawn to, the panel's own frame
 * is not run (so no frame-time sample is taken and no asset is updated), and the render target, the
 * clear colour and alpha, autoClear, the info counters and every layer mask touched are put
 * back. It throws if the render compiled a shader program or uploaded a geometry: it then did not
 * draw what the page draws (a state changed and no frame has been drawn since, or three.js changed).
 */
function plainRender<T>(inner: PanelInner, only: THREE.Object3D | null, read: (drawn: PlainRender) => T, camera: THREE.Camera = inner.camera): T {
  const { renderer, scene } = inner;
  const info = renderer.info;
  const size = renderer.getDrawingBufferSize(new THREE.Vector2());
  const path: DisplayPath = inner.effects.probe(inner.parts).composer ? 'composer' : 'canvas';
  const target = new THREE.WebGLRenderTarget(size.x, size.y, path === 'composer'
    ? { type: THREE.HalfFloatType, samples: 4, depthBuffer: true }
    : { type: THREE.UnsignedByteType, samples: renderer.capabilities.samples, depthBuffer: true });
  if (path === 'canvas') {
    (target as { isXRRenderTarget?: boolean }).isXRRenderTarget = true;
    target.texture.colorSpace = renderer.outputColorSpace;
    target.texture.internalFormat = 'RGBA8';
  }
  // a drawable outside `only` leaves every layer for the one render: its own mask, so nothing under it
  // goes with it, and no visibility flag, which the assets keep themselves, is touched
  const masked: { object: THREE.Object3D; mask: number }[] = [];
  if (only) {
    const kept = new Set<THREE.Object3D>();
    only.traverse((o) => { kept.add(o); });
    scene.traverse((o) => {
      if (kept.has(o) || !(o as THREE.Mesh).geometry) return;
      masked.push({ object: o, mask: o.layers.mask });
      o.layers.mask = 0;
    });
  }
  const was = {
    target: renderer.getRenderTarget(), face: renderer.getActiveCubeFace(), level: renderer.getActiveMipmapLevel(),
    autoClear: renderer.autoClear, clearColour: renderer.getClearColor(new THREE.Color()), clearAlpha: renderer.getClearAlpha(),
    autoReset: info.autoReset, calls: info.render.calls, triangles: info.render.triangles, lines: info.render.lines, points: info.render.points,
    programs: info.programs?.length ?? 0, geometries: info.memory.geometries,
  };
  let grew = { programs: 0, geometries: 0 };
  let result: T;
  try {
    info.autoReset = false;
    info.reset();
    renderer.setRenderTarget(target);
    renderer.setClearColor(0, 0); // transparent black: what is drawn over it is the colour over black
    renderer.autoClear = false;
    renderer.clear(true, true, true);
    renderer.render(scene, camera);
    grew = { programs: (info.programs?.length ?? 0) - was.programs, geometries: info.memory.geometries - was.geometries };
    const { calls, triangles, lines, points } = info.render;
    result = read({ target, path, width: size.x, height: size.y, calls, triangles, lines, points });
  } finally {
    renderer.setRenderTarget(was.target, was.face, was.level);
    renderer.setClearColor(was.clearColour, was.clearAlpha);
    renderer.autoClear = was.autoClear;
    info.autoReset = was.autoReset;
    // the counters of the page's own last frame; info.render.frame is left to count on, as three.js keys its per-frame updates on it
    Object.assign(info.render, { calls: was.calls, triangles: was.triangles, lines: was.lines, points: was.points });
    for (const { object, mask } of masked) object.layers.mask = mask;
    target.dispose();
  }
  if (grew.programs || grew.geometries) {
    throw new Error(`metaPanel: the plain render compiled ${grew.programs} shader program(s) and uploaded ${grew.geometries} geometry(ies), so it did not draw what the page draws; read it after a drawn frame`);
  }
  return result;
}

/**
 * The rest camera (spec D1: HOME, FOV 30, about the disc centre), as a copy of the page's camera:
 * the measures that say "at the rest camera" draw through it, whatever orbit the page is in now. The
 * page's own camera is not touched.
 */
function restCamera(inner: PanelInner): THREE.PerspectiveCamera {
  const camera = inner.camera.clone();
  camera.position.setFromSphericalCoords(HOME.dist, HOME.polar, 0);
  camera.up.set(0, 1, 0);
  camera.lookAt(0, 0, 0);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld(true);
  return camera;
}

/** Reads a plain render back and measures it (src/fingerprint.ts displayLuminance). */
function readLuminance(inner: PanelInner, { target, path, width, height }: PlainRender) {
  const pixels = path === 'composer' ? new Uint16Array(width * height * 4) : new Uint8Array(width * height * 4);
  inner.renderer.readRenderTargetPixels(target, 0, 0, width, height, pixels);
  const failed = inner.renderer.getContext().getError();
  if (failed) throw new Error(`metaPanel: the readback failed (WebGL error ${failed})`);
  return { ...displayLuminance(pixels, width, height), path };
}

export function installHook(options: { ctx: MetaContext; panel: Panel | null; view: () => PanelView; approve: readonly string[]; legend?: () => unknown }) {
  const { ctx, panel, view, approve } = options;
  const inner = panel?.inner;
  const partOf = (code: string) => inner?.parts.find((p) => p.record.code === code) ?? null;
  const rootOf = (code: string) => {
    const part = partOf(code);
    return part ? (part.background ? inner!.scene : inner!.world) : null;
  };

  // ticket 17: L9.1 and L9.2 say what the composer does with them now
  const effectNote = (code: string) => {
    // ticket 18: L9.3 to L9.5 once approved (or named by the override)
    const motion = inner?.motion();
    if (motion && code === 'L9.3' && motion.reveal.sequence) return 'on (void fades in, plates settle, stars ignite from the centre outward)';
    if (motion && code === 'L9.4' && motion.flight.approved) return 'on (orbit tween flights, ease-out)';
    if (motion && code === 'L9.5' && motion.drift.approved) return `on (after ${motion.drift.idleMs / 1000} s untouched)`;
    if (motion && code === 'L9.6' && motion.float.approved) return 'on (each legend kind floats on its own beat)';
    const fx = inner?.effects.probe(inner.parts);
    if (!fx || (code !== 'L9.1' && code !== 'L9.2')) return EFFECTS[code]!;
    const e = code === 'L9.1' ? fx.bloom : fx.grade;
    if (!e.approved) return EFFECTS[code]!;
    return e.on ? `on (${fx.tier} tier)` : `off (${fx.tier} tier)`;
  };

  const hook = {
    /** True once the page has drawn its first frame (or its fallback). */
    ready: false,
    webgl: !!panel,
    approveOverride: [...approve],

    /** Every registry asset, how the page draws it, and whether it is present. */
    assets() {
      return REGISTRY.map((record) => {
        const part = partOf(record.code);
        const mode = part ? part.mode : resolveMode(record, approve);
        let present = false, objects = 0;
        if (part) {
          present = !!part.handle.group.parent && part.handle.group.parent !== null;
          part.handle.group.traverse((o) => { if ((o as THREE.Mesh).geometry || (o as THREE.Light).isLight) objects += 1; });
        } else if (record.drawnBy === 'dom') present = !!region().querySelector(DOM_ASSETS[record.code]!);
        else if (record.drawnBy === 'effect') present = !effectNote(record.code).startsWith('off');
        return {
          code: record.code, id: record.id, drawnBy: record.drawnBy, status: record.status, version: record.version, mode, present, objects,
          background: !!part?.background, group: part?.handle.group.name ?? null,
          tag: part?.handle.group.userData.tag?.text ?? null, sharedWith: part?.handle.group.userData.sharedWith ?? null,
          effect: record.drawnBy === 'effect' ? effectNote(record.code) : null,
        };
      });
    },

    /** Measured positions (layout frame: before the pointer lean) of an asset's picked or instanced elements. */
    elements(code: string) {
      const part = partOf(code);
      return part ? placed(part.handle.group, rootOf(code)!) : [];
    },

    /** Every drawable object (mesh, points, line) of an asset, and whether it is drawn now (it and every ancestor visible). */
    drawables(code: string) {
      const part = partOf(code);
      if (!part) return [];
      const out: { name: string; type: string; visible: boolean }[] = [];
      part.handle.group.traverse((o) => {
        if (!(o as THREE.Mesh).geometry) return;
        let visible = true;
        for (let a: THREE.Object3D | null = o; a; a = a.parent) visible &&= a.visible;
        out.push({ name: o.name, type: o.type, visible });
      });
      return out;
    },

    /** What an asset reports of its own state, if its group exposes `userData.state()` (read-only), else null. */
    assetState(code: string): unknown {
      const read = partOf(code)?.handle.group.userData.state as (() => unknown) | undefined;
      return typeof read === 'function' ? read() : null;
    },

    /** The lowest and highest visible vertex height of an asset (layout frame). */
    heights(code: string) {
      const part = partOf(code);
      if (!part) return null;
      let min = Infinity, max = -Infinity, n = 0;
      vertices(part.handle.group, rootOf(code)!, (v) => { min = Math.min(min, v.y); max = Math.max(max, v.y); n += 1; });
      return { min, max, vertices: n };
    },

    /**
     * The drawn segments of an asset's visible fat lines, in the layout frame, by line object name:
     * each [start, end], zero-length spare slots left out (as vertices() does). Read-only (ticket 40:
     * the stems of L6.2 and the hollow cubes of L6.5 carry no per-instance ids to place them by).
     */
    segments(code: string): Record<string, [Vec3, Vec3][]> | null {
      const part = partOf(code);
      if (!part) return null;
      const root = rootOf(code)!;
      root.updateMatrixWorld(true);
      const toRoot = new THREE.Matrix4().copy(root.matrixWorld).invert();
      const out: Record<string, [Vec3, Vec3][]> = {};
      part.handle.group.traverseVisible((o) => {
        if (o.userData.pass === 'halo') return;
        const local = new THREE.Matrix4().multiplyMatrices(toRoot, o.matrixWorld);
        const list: [Vec3, Vec3][] = [];
        if (eachSegment(o, local, (a, b) => list.push([[a.x, a.y, a.z], [b.x, b.y, b.z]]))) (out[o.name] ??= []).push(...list);
      });
      return out;
    },

    /** Stars, needs and free notes as the layout maths places them, with their constellations' bounds. */
    free() {
      const nodes = inner ? inner.current().nodes : ctx.sceneNodes(view().state, view().cat, view().focus);
      return { spreadMax: SPREAD_MAX, elements: ctx.elements(nodes), constellations: constellations(ctx.data, ctx.layout) };
    },

    /** The element ids an asset draws lit (its pick targets' `userData.lit`), e.g. the lit cluster cartouches. */
    lit(code: string) {
      return (partOf(code)?.handle.pick ?? []).flatMap((o) => (o.userData.lit as string[] | undefined) ?? []);
    },

    /** What an asset reports drawing for one element (its group's `userData.formOf`, e.g. L5.1's star form), or null. */
    formOf(code: string, id: string) {
      const formOf = partOf(code)?.handle.group.userData.formOf as ((id: string) => unknown) | undefined;
      return formOf ? formOf(id) : null;
    },

    /** Every 3D asset's pick targets: object names and how many ids they answer for. */
    pickTargets() {
      return (inner?.parts ?? []).flatMap((p) => (p.handle.pick ?? []).map((o) => ({ code: p.record.code, name: o.name, ids: (o.userData.ids as string[] | undefined)?.length ?? (o.userData.id ? 1 : 0) })));
    },

    /** What a click at canvas pixel (x, y) would focus. */
    pickAt: (x: number, y: number) => inner?.pick(x, y) ?? null,

    /** An element's or a world point's place on the page (client pixels), or null. */
    screenOf(idOrWorld: string | Vec3) {
      if (!inner) return null;
      const at = typeof idOrWorld === 'string' ? ctx.worldOf(idOrWorld, inner.current().nodes) : idOrWorld;
      if (!at) return null;
      const [x, y] = inner.toScreen(at);
      const r = inner.renderer.domElement.getBoundingClientRect();
      return { x: r.left + x, y: r.top + y, canvasX: x, canvasY: y };
    },

    /** The Galaxy Centre's mount point. */
    mount() {
      const found = inner?.scene.getObjectByName(MOUNT_NAME);
      if (!found) return { exists: false };
      const p = new THREE.Vector3();
      found.getWorldPosition(p);
      let code: string | null = null;
      for (let o: THREE.Object3D | null = found; o; o = o.parent) if (o.userData.code) { code = o.userData.code; break; }
      return { exists: true, name: found.name, children: found.children.length, world: [p.x, p.y, p.z], reservedRadius: found.userData.reservedRadius, code, expectedRadius: CENTRE_RADIUS_WORLD };
    },

    /** Every 3D asset that draws a visible vertex inside the reserved centre (background excepted). */
    centreViolations() {
      return (inner?.parts ?? []).filter((p) => !p.background).flatMap((p) => {
        let n = 0;
        vertices(p.handle.group, inner!.world, (v) => { if (Math.hypot(v.x, v.z) < CENTRE_RADIUS_WORLD - 1e-4) n += 1; });
        return n ? [{ code: p.record.code, vertices: n }] : [];
      });
    },

    /**
     * What an asset draws (ticket 08): per drawn object its name, type, opacity and numeric or colour
     * uniforms (colours as hex), and how many visible vertices sit at each planar radius, in whole
     * layout units.
     */
    drawn(code: string) {
      const part = partOf(code);
      if (!part) return null;
      const objects: { name: string; type: string; visible: boolean; opacity: number | null; colour: string | null; uniforms: Record<string, number | string> }[] = [];
      part.handle.group.traverse((o) => {
        const m = (o as THREE.Mesh).material as (THREE.Material & { color?: THREE.Color; uniforms?: Record<string, { value: unknown }> }) | undefined;
        if (!(o as THREE.Mesh).geometry || !m) return;
        const uniforms: Record<string, number | string> = {};
        for (const [k, u] of Object.entries(m.uniforms ?? {})) {
          if (typeof u.value === 'number') uniforms[k] = u.value;
          else if ((u.value as THREE.Color)?.isColor) uniforms[k] = (u.value as THREE.Color).getHexString();
        }
        objects.push({ name: o.name, type: o.type, visible: o.visible, opacity: m.opacity ?? null, colour: m.color?.getHexString() ?? null, uniforms });
      });
      const radii: Record<number, number> = {};
      vertices(part.handle.group, rootOf(code)!, (v) => { const r = Math.round(Math.hypot(v.x, v.z) * 100); radii[r] = (radii[r] ?? 0) + 1; });
      return { objects, radii };
    },

    /** Every visible vertex inside the reserved centre anywhere in the panel's world (not only the parts), by object name. */
    centreScan() {
      const found: Record<string, number> = {};
      if (!inner) return found;
      // vertices() walks a whole subtree, so each object is measured once, with its children hidden
      const drawn: THREE.Object3D[] = [];
      inner.world.traverseVisible((o) => { if ((o as THREE.Mesh).geometry) drawn.push(o); });
      drawn.forEach((o) => {
        const shown = o.children.map((c) => c.visible);
        o.children.forEach((c) => (c.visible = false));
        let n = 0;
        vertices(o, inner.world, (v) => { if (Math.hypot(v.x, v.z) < CENTRE_RADIUS_WORLD - 1e-4) n += 1; });
        o.children.forEach((c, i) => (c.visible = shown[i]!));
        if (n) found[o.name || o.type] = (found[o.name || o.type] ?? 0) + n;
      });
      return found;
    },

    /** What an asset reports about itself (its group's userData.probe()), or null if it reports nothing. */
    probe(code: string) {
      const probe = partOf(code)?.handle.group.userData.probe as (() => unknown) | undefined;
      return typeof probe === 'function' ? probe() : null;
    },

    /** Focus, hover, the controls' state and the camera. */
    state() {
      const v = view();
      if (!inner) return { ...v, webgl: false };
      const c = inner.current(), cam = inner.camera, target = inner.controls.target;
      const s = new THREE.Spherical().setFromVector3(cam.position.clone().sub(target));
      return {
        ...v, webgl: true, focusId: c.focus, hover: c.hover, tierHover: c.tierHover, reveal: c.reveal, revealing: c.revealing, tweening: c.tweening, frames: c.frames,
        camera: { distance: s.radius, polar: s.phi, azimuth: s.theta, target: [target.x, target.y, target.z], fov: cam.fov },
        limits: { minDistance: inner.controls.minDistance, maxDistance: inner.controls.maxDistance, minPolar: inner.controls.minPolarAngle, maxPolar: inner.controls.maxPolarAngle },
      };
    },

    /** Catalogued stars as the scene draws them: how many there are and how many show. */
    catalogued() {
      const v = view();
      const ids = ctx.data.tools.filter((t) => ctx.status(t.id, v.state) === 'catalogued').map((t) => t.id);
      const set = new Set(ids);
      const star = partOf('L5.1');
      const drawn = star ? placed(star.handle.group, inner!.world).filter((e) => set.has(e.id)) : [];
      const shown = drawn.filter((e) => e.shown);
      return { total: ids.length, drawn: drawn.length, shown: shown.length, focusShown: shown.some((e) => e.id === v.focus), sample: ids[0] ?? null };
    },

    /** Screen boxes of the panel and its overlays (client pixels). */
    boxes() {
      return {
        panel: box(document.querySelector('[data-region=centre]') ?? document.querySelector('.region')),
        stage: box(region().querySelector('.stagebody')),
        labels: (inner?.labels() ?? []).map((l) => ({ id: l.id, box: box(l.el) })),
        tags: (inner?.tags() ?? []).map((t) => ({ code: t.code, box: box(t.el), shown: getComputedStyle(t.el).display !== 'none' && getComputedStyle(t.el.parentElement!).display !== 'none' })),
        hover: { box: box(region().querySelector('.g-hover')), shown: !!region().querySelector('.g-hover.show') },
        focusLabel: { box: box(region().querySelector('.g-focus')), shown: !!region().querySelector('.g-focus.show') },
        legend: { box: box(region().querySelector('.g-legend')), shown: !region().querySelector('.g-legend')?.hasAttribute('hidden') },
        centre: inner ? (() => { const r = inner.renderer.domElement.getBoundingClientRect(); const [x, y] = inner.toScreen([0, 0, 0]); return { x: r.left + x, y: r.top + y }; })() : null,
      };
    },

    /** True when no flight, reveal or orbit damping is running. */
    atRest() {
      if (!inner) return true;
      const c = inner.current();
      return !c.tweening && !c.revealing;
    },

    // ticket 17
    /**
     * The effects tier and the composer: the tier and where it came from (fragment, auto, fallback),
     * the frame-time budget, whether bloom and the grade are approved and on, every object on the
     * bloom layer (by asset code) and what the last bloom source pass drew (its camera layer mask),
     * the tier each asset was last given, and the measured frame times (ms).
     */
    effects() {
      return inner ? inner.effects.probe(inner.parts) : null;
    },
    // ticket 16
    /** The live legend: its hovered and isolated entries, and its icons' one shared render (renderer count, icons, turn). */
    legend: () => options.legend?.() ?? null,

    // ticket 18
    /**
     * The panel's motion: the reveal (extended or carried over, its length, when it started and came
     * to rest), the flights (approved, length, running, how many flown) and the idle drift (approved,
     * running, its delay and whether a test build shortened it, its rate, the disc's yaw now in radians).
     */
    motion() {
      return inner ? inner.motion() : null;
    },

    // ticket 21
    /**
     * The geometry fingerprint of an asset's group (src/fingerprint.ts: vertex positions, index, draw
     * range and instance matrices of its host drawables, their placement, its parts and any second
     * pass), or null when the asset is not composed (a DOM overlay, an effect, an unknown code).
     */
    fingerprint(code: string) {
      const part = partOf(code);
      return part ? geometryFingerprint(part.handle.group) : null;
    },

    /** The look report an asset gives of itself (the `look` field of its probe()), or null while it gives none. */
    look(code: string): unknown {
      return (hook.probe(code) as { look?: unknown } | null)?.look ?? null;
    },

    /**
     * Every drawable of an asset with its material and layer settings as three.js holds them now
     * (src/fingerprint.ts materialFacts): name, type, material, role, visible, side, blending,
     * transparent, opacity, depthTest, depthWrite, renderOrder, onBloomLayer, hasBloomSource and, for a
     * line, linewidth. Measured and generic: it asks nothing of the asset. Null when not composed.
     */
    materials(code: string) {
      const part = partOf(code);
      return part ? materialFacts(part.handle.group, look.layers.bloom) : null;
    },

    /**
     * What one plain render of the scene costs now (see plainRender: offscreen, at the canvas's size,
     * nothing of the page changed): its draw calls, triangles, lines and points, and the renderer's
     * geometries, textures and shader programs as they stand without that render's own target. Read
     * it at rest; null without WebGL.
     */
    totals() {
      if (!inner) return null;
      const info = inner.renderer.info;
      const held = { geometries: info.memory.geometries, textures: info.memory.textures, programs: info.programs?.length ?? 0 };
      return plainRender(inner, null, ({ calls, triangles, lines, points }) => ({ calls, triangles, lines, points, ...held }));
    },

    /**
     * The on-screen luminance of one asset drawn alone: one plain render with only that asset's
     * drawables shown (see plainRender), read back and measured by src/fingerprint.ts
     * displayLuminance, which says how the sRGB encoding is handled. Every luminance is the linear
     * relative luminance (Rec. 709) of the colour as the display shows it, over black, before bloom
     * and the grade: `max` over all pixels, `p99` and `mean` over the lit ones, `coverage` the share
     * of pixels above 1/255, `width` and `height` the canvas in device pixels, and `path` the way the
     * page's frame reaches the display now, which the render followed ('composer': blended in linear
     * light; 'canvas': blended as sRGB-encoded values, which shows a translucent mark darker). Null
     * when the asset is not composed. With no code, the whole scene is measured the same way.
     */
    measure(code?: string) {
      const part = code === undefined ? null : partOf(code);
      if (!inner || (code !== undefined && !part)) return null;
      return plainRender(inner, part ? part.handle.group : null, (drawn) => readLuminance(inner, drawn));
    },

    // ticket 32 (spec revision 3, Testing: the seams added in S1)
    /**
     * Every map position the panel draws from (AC-1): src/meta/anchors.ts mapAnchors for the page's
     * data state at rest (radii and heights, wedge angles, star, need and note positions and
     * y-spreads, gem slots, dial places, bands, label anchors and tier anchors), with every pick
     * target's object name and the ids it answers for (by asset code), and the camera's rest
     * position, FOV and orbit limits. Plain numbers rounded to 1e-6, so it compares as JSON with the
     * baseline (captures/redesign-21/anchors.json).
     */
    anchors() {
      const v = view();
      const picks = (inner?.parts ?? []).flatMap((p) => (p.handle.pick ?? []).map((o) => ({
        code: p.record.code, name: o.name,
        ids: [...((o.userData.ids as string[] | undefined) ?? (typeof o.userData.id === 'string' ? [o.userData.id as string] : []))],
      }))).sort((a, b) => (a.code + a.name < b.code + b.name ? -1 : a.code + a.name > b.code + b.name ? 1 : 0));
      const camera = inner
        ? { home: { ...HOME }, fov: inner.camera.fov, limits: { minDistance: inner.controls.minDistance, maxDistance: inner.controls.maxDistance, minPolar: inner.controls.minPolarAngle, maxPolar: inner.controls.maxPolarAngle } }
        : null;
      return { ...mapAnchors(ctx, v.state, v.cat), picks, camera };
    },

    /**
     * The rendered luminance of one asset drawn alone at the rest camera (AC-8): one plain render (see
     * plainRender: offscreen, nothing of the page changed) through a copy of the camera at HOME,
     * measured as `measure` measures. `p99` and `mean` are the linear relative luminance (Rec. 709) of
     * the lit pixels as the display shows them, over black, before bloom and the grade; `max` and
     * `coverage` as in `measure`; `path` the way the page's frame reaches the display now. Null when
     * the asset is not composed or there is no WebGL.
     */
    luminance(code: string) {
      const part = partOf(code);
      if (!inner || !part) return null;
      const measured = plainRender(inner, part.handle.group, (drawn) => readLuminance(inner, drawn), restCamera(inner));
      return { code, p99: measured.p99, mean: measured.mean, max: measured.max, coverage: measured.coverage, path: measured.path, camera: 'rest' as const };
    },

    /**
     * The feature size of one asset at the rest camera (AC-7), in device px, measured from its
     * drawables (no render):
     *   - lines: a vector line's segments (look.lines) are drawn at max(width × DPR, its floor), so
     *     `lineMinPx` is the thinnest core drawn and `lineMinAskedPx` the thinnest asked for; a
     *     LineMaterial line is its linewidth × DPR; a GL line (THREE.Line) is 1;
     *   - voxels: every instance of an instanced box (the kit's voxels, or any BoxGeometry instance),
     *     projected at its depth: `voxelMinPx` the smallest horizontal edge on screen, `voxelMinHeightPx`
     *     the smallest height (a flat tile's).
     * Each is null when the asset draws none of that kind. Null when not composed or without WebGL.
     */
    features(code: string) {
      const part = partOf(code);
      if (!inner || !part) return null;
      const camera = restCamera(inner);
      const dpr = inner.renderer.getPixelRatio();
      const size = inner.renderer.getDrawingBufferSize(new THREE.Vector2());
      const focal = size.y / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2));
      let lineMin = Infinity, lineAsked = Infinity, lines = 0, voxelMin = Infinity, voxelHeight = Infinity, voxels = 0;
      const m = new THREE.Matrix4(), p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3();
      part.handle.group.updateMatrixWorld(true);
      part.handle.group.traverseVisible((o) => {
        const geometry = (o as THREE.Mesh).geometry as THREE.BufferGeometry | undefined;
        if (!geometry) return;
        const material = (o as THREE.Mesh).material as THREE.Material & { uniforms?: Record<string, { value: unknown }>; isLineMaterial?: boolean; linewidth?: number; worldUnits?: boolean };
        const style = geometry.getAttribute('instanceStyle') as THREE.BufferAttribute | undefined;
        if (style && o.userData.pass !== 'halo') {
          const floor = Number(material.uniforms?.uFloor?.value ?? 0);
          for (let i = 0; i < style.count; i++) {
            if (style.getY(i) <= 0 || style.getX(i) <= 0) continue;
            const asked = style.getX(i) * dpr;
            lineAsked = Math.min(lineAsked, asked);
            lineMin = Math.min(lineMin, Math.max(asked, floor));
            lines += 1;
          }
        } else if (material?.isLineMaterial && !material.worldUnits) {
          const w = (material.linewidth ?? 1) * dpr;
          lineAsked = Math.min(lineAsked, w); lineMin = Math.min(lineMin, w); lines += 1;
        } else if ((o as THREE.Line).isLine) {
          lineAsked = Math.min(lineAsked, 1); lineMin = Math.min(lineMin, 1); lines += 1;
        }
        const mesh = o as THREE.InstancedMesh;
        if (mesh.isInstancedMesh && (o.userData.kit === 'voxel' || geometry.type === 'BoxGeometry')) {
          const dims = (geometry as THREE.BoxGeometry).parameters ?? { width: 1, height: 1, depth: 1 };
          for (let k = 0; k < mesh.count; k++) {
            mesh.getMatrixAt(k, m);
            new THREE.Matrix4().multiplyMatrices(o.matrixWorld, m).decompose(p, q, s);
            if (s.x === 0 || s.y === 0 || s.z === 0) continue;
            const depth = -p.clone().applyMatrix4(camera.matrixWorldInverse).z;
            if (depth <= 0) continue;
            const px = focal / depth;
            voxelMin = Math.min(voxelMin, Math.min(Math.abs(s.x) * dims.width, Math.abs(s.z) * dims.depth) * px);
            voxelHeight = Math.min(voxelHeight, Math.abs(s.y) * dims.height * px);
            voxels += 1;
          }
        }
      });
      const fin = (x: number) => (Number.isFinite(x) ? x : null);
      return { code, dpr, lineMinPx: fin(lineMin), lineMinAskedPx: fin(lineAsked), lines, voxelMinPx: fin(voxelMin), voxelMinHeightPx: fin(voxelHeight), voxels, camera: 'rest' as const };
    },
  };
  (window as unknown as { metaPanel: typeof hook }).metaPanel = hook;
  return hook;
}

export type MetaPanelHook = ReturnType<typeof installHook>;
