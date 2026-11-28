/**
 * The obelisk asset, on its own: the standing stone of black glass, a shaft and a cap, with its
 * marks cut into the front face and the tiers' names into the left. A drag turns the stone and the wheel brings it nearer.
 *
 * Fragment: tool=on lights the tip of the cap, as a selected tool does; view=rest|front names the
 * camera.
 */
import { Canvas, useThree } from '@react-three/fiber';
import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import * as THREE from 'three';
import data from 'virtual:obelisk-data';
import '../../../../src/fonts.css';
import '../marcellus.css';
import { GLASS, studio } from '../asset/glass';
import '../asset/asset.css';
import { Obelisk, OBELISK, OBELISK_STUDIO } from './Obelisk';
import './obelisk.css';

const TIERS = data.tiers.map((tier) => tier.id);
const asked = new URLSearchParams(window.location.hash.slice(1));
const VIEWS: Record<string, { position: THREE.Vector3Tuple; target: THREE.Vector3Tuple }> = {
  rest: { position: [-9.1, 7.2, 21.2], target: [0, OBELISK.apex / 2, 0] },
  front: { position: [0, 5.4, 25], target: [0, OBELISK.apex / 2, 0] },
};

/** Sets the camera, and lets a drag turn it and the wheel bring it nearer. */
function Rig() {
  const { camera, gl, invalidate } = useThree();
  useEffect(() => {
    const view = VIEWS[asked.get('view') ?? 'rest'] ?? VIEWS.rest!;
    const target = new THREE.Vector3(...view.target);
    const offset = new THREE.Spherical().setFromVector3(new THREE.Vector3(...view.position).sub(target));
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
      offset.phi = THREE.MathUtils.clamp(offset.phi - (event.clientY - held.y) * 0.005, 0.3, 1.55);
      held = { x: event.clientX, y: event.clientY };
      place();
    };
    const up = () => (held = null);
    const wheel = (event: WheelEvent) => {
      event.preventDefault();
      offset.radius = THREE.MathUtils.clamp(offset.radius * Math.exp(event.deltaY * 0.001), 8, 60);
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

function App() {
  const [tool, setTool] = useState(asked.get('tool') === 'on');
  return (
    <>
      <Canvas
        frameloop="demand"
        dpr={[1, 2]}
        gl={{ antialias: true, preserveDrawingBuffer: true }}
        camera={{ fov: 26, near: 0.1, far: 400 }}
        onCreated={({ gl, scene, invalidate }) => {
          gl.toneMapping = THREE.NeutralToneMapping;
          gl.toneMappingExposure = 1;
          gl.setClearColor(GLASS.stage);
          scene.environment = studio(gl, OBELISK_STUDIO);
          invalidate();
          requestAnimationFrame(() => requestAnimationFrame(() => (document.documentElement.dataset.ready = 'true')));
        }}
      >
        <ambientLight color={GLASS.ambient.colour} intensity={GLASS.ambient.strength} />
        <directionalLight color={GLASS.direct.colour} intensity={GLASS.direct.strength} position={[...GLASS.direct.position]} />
        <Rig />
        <Obelisk tool={tool} tiers={TIERS} />
      </Canvas>
      <header className="title">
        <h1>Agentic OS tool framework</h1>
        <p>Obelisk asset · shaft, cap and its marks</p>
      </header>
      <footer className="legend emitters" role="group" aria-label="The state of the stone">
        <button type="button" className="emitter" aria-pressed={tool} onClick={() => setTool(!tool)}>
          Tool selected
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
