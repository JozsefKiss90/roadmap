/**
 * The direction sheet: the shared look laid out for the owner to judge in one place, in either
 * theme. It shows the palette, the emissive levels and bloom on a sample (vanilla three.js and
 * postprocessing's selective bloom on the look's bloom layer), the glyph atlas, the meander strip
 * and the starfield sprite. Every colour comes from src/look.
 *
 * Fragment: `#theme=dark|light`. Ready signal: `html[data-ready="true"]`.
 * Test hook: `window.directionSheet` (read-only measures, never pixels).
 */
import { EffectComposer, EffectPass, RenderPass, SelectiveBloomEffect } from 'postprocessing';
import * as THREE from 'three';
import type { Theme } from '../contract.ts';
import { ATLAS, deltaE, GLYPH_NAMES, glyphAtlasRaster, look, meanderRaster, PALETTE, PALETTE_GROUPS, starSpriteRaster } from '../look/index.ts';
import type { PaletteName, Raster } from '../look/index.ts';
import './sheet.css';

export interface DirectionSheetHook {
  theme: Theme;
  reduced: boolean;
  swatches: number;
  glyphCells: string[];
  bloom: { layer: number; threshold: number; selected: number; stages: number };
  emissive: { faint: number; glow: number; neon: number };
  meanderTiles: number;
  drawCalls: number;
}
declare global {
  interface Window {
    directionSheet: DirectionSheetHook;
  }
}

const root = document.documentElement;
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const kebab = (name: string) => name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);
const DECISION_CLASSES: PaletteName[] = ['classCommitted', 'classPlanned', 'classOptional', 'classGuarded'];

function readTheme(): Theme {
  const value = new URLSearchParams(window.location.hash.slice(1)).get('theme');
  return value === 'light' || value === 'dark' ? value : look.defaults.theme;
}

function paintVariables(theme: Theme) {
  for (const [name, hex] of Object.entries(look.palette[theme])) root.style.setProperty(`--${kebab(name)}`, hex);
  root.dataset.theme = theme;
  root.style.colorScheme = theme;
}

// ── Rasters to tinted 2D canvases ──

function tinted(raster: Raster, hex: string, sx = 0, sy = 0, w = raster.width, h = raster.height): ImageData {
  const colour = new THREE.Color(hex);
  const [r, g, b] = [colour.r, colour.g, colour.b].map((c) => Math.round(c * 255)) as [number, number, number];
  const image = new ImageData(w, h);
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const from = ((sy + y) * raster.width + sx + x) * 4;
      const to = (y * w + x) * 4;
      image.data[to] = r;
      image.data[to + 1] = g;
      image.data[to + 2] = b;
      image.data[to + 3] = raster.data[from + 3]!;
    }
  }
  return image;
}

function drawTo(canvas: HTMLCanvasElement, image: ImageData) {
  canvas.width = image.width;
  canvas.height = image.height;
  canvas.getContext('2d')!.putImageData(image, 0, 0);
}

function drawGlyphs(theme: Theme): string[] {
  const list = document.querySelector<HTMLOListElement>('[data-glyphs]')!;
  list.replaceChildren();
  const atlas = glyphAtlasRaster();
  const ink = look.palette[theme].bezelIvory;
  const drawn: string[] = [];
  GLYPH_NAMES.forEach((name, index) => {
    const cell = look.glyph(name);
    const item = document.createElement('li');
    item.dataset.glyph = name;
    const canvas = document.createElement('canvas');
    canvas.setAttribute('aria-hidden', 'true');
    drawTo(canvas, tinted(atlas, ink, cell.col * ATLAS.cell, cell.row * ATLAS.cell, ATLAS.cell, ATLAS.cell));
    const label = document.createElement('b');
    label.textContent = name;
    const where = document.createElement('span');
    where.textContent = index < 12 ? (index < 8 ? `T${index} sign` : 'unassigned sign') : `T${index - 12} numeral`;
    item.append(canvas, label, where);
    list.append(item);
    drawn.push(name);
  });
  return drawn;
}

function drawMeander(theme: Theme): number {
  const canvas = document.querySelector<HTMLCanvasElement>('[data-meander]')!;
  const strip = meanderRaster();
  const tile = document.createElement('canvas');
  drawTo(tile, tinted(strip, look.palette[theme].meanderGold));
  const height = 48;
  const scale = height / strip.height;
  const tileWidth = strip.width * scale;
  const width = Math.max(1, Math.round(canvas.clientWidth || 480));
  canvas.width = width * 2;
  canvas.height = height * 2;
  const ctx = canvas.getContext('2d')!;
  ctx.setTransform(2, 0, 0, 2, 0, 0);
  let tiles = 0;
  for (let x = 0; x < width; x += tileWidth) {
    ctx.drawImage(tile, x, 0, tileWidth, height);
    tiles += 1;
  }
  return tiles;
}

