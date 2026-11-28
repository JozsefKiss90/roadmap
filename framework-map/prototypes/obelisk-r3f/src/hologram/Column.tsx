/**
 * Column: the obelisk, drawn on a canvas of its own. With the stack off it stands in the middle of
 * the page at its full size, seen level and straight from the front: only its front face shows, as
 * a flat figure. With the stack on it stands where the rail stood, a little smaller, seen from the
 * left and turned a little to the stack. On the way from one to the other it turns once about
 * itself, and the camera goes from the one sight to the other. The marks are cut into the stone and
 * drawn with it; over each lies a button of the page with nothing drawn in it, so the marks can be
 * reached by pointer, by touch and by keyboard alike.
 */
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { GLASS, studio } from '../asset/glass';
import { cutCorners, cutsOf, MARK_NAMES, modeCut, Obelisk, OBELISK, OBELISK_STUDIO, POWER, tierCut } from '../obelisk/Obelisk';
import type { Cut, Mark, Tone } from '../obelisk/Obelisk';
import { roman } from '../roman';
import { THEMES } from '../theme';
import type { Theme } from '../theme';
import { isTurned } from '../turn';
import { goStack, goTier, reducedMotion, setView, useView } from '../store';

/** Where a cut is drawn, in pixels of the canvas. */
interface Spot {
  left: number;
  top: number;
  width: number;
  height: number;
}
type Spots = Record<string, Spot>;

const FIELD = 22;
/** Beside the stack the camera looks at the stone's front face from the left, as the asset page does, so the glass is lit the same way. */
const TOWARDS_CAMERA = new THREE.Vector3(-9.1, 2.35, 21.2).normalize();
/** With the stack off the camera stands level before the front face. */
const FRONT = new THREE.Vector3(0, 0, 1);
/** Beside the stack the stone is turned a little to it, so the tiers' names on its left face can be read. */
const YAW = 0.21;
/** How far the stone is turned at a place of its way: not at all in the middle of the page, and one whole turn more on the way. */
const yawAt = (at: number): number => YAW * at + 2 * Math.PI * (1 - at);
/** The size of the stone that stands beside the stack, as a share of its full size. */
export const DOCKED = 0.88;
/** The full stone's share of the canvas's height and of its width, at most. */
export const FILL = { height: 0.96, width: 0.92 };
/** How far the camera's line lies from the front face's own. */
const ASKEW = Math.atan2(-TOWARDS_CAMERA.x, TOWARDS_CAMERA.z) + YAW;
/** How wide the stone is drawn for its height, seen cornerwise from that camera. */
export const STONE_ASPECT = (2 * OBELISK.shaft.base * (Math.cos(ASKEW) + Math.sin(ASKEW))) / OBELISK.apex;
/** A button is no smaller than this, however small its cut is drawn. */
const LEAST_BUTTON = 32;
/** How long the stone takes from the middle of the page to its column, and back. */
const TRANSIT_MS = 1100;

const UP = new THREE.Vector3(0, 1, 0);
const TARGET = new THREE.Vector3(0, OBELISK.apex / 2, 0);
const ease = (t: number): number => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

/** Sets a camera so the whole stone stands in a canvas of this size, as it stands at a place of its way: 0 in the middle of the page, 1 in its column. */
function aim(camera: THREE.PerspectiveCamera, size: { width: number; height: number }, at: number): void {
  const share = shareAt(at);
  const tan = Math.tan(THREE.MathUtils.degToRad(FIELD / 2));
  const aspect = size.width / size.height;
  // The foot of the shaft, seen cornerwise, is the widest the stone is drawn.
  const range = Math.max(OBELISK.apex / FILL.height / (2 * tan), (STONE_ASPECT * OBELISK.apex) / FILL.width / (2 * tan * aspect)) / share;
  camera.fov = FIELD;
  camera.aspect = aspect;
  camera.near = 1;
  camera.far = range * 3;
  camera.position.copy(TARGET).addScaledVector(sight.copy(FRONT).lerp(TOWARDS_CAMERA, at).normalize(), range);
  camera.lookAt(TARGET);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
}

const sight = new THREE.Vector3();
/** How far the studio is turned for the stone seen from the front: its tall softbox stands before the front face. */
const FRONT_STUDIO = -Math.atan2(9, 16);

const MODE_NAMES: Record<Theme, string> = { light: 'Light mode', dark: 'Dark mode' };

