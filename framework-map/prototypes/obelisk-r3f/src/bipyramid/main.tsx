/**
 * The obsidian bipyramid asset, on its own: L3.5's hull in the obelisk's black glass, polished, with
 * sharp edges. A drag turns the stone and the wheel brings it nearer.
 *
 * Fragment: substrate=clear thins the dark body so the holographic grains show through it;
 * grains=on draws L3.5's point set inside the glass; view=rest|side|low names the camera.
 */
import { Canvas, useThree } from '@react-three/fiber';
import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import * as THREE from 'three';
import '../../../../src/fonts.css';
import { GLASS, studio } from '../asset/glass';
import '../asset/asset.css';
import '../obelisk/obelisk.css';
import { BIPYRAMID, BIPYRAMID_STUDIO, HolographicGrains, ObsidianBipyramid } from './Bipyramid';

const asked = new URLSearchParams(window.location.hash.slice(1));
const target: THREE.Vector3Tuple = [0, BIPYRAMID.lift, 0];
/** rest and side look along L3.5's own review views, from further back; low looks up at the lower faces. */
const VIEWS: Record<string, { position: THREE.Vector3Tuple; target: THREE.Vector3Tuple }> = {
  rest: { position: [1.1, 0.66, 2.9], target },
  side: { position: [0, 0.32, 3.1], target },
  low: { position: [1.7, -0.8, 2.4], target },
};

/** Sets the camera, and lets a drag turn it and the wheel bring it nearer. */
function Rig() {
  const { camera, gl, invalidate } = useThree();
  useEffect(() => {
    const view = VIEWS[asked.get('view') ?? 'rest'] ?? VIEWS.rest!;
    const centre = new THREE.Vector3(...view.target);
    const offset = new THREE.Spherical().setFromVector3(new THREE.Vector3(...view.position).sub(centre));
    const place = () => {
      camera.position.setFromSpherical(offset).add(centre);
      camera.lookAt(centre);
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
      offset.phi = THREE.MathUtils.clamp(offset.phi - (event.clientY - held.y) * 0.005, 0.15, Math.PI - 0.15);
      held = { x: event.clientX, y: event.clientY };
      place();
    };
    const up = () => (held = null);
    const wheel = (event: WheelEvent) => {
      event.preventDefault();
      offset.radius = THREE.MathUtils.clamp(offset.radius * Math.exp(event.deltaY * 0.001), 0.9, 8);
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
  }, [camera, gl, invalidate]);
  return null;
}

/** Draws the scene again when a switch changes. */
function Redraw({ on }: { on: string }) {
  const invalidate = useThree((state) => state.invalidate);
  useEffect(() => invalidate(), [on, invalidate]);
  return null;
}

function App() {
  const [clear, setClear] = useState(asked.get('substrate') === 'clear');
  const [grains, setGrains] = useState(asked.get('grains') === 'on');
  return (
    <>
      <Canvas
        frameloop="demand"
        dpr={[1, 2]}
        gl={{ antialias: true, preserveDrawingBuffer: true }}
        camera={{ fov: 26, near: 0.01, far: 100 }}
        onCreated={({ gl, scene, invalidate }) => {
          gl.toneMapping = THREE.NeutralToneMapping;
          gl.toneMappingExposure = 1;
          gl.setClearColor(GLASS.stage);
          scene.environment = studio(gl, BIPYRAMID_STUDIO);
          invalidate();
          requestAnimationFrame(() => requestAnimationFrame(() => (document.documentElement.dataset.ready = 'true')));
        }}
      >
        <ambientLight color={GLASS.ambient.colour} intensity={GLASS.ambient.strength} />
        <directionalLight color={GLASS.direct.colour} intensity={GLASS.direct.strength} position={[...GLASS.direct.position]} />
        <Rig />
        <Redraw on={`${clear}${grains}`} />
        {grains && <HolographicGrains />}
        <ObsidianBipyramid substrate={clear ? BIPYRAMID.substrate.clear : BIPYRAMID.substrate.solid} />
      </Canvas>
      <header className="title">
        <h1>Agentic OS tool framework</h1>
        <p>Obsidian bipyramid · L3.5 hull in black glass</p>
      </header>
      <footer className="legend emitters" role="group" aria-label="The state of the stone">
        <button type="button" className="emitter" aria-pressed={clear} onClick={() => setClear(!clear)}>
          Clear substrate
        </button>
        <button type="button" className="emitter" aria-pressed={grains} onClick={() => setGrains(!grains)}>
          Holographic grains
        </button>
      </footer>
    </>
  );
}

createRoot(document.getElementById('app')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