function drawStars(theme: Theme) {
  const sprite = starSpriteRaster();
  const star = document.querySelector<HTMLCanvasElement>('[data-star]')!;
  drawTo(star, tinted(sprite, look.palette[theme].starWhite));
  const field = document.querySelector<HTMLCanvasElement>('[data-starfield]')!;
  const width = Math.max(1, Math.round(field.clientWidth || 320));
  field.width = width;
  field.height = 96;
  const ctx = field.getContext('2d')!;
  ctx.clearRect(0, 0, width, 96);
  const tints = ['starWhite', 'starCyan', 'starMagenta'] as const;
  const sprites = tints.map((name) => {
    const c = document.createElement('canvas');
    drawTo(c, tinted(sprite, look.palette[theme][name]));
    return c;
  });
  // A fixed scatter (a small LCG), so the sheet is the same on every load.
  let seed = 7;
  const next = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
  for (let i = 0; i < 140; i += 1) {
    const size = 3 + next() ** 3 * 22;
    ctx.globalAlpha = 0.35 + next() * 0.65;
    ctx.drawImage(sprites[i % 7 === 0 ? 1 : i % 11 === 0 ? 2 : 0]!, next() * width - size / 2, next() * 96 - size / 2, size, size);
  }
  ctx.globalAlpha = 1;
}

function drawPalette(theme: Theme): number {
  const host = document.querySelector<HTMLDivElement>('[data-palette]')!;
  host.replaceChildren();
  let count = 0;
  for (const group of PALETTE_GROUPS) {
    const section = document.createElement('section');
    const head = document.createElement('h3');
    head.textContent = group.title;
    const list = document.createElement('ul');
    for (const name of group.names) {
      const hex = PALETTE[theme][name];
      const item = document.createElement('li');
      item.dataset.swatch = name;
      const chip = document.createElement('i');
      chip.style.setProperty('--swatch', `var(--${kebab(name)})`);
      const label = document.createElement('span');
      label.textContent = name;
      const value = document.createElement('em');
      if (name.startsWith('kind')) {
        const nearest = Math.min(...DECISION_CLASSES.map((cls) => deltaE(hex, PALETTE[theme][cls])));
        value.textContent = `${hex.toUpperCase()}, ΔE ${nearest.toFixed(0)}`;
        item.dataset.deltaE = nearest.toFixed(1);
      } else value.textContent = hex.toUpperCase();
      item.append(chip, label, value);
      list.append(item);
      count += 1;
    }
    section.append(head, list);
    host.append(section);
  }
  return count;
}

function fillEmissiveTable() {
  const body = document.querySelector('[data-table="emissive"] tbody')!;
  const rows: Array<[string, string, string]> = [
    ['Emissive faint', String(look.emissive.faint), 'Unlit glass, catalogued; never blooms'],
    ['Emissive glow', String(look.emissive.glow), 'Atmosphere glows and beams; soft bloom'],
    ['Emissive neon', String(look.emissive.neon), 'Kind edges and lit cores; full bloom'],
    ['Bloom threshold', String(look.bloom.threshold), 'Luminance above it blooms'],
    ['Bloom smoothing', String(look.bloom.smoothing), 'Softness of the threshold'],
    ['Bloom intensity', String(look.bloom.intensity), 'High tier only; the low tier has none'],
    ['Bloom layer', String(look.layers.bloom), 'Base layer is ' + look.layers.base],
  ];
  body.replaceChildren(
    ...rows.map((cells) => {
      const tr = document.createElement('tr');
      for (const text of cells) {
        const td = document.createElement('td');
        td.textContent = text;
        tr.append(td);
      }
      return tr;
    }),
  );
}

// ── Bloom stages (vanilla three.js) ──

interface Stage {
  setTheme(theme: Theme): void;
  render(dt: number): void;
  selected: number;
  calls(): number;
}

function neonEdges(geometry: THREE.BufferGeometry, colour: THREE.Color, level: number) {
  const material = new THREE.LineBasicMaterial({ color: colour.clone().multiplyScalar(level), toneMapped: false });
  return new THREE.LineSegments(new THREE.EdgesGeometry(geometry, 20), material);
}

function annularSector(inner: number, outer: number, sweep: number): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.absarc(0, 0, outer, -sweep / 2, sweep / 2, false);
  shape.absarc(0, 0, inner, sweep / 2, -sweep / 2, true);
  shape.closePath();
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: 0.12, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 1, curveSegments: 10 });
  geometry.center();
  return geometry;
}

