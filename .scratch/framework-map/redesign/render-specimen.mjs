/**
 * Renders the black-glass specimen (ticket 19): one chamfered slab of the material the Obsidian
 * Obelisk plan describes, under one broad cool-neutral light from the upper left.
 *
 * It is a three.js render, made in a headless browser from the three.js the map already depends on.
 * It is a study of the material alone, drawn with none of the map's code and none of its geometry.
 *
 * Usage, from the repository root: node .scratch/framework-map/redesign/render-specimen.mjs
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const repositoryRoot = path.resolve(here, '../../..');
const threeRoot = path.join(repositoryRoot, 'framework-map/node_modules/three');
const { launchBrowser } = await import(pathToFileURL(path.join(repositoryRoot, 'framework-map/scripts/launch-browser.mjs')).href);

const WIDTH = 1600;
const HEIGHT = 1000;
const ORIGIN = 'http://specimen.invalid';

/** The values of the render. The three colours are the starting values in the plan (redesign/figma/prompt.md). */
const SPECIMEN = {
  stage: '#0D0D0E',
  topFace: '#1A1B20',
  sideFace: '#101116',
  /** Width, thickness and depth of the slab, and the size of its chamfer, in scene units. */
  slab: { width: 9, thickness: 1.1, depth: 4.2, chamfer: 0.07 },
  material: { roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.05, ior: 1.5, envMapIntensity: 1 },
  /** The one light: a softbox to the upper left, cool-neutral. A dim fill lets the side face be read. */
  softbox: { colour: '#E6EBF2', strength: 6, position: [-9, 9, 4], size: [10, 8] },
  /** The softbox's far end, much dimmer: what the top face reflects as one soft band. */
  band: { colour: '#E6EBF2', strength: 0.5, position: [-12, 9, -17], size: [5, 14] },
  fill: { colour: '#C2C5CC', strength: 0.8, position: [-7, -5, 13], size: [18, 8] },
  /** What shows the body's own colour: even light from all round, and the softbox's direct light. */
  ambient: { colour: '#FFFFFF', strength: 2.4 },
  direct: { colour: '#E6EBF2', strength: 1.2, position: [-9, 9, 4] },
  camera: { position: [7.5, 5.6, 10.5], target: [0, -0.1, 0], fov: 30 },
  exposure: 1,
};

const page_html = `<!doctype html><meta charset="utf-8"><style>html,body{margin:0;background:${SPECIMEN.stage}}canvas{display:block}</style>
<script type="importmap">{"imports":{"three":"${ORIGIN}/build/three.module.js"}}</script>
<script type="module">
import * as THREE from 'three';
const S = ${JSON.stringify(SPECIMEN)};
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(window.devicePixelRatio);
renderer.setSize(${WIDTH}, ${HEIGHT});
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.toneMappingExposure = S.exposure;
renderer.setClearColor(S.stage);
document.body.append(renderer.domElement);

// What the slab reflects: a dark room with the softbox and the fill in it.
const room = new THREE.Scene();
room.add(new THREE.Mesh(new THREE.BoxGeometry(60, 60, 60), new THREE.MeshBasicMaterial({ color: 0x030304, side: THREE.BackSide })));
for (const panel of [S.softbox, S.band, S.fill]) {
  const light = new THREE.Mesh(
    new THREE.PlaneGeometry(...panel.size),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(panel.colour).multiplyScalar(panel.strength), side: THREE.DoubleSide }),
  );
  light.position.set(...panel.position);
  light.lookAt(0, 0, 0);
  room.add(light);
}
const pmrem = new THREE.PMREMGenerator(renderer);
const environment = pmrem.fromScene(room, 0.02).texture;

const scene = new THREE.Scene();
scene.environment = environment;
scene.add(new THREE.AmbientLight(S.ambient.colour, S.ambient.strength));
const direct = new THREE.DirectionalLight(S.direct.colour, S.direct.strength);
direct.position.set(...S.direct.position);
scene.add(direct);

// The slab: a rectangle drawn out to its thickness, with one flat chamfer round the top and the bottom.
const { width, thickness, depth, chamfer } = S.slab;
const outline = new THREE.Shape();
outline.moveTo(-width / 2 + chamfer, -depth / 2 + chamfer);
outline.lineTo(width / 2 - chamfer, -depth / 2 + chamfer);
outline.lineTo(width / 2 - chamfer, depth / 2 - chamfer);
outline.lineTo(-width / 2 + chamfer, depth / 2 - chamfer);
outline.closePath();
const geometry = new THREE.ExtrudeGeometry(outline, {
  depth: thickness - 2 * chamfer,
  bevelEnabled: true,
  bevelSegments: 1,
  bevelSize: chamfer,
  bevelThickness: chamfer,
});
geometry.rotateX(-Math.PI / 2);
geometry.translate(0, -thickness / 2 + chamfer, 0);
// The top face takes the top-face colour and the rest the side-face colour, by where each face points.
const normals = geometry.getAttribute('normal');
const colours = new Float32Array(normals.count * 3);
const top = new THREE.Color(S.topFace);
const side = new THREE.Color(S.sideFace);
for (let i = 0; i < normals.count; i += 1) (normals.getY(i) > 0.9 ? top : side).toArray(colours, i * 3);
geometry.setAttribute('color', new THREE.BufferAttribute(colours, 3));
const slab = new THREE.Mesh(geometry, new THREE.MeshPhysicalMaterial({ vertexColors: true, metalness: 0, ...S.material }));
scene.add(slab);

const camera = new THREE.PerspectiveCamera(S.camera.fov, ${WIDTH} / ${HEIGHT}, 0.1, 200);
camera.position.set(...S.camera.position);
camera.lookAt(...S.camera.target);
renderer.render(scene, camera);
document.documentElement.dataset.ready = 'true';
</script>`;

const browser = await launchBrowser();
try {
  const context = await browser.newContext({ viewport: { width: WIDTH, height: HEIGHT }, deviceScaleFactor: 2 });
  const page = await context.newPage();
  page.on('console', (message) => {
    if (message.type() === 'error') console.error(`console error: ${message.text()}`);
  });
  page.on('pageerror', (error) => console.error(`uncaught error: ${error.message}`));
  await page.route(`${ORIGIN}/**`, (route) => {
    const { pathname } = new URL(route.request().url());
    if (pathname === '/') return route.fulfill({ contentType: 'text/html', body: page_html });
    return route.fulfill({ contentType: 'text/javascript', body: readFileSync(path.join(threeRoot, pathname)) });
  });
  await page.goto(`${ORIGIN}/`);
  await page.waitForSelector('html[data-ready="true"]', { state: 'attached', timeout: 30_000 });
  await page.screenshot({ path: path.join(here, 'black-glass-specimen.png') });
  console.log(`saved black-glass-specimen.png (${WIDTH * 2} x ${HEIGHT * 2}) with ${browser.browserType().name()} ${browser.version()}`);
} finally {
  await browser.close();
}
