/**
 * crystal.html: the hero crystal (L4.1, and L5.3, which wraps the same factory) in close-up, lit and
 * unlit, at 1×, 2× and 4× its size in the panel at 1440 px, on the dark theme, or on the light scene's
 * paper with `#theme=light` (L9.7: the grains multiply the paper toward their deep violets). Each cell is the L4.1
 * factory as the mock-up builds it (the copied factory, the revised look and the line shader),
 * given one tile at the origin, drawn through the panel's own bloom (L9.1, revised). The camera turns
 * slowly round the crystal so the view-angle colour shift shows; under reduced motion it holds still
 * and every edge holds at its mean brightness.
 *
 * Test hook: window.holoCrystal (edgeLuminanceRatio).
 */
import { EffectComposer, EffectPass, RenderPass } from 'postprocessing';
import * as THREE from 'three';
import type { Cartouche } from '@proto/layout/index.ts';
import { look } from '@proto/look/index.ts';
import type { Theme } from '@proto/contract.ts';
import { LayerBloomEffect } from '@proto/effects/l9-selective-bloom/effect.ts';
import { createClusterCartouche } from '@proto/assets/l4-cluster-cartouche/factory.ts';
import { crystalSize } from '@proto/assets/l4-cluster-cartouche/crystal.ts';
import { createVoidBackdrop } from '@proto/assets/l0-void-backdrop/factory.ts';
// the revised look (the bundle swaps it in for today's at the @proto path too; this path gives tsc its type)
import own from '@holo/overrides/look/assets/l4-cluster-cartouche.ts';
import { reducedMotion, tickPulse } from './pulse.ts';

const theme: Theme = new URLSearchParams(location.hash.slice(1)).get('theme') === 'light' ? 'light' : 'dark';
document.documentElement.dataset.theme = theme;
// the scene follows the page here, as the panel's does once L9.7 is on
const sceneLook = { ...look, sceneTheme: theme };
document.querySelector('.theme-name')!.textContent = theme;
const P = own.params;
/** How tall a lit crystal stands in the panel at 1440 px (the design loop's pass 4 capture), CSS px. */
const PANEL_PX = 30;
const SCALES = [1, 2, 4] as const;
const FOV = 30;
const ELEVATION = 0.32;

const tile = (lit: boolean): Cartouche => ({ id: lit ? 'LIT' : 'UNLIT', tier: 'T0', a: 0, r: 0, a0: 0, a1: 0, r0: 0, r1: 0, world: [0, 0, 0] });

interface Cell { composer: EffectComposer; camera: THREE.PerspectiveCamera; update(dt: number): void; distance: number; centreY: number }

function cell(host: HTMLElement, lit: boolean, scale: number): Cell {
  const width = host.clientWidth, height = host.clientHeight;
  const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(2, devicePixelRatio));
  renderer.setSize(width, height);
  renderer.setClearColor(look.colour(theme, 'spaceVoid'));
  host.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  const handle = createClusterCartouche({ cartouches: [tile(lit)], lit: lit ? ['LIT'] : [], theme }, sceneLook);
  // the panel's own void (L0.1, revised) behind the crystal, as in the panel
  const backdrop = createVoidBackdrop({ theme }, sceneLook);
  scene.add(backdrop.group, handle.group);
  // the crystal as tall on screen as in the panel, times the scale
  const h = lit ? P.size.lit.h.value : P.size.unlit.h.value;
  const px = PANEL_PX * scale * (h / P.size.lit.h.value);
  const distance = (h * height) / (2 * Math.tan(THREE.MathUtils.degToRad(FOV / 2)) * px);
  const camera = new THREE.PerspectiveCamera(FOV, width / height, 0.01, 200);
  const composer = new EffectComposer(renderer, { frameBufferType: THREE.HalfFloatType, multisampling: 4 });
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new LayerBloomEffect(scene, camera, sceneLook);
  bloom.setSceneTheme(theme);
  composer.addPass(new EffectPass(camera, bloom));
  composer.setSize(width, height, false);
  const centreY = P.size.base.value + h * 0.55;
  return {
    composer, camera, distance, centreY,
    update(dt) {
      const state = { reduced: reducedMotion(), tier: 'high' as const, nodes: {} };
      backdrop.update(dt, state);
      handle.update(dt, state);
    },
  };
}

function frame(cells: Cell[], turn: number) {
  for (const c of cells) {
    const r = c.distance * Math.cos(ELEVATION);
    c.camera.position.set(Math.sin(turn) * r, c.centreY + c.distance * Math.sin(ELEVATION), Math.cos(turn) * r);
    c.camera.lookAt(0, c.centreY, 0);
  }
}

const cells: Cell[] = [];
for (const host of document.querySelectorAll<HTMLElement>('[data-cell]')) {
  const [state, scale] = host.dataset.cell!.split(':') as [string, string];
  cells.push(cell(host, state === 'lit', Number(scale)));
}
if (cells.length !== SCALES.length * 2) throw new Error(`expected ${SCALES.length * 2} cells, found ${cells.length}`);

let turn = 0.6, last = performance.now();
const loop = (now: number) => {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  tickPulse(now);
  if (!reducedMotion()) turn += dt * 0.25;
  frame(cells, turn);
  for (const c of cells) { c.update(dt); c.composer.render(dt); }
  requestAnimationFrame(loop);
};
requestAnimationFrame((now) => { last = now; loop(now); document.documentElement.dataset.ready = 'true'; });

/** Relative luminance of a linear colour. */
const lum = (c: THREE.Color) => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
(window as unknown as { holoCrystal: object }).holoCrystal = {
  /**
   * The unlit edge's luminance over the lit edge's at rest. The edges are the edge cohort's grains, so an
   * edge's light is a cohort grain's (bright colour × emission × alpha, facing the camera) times the
   * cohort's density along the edge: the unlit has `unlitShare` of the grains on the lit hull scaled
   * down, so per unit of edge it has unlitShare × lit width / unlit width as many. The hot step only
   * raises the lit side.
   */
  edgeLuminanceRatio() {
    const G = P.grains, alpha = G.face.alpha.value + G.face.edge.value;
    const litEdge = lum(look.colour(theme, own.colours.grainBright)) * G.face.emission.value * Math.min(1, alpha);
    const unlitEdge = lum(look.colour(theme, own.colours.grainBrightUnlit)) * G.unlit.emission.value * Math.min(1, alpha * G.unlit.alpha.value);
    const density = G.unlitShare.value * crystalSize(true).w / crystalSize(false).w;
    return (unlitEdge * density) / litEdge;
  },
};