function makeStage(canvas: HTMLCanvasElement, build: (scene: THREE.Scene, select: (o: THREE.Object3D) => void) => (theme: Theme) => void, spin: THREE.Object3D[]): Stage {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
  camera.position.set(0, 1.4, 9.5);
  camera.lookAt(0, 0, 0);
  const composer = new EffectComposer(renderer, { frameBufferType: THREE.HalfFloatType, multisampling: 4 });
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new SelectiveBloomEffect(scene, camera, {
    luminanceThreshold: look.bloom.threshold,
    luminanceSmoothing: look.bloom.smoothing,
    intensity: look.bloom.intensity,
    mipmapBlur: true,
  });
  bloom.selection.layer = look.layers.bloom;
  composer.addPass(new EffectPass(camera, bloom));
  let selected = 0;
  const select = (object: THREE.Object3D) => {
    bloom.selection.add(object);
    selected += 1;
  };
  const setTheme = build(scene, select);
  const resize = () => {
    const { clientWidth: w, clientHeight: h } = canvas;
    if (w === 0 || h === 0) return;
    renderer.setSize(w, h, false);
    composer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  new ResizeObserver(resize).observe(canvas);
  resize();
  return {
    setTheme(theme) {
      setTheme(theme);
      scene.background = look.colour(theme, 'voidDeep');
    },
    render(dt) {
      for (const object of spin) object.rotation.y += dt * 0.35;
      renderer.info.reset();
      renderer.info.autoReset = false;
      composer.render(dt);
    },
    get selected() {
      return selected;
    },
    calls: () => renderer.info.render.calls,
  };
}

const KINDS = [
  { name: 'tool', label: 'Tool, a star', core: 'kindToolCore', edge: 'kindToolEdge' },
  { name: 'need', label: 'Need', core: 'kindNeedCore', edge: 'kindNeedEdge' },
  { name: 'cluster', label: 'Cluster', core: 'kindClusterBody', edge: 'kindClusterEdge' },
  { name: 'tier', label: 'Tier', core: 'kindTierBody', edge: 'kindTierEdge' },
  { name: 'note', label: 'Free note', core: 'kindNoteCore', edge: 'kindNoteEdge' },
] as const satisfies ReadonlyArray<{ name: string; label: string; core: PaletteName; edge: PaletteName }>;

function kindGeometry(name: (typeof KINDS)[number]['name']): THREE.BufferGeometry {
  switch (name) {
    case 'tool':
      return new THREE.OctahedronGeometry(0.62);
    case 'need':
      return new THREE.TorusGeometry(0.44, 0.12, 6, 8);
    case 'cluster': {
      const geometry = new THREE.CapsuleGeometry(0.3, 0.6, 3, 8);
      geometry.rotateZ(Math.PI / 2);
      geometry.scale(1, 1, 0.35);
      return geometry;
    }
    case 'tier':
      return annularSector(0.35, 0.85, 0.9).rotateZ(Math.PI / 2);
    case 'note':
      return new THREE.CylinderGeometry(0.26, 0.26, 0.95, 3).rotateZ(0.5);
  }
}

function kindsStage(canvas: HTMLCanvasElement): Stage {
  const spin: THREE.Object3D[] = [];
  return makeStage(
    canvas,
    (scene, select) => {
      const sky = new THREE.HemisphereLight(undefined, undefined, 0.6);
      const key = new THREE.DirectionalLight(undefined, 1.4);
      key.position.set(2, 4, 5);
      scene.add(sky, key);
      const bodies: Array<{ body: THREE.MeshStandardMaterial; edge: THREE.LineBasicMaterial; kind: (typeof KINDS)[number] }> = [];
      KINDS.forEach((kind, i) => {
        const geometry = kindGeometry(kind.name);
        const holder = new THREE.Group();
        holder.position.set((i - 2) * 2.05, 0.2, 0);
        const body = new THREE.MeshStandardMaterial({ roughness: 0.18, metalness: 0.1, transparent: true, opacity: 0.88, emissiveIntensity: look.emissive.faint });
        const mesh = new THREE.Mesh(geometry, body);
        const edges = neonEdges(geometry, new THREE.Color(), look.emissive.neon);
        select(edges);
        holder.add(mesh, edges);
        scene.add(holder);
        spin.push(holder);
        bodies.push({ body, edge: edges.material as THREE.LineBasicMaterial, kind });
      });
      // Structure: an engraved ivory ring under the row, on the base layer only. It must stay crisp.
      const ringMaterial = new THREE.LineBasicMaterial({ toneMapped: false });
      const ring = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(Array.from({ length: 160 }, (_, k) => new THREE.Vector3(Math.cos((k / 160) * Math.PI * 2) * 5.6, -1.05, Math.sin((k / 160) * Math.PI * 2) * 1.1))), ringMaterial);
      scene.add(ring);
      return (theme) => {
        for (const { body, edge, kind } of bodies) {
          body.color.copy(look.colour(theme, kind.core)).multiplyScalar(kind.core.endsWith('Body') ? 1 : 0.5);
          body.emissive.copy(look.colour(theme, kind.edge));
          edge.color.copy(look.colour(theme, kind.edge)).multiplyScalar(look.emissive.neon);
        }
        ringMaterial.color.copy(look.colour(theme, 'ringIvory')).multiplyScalar(0.8);
        sky.color.copy(look.colour(theme, 'lightSky'));
        sky.groundColor.copy(look.colour(theme, 'lightGround'));
        key.color.copy(look.colour(theme, 'lightKey'));
      };
    },
    spin,
  );
}

