/**
 * The obelisk asset, on its own: the standing stone of black glass with its four slots and its cap,
 * and the light the emitter that is on throws to a frame beside it. A drag turns the stone and the
 * wheel brings it nearer.
 *
 * Fragment: emit=search|lens|filters|outline|tool|off names the emitter that is on; view=rest|front
 * names the camera.
 */
import { Canvas, useThree } from '@react-three/fiber';
import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import * as THREE from 'three';
import '../../../../src/fonts.css';
import { GLASS, studio } from '../asset/glass';
import '../asset/asset.css';
import { Beam, EMITTER_NAMES, Obelisk, OBELISK, OBELISK_STUDIO, SLOTS } from './Obelisk';
import type { Emitter } from './Obelisk';
import './obelisk.css';

const asked = new URLSearchParams(window.location.hash.slice(1));
const EMITTERS: Emitter[] = [...SLOTS, 'tool'];
const first = asked.get('emit');
const FIRST: Emitter | null = first === 'off' ? null : (EMITTERS.find((each) => each === first) ?? 'search');

const VIEWS: Record<string, { position: THREE.Vector3Tuple; target: THREE.Vector3Tuple }> = {
  rest: { position: [-11.5, 7.2, 22], target: [-2.4, OBELISK.apex / 2, 0.8] },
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
  const [active, setActive] = useState<Emitter | null>(FIRST);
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
        <Obelisk active={active} />
        {active && <Beam emitter={active} />}
      </Canvas>
      <header className="title">
        <h1>Agentic OS tool framework</h1>
        <p>Obelisk asset · plinth, shaft, cap, four slots</p>
      </header>
      <footer className="legend emitters" role="group" aria-label="The emitter that is on">
        <span className="legend-name">Emitter</span>
        {EMITTERS.map((emitter) => (
          <button key={emitter} type="button" className="emitter" aria-pressed={active === emitter} onClick={() => setActive(active === emitter ? null : emitter)}>
            <i aria-hidden="true" />
            {EMITTER_NAMES[emitter]}
          </button>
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