/** The room the stone stands in, for one mode: the ground behind it and the studio it reflects. */
function Room() {
  const gl = useThree((state) => state.gl);
  const scene = useThree((state) => state.scene);
  const invalidate = useThree((state) => state.invalidate);
  useLayoutEffect(() => {
    const room = studio(gl, OBELISK_STUDIO);
    gl.setClearColor(GLASS.stage);
    scene.environment = room;
    invalidate();
    return () => {
      scene.environment = null;
      room.dispose();
    };
  }, [gl, scene, invalidate]);
  return (
    <>
      <ambientLight color={GLASS.ambient.colour} intensity={GLASS.ambient.strength} />
      <directionalLight color={GLASS.direct.colour} intensity={GLASS.direct.strength} position={[...GLASS.direct.position]} />
    </>
  );
}

/** `at` is 0 for the stone in the middle of the page and 1 for the stone in its column. */
function shareAt(at: number): number {
  return THREE.MathUtils.lerp(1, DOCKED, at);
}

/**
 * The stone and its camera. `docked` is whether it stands in its column; a change of it sends the
 * stone on its way, one turn about itself. `onSpots` is told where the cuts are drawn once it stands.
 */
function Stone({ docked, cuts, onSpots, theme, ...stone }: { docked: boolean; cuts: readonly Cut[]; onSpots: (spots: Spots) => void; theme: Theme; tool: boolean; tiers: readonly string[]; tones: Record<string, Tone> }) {
  const camera = useThree((state) => state.camera) as THREE.PerspectiveCamera;
  const size = useThree((state) => state.size);
  const scene = useThree((state) => state.scene);
  const invalidate = useThree((state) => state.invalidate);
  const turning = useRef<THREE.Group>(null);
  const way = useRef({ at: docked ? 1 : 0, from: 0, to: docked ? 1 : 0, since: 0, moving: false });

  const stand = useCallback(
    (at: number): void => {
      way.current.at = at;
      aim(camera, size, at);
      if (turning.current) turning.current.rotation.y = yawAt(at);
      // The studio turns with the stone, twice as far, so each face still shows the softbox it showed unturned.
      // Seen from the front, the studio is turned so the front face shows the tall softbox.
      scene.environmentRotation.y = THREE.MathUtils.lerp(FRONT_STUDIO, 2 * YAW, at);
      invalidate();
    },
    [camera, size, scene, invalidate],
  );

  // A change of the place sets the stone going; a change of the canvas only draws it again where it is.
  useEffect(() => {
    const to = docked ? 1 : 0;
    const going = way.current;
    if (going.to === to) return;
    going.to = to;
    if (reducedMotion()) {
      going.moving = false;
      stand(to);
      return;
    }
    going.from = going.at;
    going.since = performance.now();
    going.moving = true;
    document.documentElement.dataset.stone = 'moving';
    invalidate();
  }, [docked, stand, invalidate]);

  useFrame(() => {
    const going = way.current;
    if (!going.moving) return;
    const t = Math.min(1, (performance.now() - going.since) / TRANSIT_MS);
    stand(THREE.MathUtils.lerp(going.from, going.to, ease(t)));
    if (t === 1) {
      going.moving = false;
      document.documentElement.dataset.stone = 'still';
    }
  });

  useLayoutEffect(() => {
    if (size.width === 0 || size.height === 0) return;
    stand(way.current.at);
    // The buttons lie where the cuts will be drawn once the stone stands.
    const standing = camera.clone();
    aim(standing, size, docked ? 1 : 0);
    const spots: Spots = Object.fromEntries(
        cuts.map((cut) => {
          const drawn = cutCorners(cut).map((corner) => {
            const seen = corner.applyAxisAngle(UP, docked ? YAW : 0).project(standing);
            return { x: ((seen.x + 1) / 2) * size.width, y: ((1 - seen.y) / 2) * size.height };
          });
          const xs = drawn.map((point) => point.x);
          const ys = drawn.map((point) => point.y);
          const width = Math.max(LEAST_BUTTON, Math.max(...xs) - Math.min(...xs));
          const height = Math.max(LEAST_BUTTON, Math.max(...ys) - Math.min(...ys));
          return [cut.id, { left: (Math.min(...xs) + Math.max(...xs) - width) / 2, top: (Math.min(...ys) + Math.max(...ys) - height) / 2, width, height }];
        }),
    );
    // The sun and the moon lie side by side: on a small stone their buttons meet halfway and do not overlap.
    const [sun, moon] = [spots[modeCut('light')], spots[modeCut('dark')]];
    if (sun && moon && sun.left + sun.width > moon.left) {
      const meet = (sun.left + sun.width + moon.left) / 2;
      sun.width = meet - sun.left;
      moon.width = moon.left + moon.width - meet;
      moon.left = meet;
    }
    onSpots(spots);
  }, [camera, size, docked, cuts, stand, onSpots]);

  return (
    <group ref={turning} rotation-y={yawAt(docked ? 1 : 0)}>
      <Obelisk key={theme} {...stone} />
    </group>
  );
}