function emissiveStage(canvas: HTMLCanvasElement): Stage {
  const spin: THREE.Object3D[] = [];
  const levels = [look.emissive.faint, look.emissive.glow, look.emissive.neon];
  return makeStage(
    canvas,
    (scene, select) => {
      const materials: THREE.MeshBasicMaterial[] = [];
      levels.forEach((_, i) => {
        const geometry = new THREE.OctahedronGeometry(0.85);
        const material = new THREE.MeshBasicMaterial({ toneMapped: false });
        const mesh = new THREE.Mesh(geometry, material);
        mesh.position.set((i - 1) * 2.6, 0, 0);
        select(mesh);
        scene.add(mesh);
        spin.push(mesh);
        materials.push(material);
      });
      return (theme) => materials.forEach((m, i) => m.color.copy(look.colour(theme, 'kindToolEdge')).multiplyScalar(levels[i]!));
    },
    spin,
  );
}

// ── Wiring ──

const stages: Stage[] = [];
let theme = readTheme();
let measures = { swatches: 0, glyphCells: [] as string[], meanderTiles: 0 };

function apply(next: Theme) {
  theme = next;
  paintVariables(theme);
  for (const button of document.querySelectorAll<HTMLButtonElement>('[data-theme-button]')) button.setAttribute('aria-pressed', String(button.dataset.themeButton === theme));
  measures = { swatches: drawPalette(theme), glyphCells: drawGlyphs(theme), meanderTiles: drawMeander(theme) };
  drawStars(theme);
  for (const stage of stages) {
    stage.setTheme(theme);
    stage.render(0);
  }
}

function hook(): DirectionSheetHook {
  return {
    theme,
    reduced,
    swatches: measures.swatches,
    glyphCells: measures.glyphCells,
    bloom: { layer: look.layers.bloom, threshold: look.bloom.threshold, selected: stages.reduce((sum, s) => sum + s.selected, 0), stages: stages.length },
    emissive: { ...look.emissive },
    meanderTiles: measures.meanderTiles,
    drawCalls: stages.reduce((sum, s) => sum + s.calls(), 0),
  };
}

function start() {
  fillEmissiveTable();
  paintVariables(theme);
  stages.push(kindsStage(document.querySelector('[data-stage="kinds"] canvas')!), emissiveStage(document.querySelector('[data-stage="emissive"] canvas')!));
  const legend = document.querySelector('[data-legend="kinds"]')!;
  legend.replaceChildren(
    ...KINDS.map((kind) => {
      const li = document.createElement('li');
      const span = document.createElement('span');
      span.textContent = kind.edge;
      li.append(kind.label, span);
      return li;
    }),
  );
  for (const button of document.querySelectorAll<HTMLButtonElement>('[data-theme-button]')) {
    button.addEventListener('click', () => {
      const params = new URLSearchParams(window.location.hash.slice(1));
      params.set('theme', button.dataset.themeButton!);
      window.location.hash = params.toString();
    });
  }
  window.addEventListener('hashchange', () => apply(readTheme()));
  Object.defineProperty(window, 'directionSheet', { get: hook, configurable: true });
  apply(theme);

  let last = performance.now();
  let frames = 0;
  const loop = (now: number) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (!reduced || frames < 2) for (const stage of stages) stage.render(reduced ? 0 : dt);
    frames += 1;
    if (frames === 2) root.dataset.ready = 'true';
    if (!reduced || frames < 2) requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}

try {
  start();
} catch (error) {
  root.dataset.ready = 'error';
  throw error;
}
