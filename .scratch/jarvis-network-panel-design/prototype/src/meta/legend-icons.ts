/**
 * The live legend's icons (L8.4, ticket 16): each legend entry's 2D glyph becomes a small live render
 * of its own 3D asset, and every icon comes from ONE shared offscreen render.
 *
 * - **One renderer.** A single WebGLRenderer, made the first time the legend is open, draws into an
 *   offscreen canvas laid out as a grid of cells, one cell per icon (scissor and viewport). Each
 *   legend entry's 2D canvas then copies its cell (drawImage). No icon has a renderer of its own.
 * - **What each icon draws.** Through the registry: the asset's own factory, built on one element at
 *   the origin (one star, one need, one note, the L5.3 cluster tile, the L5.4 tier wedge, a star with
 *   its liveness), when every asset whose look it shows is approved (or treated as approved by the
 *   test-only build). Otherwise a grey stand-in form, in the scene stand-ins' shapes, and the entry's
 *   canvas is marked `data-mode="stand-in"`: never an unapproved look.
 * - **Motion.** The icons turn slowly about their vertical axis (and the assets' own motion runs)
 *   while the legend is open. Under reduced motion they stand still: one frame is drawn and nothing
 *   is scheduled.
 *
 * The icons are drawn in the dark theme in both page themes: the legend is dark HUD glass in both. Once
 * L9.7 light-scene is on, the legend is light glass over a light scene and the real icons are repainted in
 * the light theme with it (setTheme); the grey stand-ins keep their greys.
 */
import * as THREE from 'three';
import type { AssetHandle, AssetState, NodeState, SharedLook, Theme } from '../contract.ts';
import { resolveAsset } from '../registry.ts';
import { ICON_TIER } from '../assets/l5-tier-icon/meta.ts';
import clusterIconLook from '../look/assets/l5-cluster-icon.ts';
import { emissionOf } from '../look/param.ts';
import { resolveMode } from './compose.ts';

/** Which icons each legend entry shows: raised and faint share their status's line, so two renders there. */
export const LEGEND_ICONS: Readonly<Record<string, readonly string[]>> = {
  tool: ['L5.1'], need: ['L5.2'], cluster: ['L5.3'], tier: ['L5.4'], note: ['L5.5'],
  implemented: ['L6.1', 'L6.2'], catalogued: ['L6.3', 'L6.4'], retired: ['L6.5'], attention: ['L6.6'], active: ['L6.7'], idle: ['L6.8'],
};
const CODES = Object.values(LEGEND_ICONS).flat();

/** A cell's side in device pixels (the icon is shown at half that in CSS pixels). */
export const ICON_CELL = 48;
const COLS = 5;
/** Radians a second: a slow turn. */
const TURN = 0.45;
const ID = 'legend:icon';
const THEME: Theme = 'dark';

interface Recipe {
  /** The asset whose factory draws the icon. */
  factory: string;
  /** Every asset whose look the icon shows: real only when all are approved. */
  draws: readonly string[];
  props?: Record<string, unknown>;
  node?: NodeState;
  /** The frame state the icon is drawn in, besides reduced and tier (the dark tier wedge reads focused, its edges and sigil lit). */
  state?: Pick<AssetState, 'hover' | 'focus'>;
  /** The camera's height angle above the plane, radians. */
  elev: number;
}

const star = (status: 0 | 1 | 2, extra: Record<string, unknown> = {}) => ({ stars: [{ id: ID, a: 0, r: 0, spread: 0, status }], parts: ['stars'], raise: false, ...extra });
const live = (kind: 'attention' | 'active' | 'idle', code: 1 | 2 | 3) => ({ stars: [{ id: ID, a: 0, r: 0, spread: 0, standing: true, status: 1, live: code }], kinds: [kind], withStars: true });

/**
 * The two-pass gem (L5.3, spec D7) draws its facet edges at a width in pixels. This renderer's pixel
 * ratio is 1 and the legend shows each cell smaller than it is drawn, so the gem is told the ratio
 * its look file chooses for this cell (src/look/assets/l5-cluster-icon.ts).
 */
const GEM_PIXEL_SCALE = clusterIconLook.params.legendEdgeScale.value;
/** And the light its lit faces give off here, without the composer's bloom, so the small icon has a tinted body. */
const GEM_FACE_EMISSION = emissionOf(clusterIconLook.params.legendFaceEmission);

