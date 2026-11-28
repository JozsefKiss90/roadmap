/**
 * The obsidian asset, close up: one plate of black glass, the cells cut into it, and the crystal
 * cubes of the tools inside. The three parts are Plate, its cells and Cubes; this page only sets
 * them together under the specimen's light. The cells and the cubes are real clusters of the graph.
 *
 * Fragment: clusters=3D,7A names the clusters shown; view=top|front|rest names the camera.
 */
import { Canvas, useThree } from '@react-three/fiber';
import { StrictMode, useEffect, useMemo } from 'react';
import { createRoot } from 'react-dom/client';
import * as THREE from 'three';
import data from 'virtual:obelisk-data';
import '../../../../src/fonts.css';
import { Cubes } from './Cubes';
import type { CubePlace } from './Cubes';
import { GLASS, REST_VIEW, STEP_HUES, STEPS, studio } from './glass';
import { Plate } from './Plate';
import type { CellRect } from './Plate';
import './asset.css';

const asked = new URLSearchParams(window.location.hash.slice(1));
const DEFAULT_CLUSTERS = ['3D', '7A'];

/** The named clusters' cells, set side by side on one plate with the map's own padding and gap. */
function specimenPlate(ids: string[]) {
  const { platePadding, cellGap } = data.metrics;
  const found = ids.map((id) => data.flat.cells.find((cell) => cell.cluster === id)).filter((cell) => cell !== undefined);
  const width = found.reduce((sum, cell) => sum + cell.width, 0) + cellGap * (found.length - 1) + 2 * platePadding;
  const depth = Math.max(...found.map((cell) => cell.depth)) + 2 * platePadding;
  const cells: CellRect[] = [];
  const places: CubePlace[] = [];
  let left = -width / 2 + platePadding;
  for (const cell of found) {
    const x = left + cell.width / 2;
    cells.push({ id: cell.cluster, x, z: 0, width: cell.width, depth: cell.depth });
    for (const mark of data.flat.marks) {
      if (mark.cluster !== cell.cluster) continue;
      places.push({ id: mark.tool, x: x + mark.x - cell.x, z: mark.z - cell.z, step: data.tools[mark.tool]!.step });
    }
    left += cell.width + cellGap;
  }
  return { width, depth, cells, places };
}

/** Where the camera stands, for a plate nine units wide: the specimen's own view, and two more. */
const VIEWS: Record<string, { position: THREE.Vector3Tuple; target: THREE.Vector3Tuple }> = {
  rest: REST_VIEW,
  top: { position: [1.5, 12.5, 4.5], target: [0, -0.2, 0] },
  front: { position: [3.2, 2.2, 11.5], target: [0, -0.3, 0] },
};

/** Sets the camera for the plate's width, and lets a drag turn it and the wheel bring it nearer. */
function Rig({ width, depth }: { width: number; depth: number }) {
  const { camera, gl, invalidate } = useThree();
  useEffect(() => {
    const view = VIEWS[asked.get('view') ?? 'rest'] ?? VIEWS.rest!;
    // The specimen's slab is 9 by 4.2; the camera stands off far enough for the plate's longer measure.
    const scale = Math.max(width / 9, depth / 5.4);
    const target = new THREE.Vector3(...view.target);
    const offset = new THREE.Spherical().setFromVector3(new THREE.Vector3(...view.position).multiplyScalar(scale).sub(target));
    const place = () => {
      camera.position.setFromSpherical(offset).add(target);
      camera.lookAt(target);
      invalidate();
    };
    place();
    const element = gl.domElement;
    let held: { x: number; y: number } | null = null;
    const down = (event: PointerEvent) => {
      held = { x: event.clientX, y: event.clientY };
      element.setPointerCapture(event.pointerId);
    };
    const move = (event: PointerEvent) => {
      if (!held) return;
      offset.theta -= (event.clientX - held.x) * 0.005;
      offset.phi = THREE.MathUtils.clamp(offset.phi - (event.clientY - held.y) * 0.005, 0.15, 1.5);
      held = { x: event.clientX, y: event.clientY };
      place();
    };
    const up = () => (held = null);
    const wheel = (event: WheelEvent) => {
      event.preventDefault();
      offset.radius = THREE.MathUtils.clamp(offset.radius * Math.exp(event.deltaY * 0.001), 3 * scale, 30 * scale);
      place();
    };
    element.addEventListener('pointerdown', down);
    element.addEventListener('pointermove', move);
    element.addEventListener('pointerup', up);
    element.addEventListener('wheel', wheel, { passive: false });
    return () => {
      element.removeEventListener('pointerdown', down);
      element.removeEventListener('pointermove', move);
      element.removeEventListener('pointerup', up);
      element.removeEventListener('wheel', wheel);
    };
  }, [camera, gl, invalidate, width, depth]);
  return null;
}

function App() {
  const plate = useMemo(() => specimenPlate((asked.get('clusters') ?? '').split(',').filter(Boolean).length > 0 ? asked.get('clusters')!.split(',') : DEFAULT_CLUSTERS), []);
  const counts = STEPS.map((step) => ({ step, count: plate.places.filter((place) => place.step === step).length }));
  return (
    <>
      <Canvas
        frameloop="demand"
        dpr={[1, 2]}
        gl={{ antialias: true, preserveDrawingBuffer: true }}
        camera={{ fov: 30, near: 0.1, far: 400 }}
        onCreated={({ gl, scene, invalidate }) => {
          gl.toneMapping = THREE.NeutralToneMapping;
          gl.toneMappingExposure = 1;
          gl.setClearColor(GLASS.stage);
          scene.environment = studio(gl);
          invalidate();
          requestAnimationFrame(() => requestAnimationFrame(() => (document.documentElement.dataset.ready = 'true')));
        }}
      >
        <ambientLight color={GLASS.ambient.colour} intensity={GLASS.ambient.strength} />
        <directionalLight color={GLASS.direct.colour} intensity={GLASS.direct.strength} position={[...GLASS.direct.position]} />
        <Rig width={plate.width} depth={plate.depth} />
        <Plate width={plate.width} depth={plate.depth} cells={plate.cells} />
        <Cubes places={plate.places} side={data.metrics.markSize} />
      </Canvas>
      <header className="title">
        <h1>Agentic OS tool framework</h1>
        <p>Obsidian asset · plate, cells, cubes</p>
      </header>
      <footer className="legend">
        <span className="legend-name">{plate.cells.map((cell) => `${cell.id} ${data.clusters[cell.id]?.label ?? ''}`).join(' · ')}</span>
        {counts.map(({ step, count }) => (
          <span key={step} className="legend-step">
            <i className={`glyph glyph-${step}`} style={{ color: STEP_HUES[step] }} />
            {step[0]!.toUpperCase() + step.slice(1)} <b>{count}</b>
          </span>
        ))}
      </footer>
    </>
  );
}

createRoot(document.getElementById('app')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
