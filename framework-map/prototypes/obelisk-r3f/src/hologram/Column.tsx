/**
 * Column: what stands where the rail stood. The title is at its head; under it stands the obelisk,
 * drawn on a canvas of its own. Each slot of the stone is a button of the page laid over it, so the
 * slots can be reached by pointer, by touch and by keyboard alike, and the canvas itself is only a
 * picture. The column tells the page where each emitter is drawn, so the page can draw the light from
 * it to the bay.
 */
import { Canvas, useThree } from '@react-three/fiber';
import { useLayoutEffect, useState } from 'react';
import * as THREE from 'three';
import data from 'virtual:obelisk-data';
import { GLASS, studio } from '../asset/glass';
import { EMITTER_NAMES, emitterPlace, Obelisk, OBELISK, OBELISK_STUDIO, SLOTS } from '../obelisk/Obelisk';
import type { Emitter } from '../obelisk/Obelisk';
import { setView, useView } from '../store';

/** Where an emitter is drawn, in pixels of the canvas: its left end, where the light leaves for the bay, and its box. */
export interface EmitterSpot {
  x: number;
  top: number;
  bottom: number;
  left: number;
  right: number;
}
export type Spots = Record<Emitter, EmitterSpot>;

const EMITTERS: Emitter[] = [...SLOTS, 'tool'];
const FIELD = 22;
/** The camera looks at the stone's front face from the left, as the asset page does, so the glass is lit the same way. */
const TOWARDS_CAMERA = new THREE.Vector3(-9.1, 2.35, 21.2).normalize();
/** The stone's share of the canvas's height and of its width, at most. */
const FILL = { height: 0.86, width: 0.78 };

/** Sets the camera so the whole stone stands in the canvas, and tells where its emitters are drawn. */
function Rig({ onSpots }: { onSpots: (spots: Spots) => void }) {
  const camera = useThree((state) => state.camera) as THREE.PerspectiveCamera;
  const size = useThree((state) => state.size);
  const invalidate = useThree((state) => state.invalidate);
  useLayoutEffect(() => {
    if (size.width === 0 || size.height === 0) return;
    const tan = Math.tan(THREE.MathUtils.degToRad(FIELD / 2));
    // The plinth, seen cornerwise, is the widest the stone is drawn.
    const across = 2 * OBELISK.plinth.half * (Math.abs(TOWARDS_CAMERA.z) + Math.abs(TOWARDS_CAMERA.x));
    const range = Math.max(OBELISK.apex / FILL.height / (2 * tan), across / FILL.width / (2 * tan * (size.width / size.height)));
    const target = new THREE.Vector3(0, OBELISK.apex / 2, 0);
    camera.fov = FIELD;
    camera.aspect = size.width / size.height;
    camera.near = 1;
    camera.far = range * 3;
    camera.position.copy(target).addScaledVector(TOWARDS_CAMERA, range);
    camera.lookAt(target);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    const drawn = (point: THREE.Vector3): { x: number; y: number } => {
      const at = point.clone().project(camera);
      return { x: ((at.x + 1) / 2) * size.width, y: ((1 - at.y) / 2) * size.height };
    };
    onSpots(
      Object.fromEntries(
        EMITTERS.map((emitter) => {
          const place = emitterPlace(emitter);
          const top = drawn(place.top);
          const bottom = drawn(place.bottom);
          const left = drawn(place.middle.clone().setX(place.middle.x - place.halfWidth));
          const right = drawn(place.middle.clone().setX(place.middle.x + place.halfWidth));
          return [emitter, { x: left.x, top: top.y, bottom: bottom.y, left: left.x, right: right.x }];
        }),
      ) as Spots,
    );
    invalidate();
  }, [camera, size.width, size.height, invalidate, onSpots]);
  return null;
}

export function Column({ active, spots, onSpots }: { active: Emitter | null; spots: Spots | null; onSpots: (spots: Spots) => void }) {
  const view = useView();
  const [hovered, setHovered] = useState<Emitter | null>(null);
  return (
    <aside className="column" aria-label="Agentic OS tool framework">
      <h1 className="title">Agentic OS tool framework</h1>
      <p className="tag">Obelisk · holograms</p>
      <div className="stone">
        <Canvas
          aria-hidden="true"
          frameloop="demand"
          dpr={[1, 2]}
          gl={{ antialias: true, alpha: false }}
          camera={{ fov: FIELD, near: 1, far: 400 }}
          onCreated={({ gl, scene, invalidate }) => {
            gl.toneMapping = THREE.NeutralToneMapping;
            gl.toneMappingExposure = 1;
            gl.setClearColor(GLASS.stage);
            scene.environment = studio(gl, OBELISK_STUDIO);
            invalidate();
          }}
        >
          <ambientLight color={GLASS.ambient.colour} intensity={GLASS.ambient.strength} />
          <directionalLight color={GLASS.direct.colour} intensity={GLASS.direct.strength} position={[...GLASS.direct.position]} />
          <Rig onSpots={onSpots} />
          <Obelisk active={active} hovered={hovered} />
        </Canvas>
        {spots && (
          <nav className="slots" aria-label="Holograms">
            {SLOTS.map((slot) => {
              const spot = spots[slot];
              const middle = (spot.top + spot.bottom) / 2;
              return (
                <button
                  key={slot}
                  type="button"
                  className="slot"
                  aria-pressed={view.holo === slot}
                  style={{ left: spot.left - 8, width: spot.right - spot.left + 16, top: middle - 30, height: 48 }}
                  onPointerEnter={() => setHovered(slot)}
                  onPointerLeave={() => setHovered(null)}
                  onFocus={() => setHovered(slot)}
                  onBlur={() => setHovered(null)}
                  onClick={() => setView({ holo: view.holo === slot && !view.selected ? null : slot, selected: null })}
                >
                  {EMITTER_NAMES[slot]}
                </button>
              );
            })}
          </nav>
        )}
      </div>
      <p className="stamp tag">
        Data {data.generated}
        <br />
        Build {__BUILD_ID__}
      </p>
    </aside>
  );
}