const RECIPES: Readonly<Record<string, Recipe>> = {
  'L5.1': { factory: 'L5.1', draws: ['L5.1', 'L6.1'], props: star(1), node: { status: 1, live: 0 }, elev: 0.3 },
  'L5.2': { factory: 'L5.2', draws: ['L5.2'], props: { needs: [{ id: ID, a: 0, r: 0, spread: 0, served: true }] }, node: { status: 1, live: 0 }, elev: 0.25 },
  'L5.3': { factory: 'L5.3', draws: ['L5.3'], props: { lit: true, pixelScale: GEM_PIXEL_SCALE, faceEmission: GEM_FACE_EMISSION }, elev: 0.75 },
  'L5.4': { factory: 'L5.4', draws: ['L5.4'], state: { focus: ICON_TIER.wedge.id }, elev: 0.8 },
  'L5.5': { factory: 'L5.5', draws: ['L5.5'], props: { notes: [{ id: ID, a: 0, r: 0, spread: 0 }] }, elev: 0.25 },
  'L6.1': { factory: 'L6.1', draws: ['L5.1', 'L6.1'], props: star(1), node: { status: 1, live: 0 }, elev: 0.3 },
  'L6.2': { factory: 'L6.2', draws: ['L5.1', 'L6.1', 'L6.2'], props: star(1, { parts: ['stars', 'pillars'], raise: true }), node: { status: 1, live: 0 }, elev: 0.3 },
  'L6.3': { factory: 'L6.3', draws: ['L5.1', 'L6.3'], props: star(0, { catalogued: 'plain' }), node: { status: 0, live: 0 }, elev: 0.3 },
  'L6.4': { factory: 'L6.4', draws: ['L5.1', 'L6.3', 'L6.4'], props: star(0, { catalogued: 'dim' }), node: { status: 0, live: 0 }, elev: 0.3 },
  'L6.5': { factory: 'L6.5', draws: ['L5.1', 'L6.5'], props: star(2, { parts: ['stars', 'strikes'] }), node: { status: 2, live: 0 }, elev: 0.3 },
  'L6.6': { factory: 'L6.6', draws: ['L6.6', 'L5.1', 'L6.1'], props: live('attention', 3), node: { status: 1, live: 3 }, elev: 0.3 },
  'L6.7': { factory: 'L6.7', draws: ['L6.7', 'L5.1', 'L6.1'], props: live('active', 1), node: { status: 1, live: 1 }, elev: 0.3 },
  'L6.8': { factory: 'L6.8', draws: ['L6.8', 'L5.1', 'L6.1'], props: live('idle', 2), node: { status: 1, live: 2 }, elev: 0.3 },
};

/** Every asset whose look a legend icon shows (ticket 19: the checks read it to expect each icon's mode). */
export const iconDraws = (code: string): readonly string[] => RECIPES[code]!.draws;

// ---------- grey stand-in forms, in the shapes the scene's stand-ins use ----------

function standInIcon(code: string, look: SharedLook): AssetHandle {
  const group = new THREE.Group();
  group.name = `legend icon stand-in ${code}`;
  group.userData.standIn = true;
  const owned: { dispose(): void }[] = [];
  const mat = (name: string, opacity = 1) => {
    const m = new THREE.MeshStandardMaterial({ color: look.colour(THEME, name), roughness: 0.55, flatShading: true, transparent: opacity < 1, opacity, side: THREE.DoubleSide });
    owned.push(m);
    return m;
  };
  const add = (g: THREE.BufferGeometry, m: THREE.Material, at: [number, number, number] = [0, 0, 0]) => {
    owned.push(g);
    const mesh = new THREE.Mesh(g, m);
    mesh.position.set(...at);
    group.add(mesh);
    return mesh;
  };
  const flat = (g: THREE.BufferGeometry) => g.rotateX(-Math.PI / 2);
  const crystal = (scale: number, name: string, opacity = 1, y = 0) => add(new THREE.OctahedronGeometry(0.35 * scale).scale(1, 1.3, 1), mat(name, opacity), [0, y, 0]);
  switch (code) {
    case 'L5.1': case 'L6.1': crystal(1, 'metaStandInLit'); if (code === 'L6.1') add(flat(new THREE.RingGeometry(0.5, 0.6, 24)), mat('metaStandInLit')); break;
    case 'L5.2': add(new THREE.OctahedronGeometry(0.5).scale(1, 0.4, 1), mat('metaStandInLit')); break;
    case 'L5.3': add(new THREE.BoxGeometry(1, 0.04, 0.45), mat('metaStandIn')); break;
    case 'L5.4': {
      const s = new THREE.Shape();
      s.moveTo(-0.12, -0.5); s.lineTo(0.12, -0.5); s.lineTo(0.42, 0.5); s.quadraticCurveTo(0, 0.62, -0.42, 0.5); s.closePath();
      add(new THREE.ExtrudeGeometry(s, { depth: 0.06, bevelEnabled: false }).rotateX(Math.PI / 2), mat('metaStandIn'));
      break;
    }
    case 'L5.5': add(new THREE.TetrahedronGeometry(0.42), mat('metaStandIn')); break;
    case 'L6.2': crystal(1, 'metaStandInLit', 1, 0.45); add(new THREE.BoxGeometry(0.04, 0.6, 0.04), mat('metaStandInLine'), [0, -0.1, 0]); break;
    case 'L6.3': crystal(0.65, 'metaStandInDim'); add(flat(new THREE.PlaneGeometry(0.3, 0.3)), mat('metaStandInDim'), [0, -0.3, 0]); break;
    case 'L6.4': crystal(0.55, 'metaStandInDim', 0.5); add(flat(new THREE.RingGeometry(0.3, 0.36, 8)), mat('metaStandInDim', 0.6), [0, -0.3, 0]); break;
    case 'L6.5': {
      crystal(0.75, 'metaStandIn');
      add(new THREE.BoxGeometry(0.9, 0.05, 0.05).rotateZ(Math.PI / 4), mat('metaStandInLine'));
      add(new THREE.BoxGeometry(0.9, 0.05, 0.05).rotateZ(-Math.PI / 4), mat('metaStandInLine'));
      break;
    }
    case 'L6.6': crystal(0.8, 'metaStandInLit'); add(new THREE.RingGeometry(0.55, 0.66, 4, 1, Math.PI / 4), mat('metaStandInLit')); break;
    case 'L6.7': crystal(0.8, 'metaStandInLit'); add(new THREE.TorusGeometry(0.55, 0.04, 6, 32).rotateX(1.1), mat('metaStandIn')); break;
    case 'L6.8': crystal(0.8, 'metaStandInLit'); add(new THREE.RingGeometry(0.62, 0.72, 24), mat('metaStandIn', 0.6)); break;
  }
  return { group, update() {}, dispose() { group.clear(); owned.forEach((o) => o.dispose()); } };
}