/**
 * `legend` is whether the legend of the decision classes is on the page, `power` whether the stack
 * is called up, and `tiers` the tiers the stone names, the topmost first.
 */
export function Column({ legend, power, tiers }: { legend: boolean; power: boolean; tiers: readonly { id: string; label: string }[] }) {
  const view = useView();
  const [spots, setSpots] = useState<Spots | null>(null);
  const [under, setUnder] = useState<string | null>(null);
  const onSpots = useCallback((next: Spots) => setSpots(next), []);
  const ids = useMemo(() => tiers.map((tier) => tier.id), [tiers]);
  const cuts = useMemo(() => cutsOf(ids), [ids]);
  const projected = view.selected || view.about ? null : view.holo;

  /** What a cut stands for: the power mark, a tier, or one of the icons. */
  const partOf = (cut: Cut) => {
    const tier = tiers.find((each) => tierCut(each.id) === cut.id);
    const mode = THEMES.find((each) => modeCut(each) === cut.id);
    if (mode) return { name: MODE_NAMES[mode], on: view.theme === mode, press: () => setView({ theme: mode }) };
    if (cut.id === POWER) return { name: power ? 'Stack: on' : 'Call up the stack', on: power, press: () => setView({ power: !power }) };
    if (tier) return { name: `Tier ${roman(tier.id)} · ${tier.label}`, on: view.tier === tier.id, press: () => (view.tier === tier.id ? goStack() : goTier(tier.id)) };
    const mark = cut.id as Mark;
    if (mark === 'legend') return { name: MARK_NAMES.legend, on: legend, press: () => setView({ legend: !legend }) };
    return { name: MARK_NAMES[mark], on: projected === mark, press: () => setView({ holo: projected === mark ? null : mark, selected: null, about: null }) };
  };
  /** With the stack off, only the power mark and the two modes can be pressed, and the other cuts are dark. */
  const always = (cut: Cut): boolean => cut.id === POWER || cut.id.startsWith('mode:');
  const reachable = (cut: Cut): boolean => power || always(cut);
  const toneOf = (cut: Cut): Tone => {
    if (!reachable(cut)) return 'dormant';
    if ((power || cut.id.startsWith('mode:')) && partOf(cut).on) return 'on';
    return under === cut.id ? 'hover' : 'rest';
  };
  const tones = Object.fromEntries(cuts.map((cut) => [cut.id, toneOf(cut)]));

  return (
    <aside className="column" aria-label="Obelisk">
      <div className="stone">
        <Canvas
          aria-hidden="true"
          resize={{ offsetSize: isTurned() }}
          frameloop="demand"
          dpr={[1, 2]}
          gl={{ antialias: true, alpha: false }}
          camera={{ fov: FIELD, near: 1, far: 400 }}
          onCreated={({ gl }) => {
            gl.toneMapping = THREE.NeutralToneMapping;
            gl.toneMappingExposure = 1;
          }}
        >
          <Room key={view.theme} />
          <Stone theme={view.theme} docked={power} cuts={cuts} onSpots={onSpots} tool={power && (view.selected !== null || view.about !== null)} tiers={ids} tones={tones} />
        </Canvas>
        {spots && (
          <nav className="slots" aria-label="Marks of the obelisk">
            {cuts.map((cut) => {
              // With the stack off the left face is out of sight, and its cuts have no button.
              if (!power && cut.face === 'left') return null;
              const part = partOf(cut);
              return (
                <button
                  key={cut.id}
                  type="button"
                  className="slot"
                  aria-label={part.name}
                  title={part.name}
                  aria-pressed={part.on}
                  disabled={!reachable(cut)}
                  data-call={cut.id === POWER && !power ? '' : undefined}
                  style={spots[cut.id]}
                  onClick={part.press}
                  onPointerEnter={() => setUnder(cut.id)}
                  onPointerLeave={() => setUnder((was) => (was === cut.id ? null : was))}
                  onFocus={() => setUnder(cut.id)}
                  onBlur={() => setUnder((was) => (was === cut.id ? null : was))}
                />
              );
            })}
          </nav>
        )}
      </div>
    </aside>
  );
}
