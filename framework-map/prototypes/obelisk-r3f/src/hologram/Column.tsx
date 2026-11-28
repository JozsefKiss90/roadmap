/**
 * Column: what stands where the rail stood. The obelisk fills it, drawn on a canvas of its own. The
 * marks are cut into the stone and drawn with it; over each lies a button of the page with nothing
 * drawn in it, so the marks can be reached by pointer, by touch and by keyboard alike.
 */
import { Canvas, useThree } from '@react-three/fiber';
import { useCallback, useLayoutEffect, useState } from 'react';
import * as THREE from 'three';
import { GLASS, studio } from '../asset/glass';
import { MARK_NAMES, markCorners, MARKS, Obelisk, OBELISK, OBELISK_STUDIO } from '../obelisk/Obelisk';
import type { Mark } from '../obelisk/Obelisk';
import { setView, useView } from '../store';

/** Where a mark is drawn, in pixels of the canvas. */
interface Spot {
  left: number;
  top: number;
  width: number;
  height: number;
}
type Spots = Record<Mark, Spot>;

const FIELD = 22;
/** The camera looks at the stone's front face from the left, as the asset page does, so the glass is lit the same way. */
const TOWARDS_CAMERA = new THREE.Vector3(-9.1, 2.35, 21.2).normalize();
/** The stone's share of the canvas's height and of its width, at most. */
export const FILL = { height: 0.96, width: 0.92 };
/** How wide the stone is drawn for its height, seen cornerwise from that camera. */
export const STONE_ASPECT = (2 * OBELISK.shaft.base * (Math.abs(TOWARDS_CAMERA.z) + Math.abs(TOWARDS_CAMERA.x))) / OBELISK.apex;
/** A button is no smaller than this, however small its mark is drawn. */
const LEAST_BUTTON = 32;

/** Sets the camera so the whole stone stands in the canvas, and tells where its marks are drawn. */
function Rig({ onSpots }: { onSpots: (spots: Spots) => void }) {
  const camera = useThree((state) => state.camera) as THREE.PerspectiveCamera;
  const size = useThree((state) => state.size);
  const invalidate = useThree((state) => state.invalidate);
  useLayoutEffect(() => {
    if (size.width === 0 || size.height === 0) return;
    const tan = Math.tan(THREE.MathUtils.degToRad(FIELD / 2));
    // The foot of the shaft, seen cornerwise, is the widest the stone is drawn.
    const across = STONE_ASPECT * OBELISK.apex;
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
    onSpots(
      Object.fromEntries(
        MARKS.map((mark) => {
          const drawn = markCorners(mark).map((corner) => {
            const at = corner.project(camera);
            return { x: ((at.x + 1) / 2) * size.width, y: ((1 - at.y) / 2) * size.height };
          });
          const xs = drawn.map((point) => point.x);
          const ys = drawn.map((point) => point.y);
          const width = Math.max(LEAST_BUTTON, Math.max(...xs) - Math.min(...xs));
          const height = Math.max(LEAST_BUTTON, Math.max(...ys) - Math.min(...ys));
          return [mark, { left: (Math.min(...xs) + Math.max(...xs) - width) / 2, top: (Math.min(...ys) + Math.max(...ys) - height) / 2, width, height }];
        }),
      ) as Spots,
    );
    invalidate();
  }, [camera, size.width, size.height, invalidate, onSpots]);
  return null;
}

/** `legend` is whether the legend of the decision classes is on the page. */
export function Column({ legend }: { legend: boolean }) {
  const view = useView();
  const [spots, setSpots] = useState<Spots | null>(null);
  const onSpots = useCallback((next: Spots) => setSpots(next), []);
  const projected = view.selected ? null : view.holo;
  const isOn = (mark: Mark): boolean => (mark === 'legend' ? legend : projected === mark);
  const press = (mark: Mark): void => {
    if (mark === 'legend') setView({ legend: !legend });
    else setView({ holo: projected === mark ? null : mark, selected: null });
  };
  return (
    <aside className="column" aria-label="Obelisk">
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
          <Obelisk tool={view.selected !== null} on={MARKS.filter(isOn)} />
        </Canvas>
        {spots && (
          <nav className="slots" aria-label="Marks of the obelisk">
            {MARKS.map((mark) => (
              <button key={mark} type="button" className="slot" aria-label={MARK_NAMES[mark]} title={MARK_NAMES[mark]} aria-pressed={isOn(mark)} style={spots[mark]} onClick={() => press(mark)} />
            ))}
          </nav>
        )}
      </div>
    </aside>
  );
}