// ---------- the icons and the one shared render ----------

interface Icon {
  code: string;
  mode: 'real' | 'stand-in';
  handle: AssetHandle;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  pivot: THREE.Group;
  node?: NodeState;
  state?: Pick<AssetState, 'hover' | 'focus'>;
  cell: [number, number];
  calls: number;
  framed: boolean;
  elev: number;
}

export interface LegendIconsInfo {
  /** WebGLRenderers this module has made: 0 before the legend first opens, then 1, ever. */
  renderers: number;
  /** Device-pixel size of the shared offscreen canvas. */
  canvas: [number, number] | null;
  /** Whether the icons are being turned (the legend is open and motion is not reduced). */
  turning: boolean;
  /** The turn's angle now, radians. */
  angle: number;
  /** Shared renders drawn so far. */
  frames: number;
  icons: { code: string; mode: 'real' | 'stand-in'; calls: number; targets: number }[];
}

export interface LegendIcons {
  /** Finds the legend's icon canvases under `root` and draws into them; starts or stops the turn. */
  attach(root: HTMLElement): void;
  info(): LegendIconsInfo;
  /** L9.7: repaints the real icons in the scene's theme. */
  setTheme(theme: Theme): void;
  dispose(): void;
}

export function createLegendIcons(options: { look: SharedLook; approve: readonly string[]; reduced: () => boolean; tier: () => 'high' | 'low' }): LegendIcons {
  const { look, approve } = options;
  let renderer: THREE.WebGLRenderer | null = null;
  let renderers = 0;
  const icons: Icon[] = [];
  let targets: { code: string; ctx: CanvasRenderingContext2D; canvas: HTMLCanvasElement }[] = [];
  let raf = 0, last = 0, angle = 0, frames = 0;
  let theme: Theme = THEME;

  const isReal = (code: string) => resolveMode(resolveAsset(code), approve) === 'real';

  function build(): boolean {
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, premultipliedAlpha: true, preserveDrawingBuffer: true });
    } catch {
      return false;
    }
    renderers += 1;
    const rows = Math.ceil(CODES.length / COLS);
    renderer.setPixelRatio(1);
    renderer.setSize(COLS * ICON_CELL, rows * ICON_CELL, false);
    renderer.setClearColor(0, 0);
    renderer.toneMapping = THREE.NoToneMapping;
    renderer.setScissorTest(true);
    CODES.forEach((code, i) => {
      const recipe = RECIPES[code]!;
      const real = recipe.draws.every(isReal);
      const record = resolveAsset(recipe.factory);
      const handle = real ? record.factory!({ ...record.props, ...recipe.props, theme }, look) : standInIcon(code, look);
      const scene = new THREE.Scene();
      const hemi = new THREE.HemisphereLight(look.colour(THEME, 'metaStandInLight'), look.colour(THEME, 'metaStandInGround'), 1.2);
      const key = new THREE.DirectionalLight(look.colour(THEME, 'metaStandInLight'), 1.4);
      key.position.set(-2, 4, 3);
      const pivot = new THREE.Group();
      pivot.name = `legend icon ${code}`;
      pivot.add(handle.group);
      scene.add(hemi, key, pivot);
      const camera = new THREE.PerspectiveCamera(30, 1, 0.01, 100);
      icons.push({ code, mode: real ? 'real' : 'stand-in', handle, scene, camera, pivot, node: recipe.node, state: recipe.state, cell: [i % COLS, Math.floor(i / COLS)], calls: 0, framed: false, elev: recipe.elev });
    });
    return true;
  }

  /** Fits the camera round an icon's drawn bounds, once (the turn about y does not change the fit). */
  function frame(icon: Icon) {
    const box = new THREE.Box3().setFromObject(icon.pivot);
    if (box.isEmpty()) return;
    const sphere = box.getBoundingSphere(new THREE.Sphere());
    const reach = sphere.radius + Math.hypot(sphere.center.x, sphere.center.z);
    const dist = (reach * 1.08) / Math.sin(THREE.MathUtils.degToRad(icon.camera.fov / 2));
    icon.camera.position.set(0, sphere.center.y + Math.sin(icon.elev) * dist, Math.cos(icon.elev) * dist);
    icon.camera.near = Math.max(0.001, dist - reach * 2);
    icon.camera.far = dist + reach * 2;
    icon.camera.lookAt(0, sphere.center.y, 0);
    icon.camera.updateProjectionMatrix();
    icon.framed = true;
  }

  function draw(dt: number) {
    if (!renderer) return;
    const reduced = options.reduced();
    if (!reduced) angle = (angle + dt * TURN) % (Math.PI * 2);
    const H = renderer.domElement.height;
    for (const icon of icons) {
      const state: AssetState & { reveal: number } = { reduced, tier: options.tier(), hover: null, focus: null, ...icon.state, isolate: null, nodes: icon.node ? { [ID]: icon.node } : {}, reveal: 1 };
      icon.handle.update(reduced ? 0 : dt, state);
      if (!icon.framed) frame(icon);
      icon.pivot.rotation.y = angle;
      const [cx, cy] = icon.cell;
      const y = H - (cy + 1) * ICON_CELL; // the GL viewport counts from the bottom
      renderer.setViewport(cx * ICON_CELL, y, ICON_CELL, ICON_CELL);
      renderer.setScissor(cx * ICON_CELL, y, ICON_CELL, ICON_CELL);
      renderer.clear();
      renderer.render(icon.scene, icon.camera);
      icon.calls = renderer.info.render.calls;
    }
    frames += 1;
    for (const t of targets) {
      const icon = icons.find((i) => i.code === t.code);
      if (!icon) continue;
      t.ctx.clearRect(0, 0, t.canvas.width, t.canvas.height);
      t.ctx.drawImage(renderer.domElement, icon.cell[0] * ICON_CELL, icon.cell[1] * ICON_CELL, ICON_CELL, ICON_CELL, 0, 0, t.canvas.width, t.canvas.height);
    }
  }

  function tick(now: number) {
    raf = 0;
    const dt = last ? Math.min(0.1, (now - last) / 1000) : 0;
    last = now;
    draw(dt);
    if (targets.length && !options.reduced()) raf = requestAnimationFrame(tick);
  }
  const stop = () => { if (raf) cancelAnimationFrame(raf); raf = 0; last = 0; };

  return {
    attach(root) {
      const legend = root.querySelector<HTMLElement>('.g-legend');
      const canvases = legend && !legend.hidden ? [...legend.querySelectorAll<HTMLCanvasElement>('canvas[data-icon]')] : [];
      targets = [];
      if (!canvases.length) { stop(); return; }
      if (!renderer && !build()) return;
      for (const canvas of canvases) {
        const code = canvas.dataset.icon!;
        const icon = icons.find((i) => i.code === code);
        const ctx = canvas.getContext('2d');
        if (!icon || !ctx) continue;
        canvas.dataset.mode = icon.mode;
        if (icon.mode === 'stand-in') canvas.title = `${code} stand-in`;
        targets.push({ code, ctx, canvas });
      }
      legend!.classList.add('live');
      draw(0);
      if (!options.reduced() && !raf) raf = requestAnimationFrame(tick);
      if (options.reduced()) stop();
    },
    info: () => ({
      renderers,
      canvas: renderer ? [renderer.domElement.width, renderer.domElement.height] : null,
      turning: !!raf,
      angle,
      frames,
      icons: icons.map((i) => ({ code: i.code, mode: i.mode, calls: i.calls, targets: targets.filter((t) => t.code === i.code).length })),
    }),
    setTheme(next) {
      if (next === theme) return;
      theme = next;
      icons.forEach((i) => { if (i.mode === 'real') i.handle.setTheme?.(next); });
      if (renderer) draw(0);
    },
    dispose() {
      stop();
      icons.forEach((i) => i.handle.dispose());
      icons.length = 0;
      renderer?.dispose();
      renderer = null;
    },
  };
}
