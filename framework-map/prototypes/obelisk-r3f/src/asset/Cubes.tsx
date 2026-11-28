/**
 * Cubes: one crystal cube for each tool, standing on its cell's floor. Every cube has the same size
 * and the same turn. The step is told by the form on its faces, as on the flat marks: committed is
 * solid, planned has a strong outline, optional a fine one, guarded has corners with open mid-edges.
 *
 * A page may also name cubes to draw faded (a filter leaves them out) or lit (hover and selection),
 * and may listen for the pointer on a cube.
 */
import type { ThreeEvent } from '@react-three/fiber';
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { CRYSTAL, crystalMaterial, Faces, GLASS, LOOK_HUES, PLATE, STEPS } from './glass';
import type { Look, Step } from './glass';

/** A tool's place: the centre of its mark, on the top plane of its plate (`y`, 0 where there is one plate). */
export interface CubePlace {
  id: string;
  x: number;
  y?: number;
  z: number;
  step: Step;
}

export interface CubeEvents {
  onPointerMove?: (event: ThreeEvent<PointerEvent>, place: CubePlace) => void;
  onPointerOut?: () => void;
  onPointerDown?: (event: ThreeEvent<PointerEvent>, place: CubePlace) => void;
  onClick?: (event: ThreeEvent<MouseEvent>, place: CubePlace) => void;
}

/** The outline of each look, in shares of the cube's side: its width, and how long a corner's arm is. */
const OUTLINES: Record<Look, { width: number; arm: number } | null> = {
  committed: null,
  planned: { width: 0.11, arm: 0.5 },
  optional: { width: 0.045, arm: 0.5 },
  guarded: { width: 0.07, arm: 0.28 },
  faded: { width: 0.045, arm: 0.5 },
  accent: null,
};

/** The share of the cube's side its one flat chamfer takes. */
const CHAMFER = 0.06;
/** A lit cube stands this much larger than the cube it covers. */
const ACCENT_GROWTH = 1.04;

const unseen = (): void => undefined;
const floorOf = (place: CubePlace): number => (place.y ?? 0) - PLATE.recess;

/** A cube of the given side, standing on y = 0, with one flat chamfer along every edge. */
function cubeGeometry(side: number): THREE.BufferGeometry {
  const cut = side * CHAMFER;
  const half = side / 2 - cut;
  const outline = new THREE.Shape();
  outline.moveTo(-half, -half);
  outline.lineTo(half, -half);
  outline.lineTo(half, half);
  outline.lineTo(-half, half);
  outline.closePath();
  const geometry = new THREE.ExtrudeGeometry(outline, { depth: side - 2 * cut, bevelEnabled: true, bevelSegments: 1, bevelSize: cut, bevelThickness: cut });
  geometry.rotateX(-Math.PI / 2);
  geometry.translate(0, cut, 0);
  return geometry;
}

/** The outline of a look, drawn on the top face and the four side faces of a cube standing on y = 0. */
function outlineGeometry(side: number, look: Look): THREE.BufferGeometry | null {
  const form = OUTLINES[look];
  if (!form) return null;
  const faces = new Faces();
  const half = side / 2 - side * CHAMFER;
  const width = side * form.width;
  const arm = side * form.arm;
  const proud = side * 0.004;
  const centre = new THREE.Vector3(0, side / 2, 0);
  const hue = new THREE.Color(LOOK_HUES[look]);
  const SIDE_SHARE = CRYSTAL.side;
  const sides: [THREE.Vector3, THREE.Vector3, THREE.Vector3, number][] = [
    [new THREE.Vector3(0, 1, 0), new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 0, 1), 1],
    [new THREE.Vector3(0, 0, 1), new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0), SIDE_SHARE],
    [new THREE.Vector3(0, 0, -1), new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0), SIDE_SHARE],
    [new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 1, 0), SIDE_SHARE],
    [new THREE.Vector3(-1, 0, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 1, 0), SIDE_SHARE],
  ];
  for (const [out, u, v, share] of sides) {
    const colour = hue.clone().multiplyScalar(share);
    const at = (a: number, b: number): THREE.Vector3Tuple =>
      centre.clone().addScaledVector(out, side / 2 + proud).addScaledVector(u, a).addScaledVector(v, b).toArray();
    const strip = (a0: number, a1: number, b0: number, b1: number) => faces.quad(at(a0, b0), at(a1, b0), at(a1, b1), at(a0, b1), out.toArray(), colour);
    // Two arms at each corner; with arms of half the side they meet and close the outline.
    for (const sa of [-1, 1]) {
      for (const sb of [-1, 1]) {
        const far = Math.max(half - arm, 0);
        strip(sa * half, sa * far, sb * half, sb * (half - width));
        strip(sa * half, sa * (half - width), sb * (half - width), sb * far);
      }
    }
  }
  return faces.geometry();
}

/** Every cube of one look: one instanced body, and one instanced outline where the look has one. */
function LookCubes({ look, places, side, events }: { look: Look; places: CubePlace[]; side: number; events?: CubeEvents }) {
  const body = useMemo(() => cubeGeometry(side), [side]);
  const outline = useMemo(() => outlineGeometry(side, look), [side, look]);
  const crystal = useMemo(() => crystalMaterial(look), [look]);
  const ink = useMemo(() => new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }), []);
  const bodies = useRef<THREE.InstancedMesh>(null);
  const outlines = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const matrix = new THREE.Matrix4();
    places.forEach((place, i) => {
      matrix.makeTranslation(place.x, floorOf(place), place.z);
      bodies.current?.setMatrixAt(i, matrix);
      outlines.current?.setMatrixAt(i, matrix);
    });
    for (const mesh of [bodies.current, outlines.current]) {
      if (!mesh) continue;
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
      mesh.computeBoundingBox();
    }
  }, [places]);
  useEffect(() => () => (body.dispose(), outline?.dispose()), [body, outline]);
  if (places.length === 0) return null;
  const told = <E extends PointerEvent | MouseEvent>(listener: ((event: ThreeEvent<E>, place: CubePlace) => void) | undefined) =>
    listener &&
    ((event: ThreeEvent<E>): void => {
      const place = event.instanceId === undefined ? undefined : places[event.instanceId];
      if (place) listener(event, place);
    });
  return (
    <>
      <instancedMesh
        key={`body-${places.length}`}
        ref={bodies}
        args={[body, crystal, places.length]}
        onPointerMove={told(events?.onPointerMove)}
        onPointerOut={events?.onPointerOut}
        onPointerDown={told(events?.onPointerDown)}
        onClick={told(events?.onClick)}
      />
      {outline && <instancedMesh key={`outline-${places.length}`} ref={outlines} args={[outline, ink, places.length]} raycast={unseen} />}
    </>
  );
}

/** A soft dark patch on the floor under each cube, so the cube stands on the floor and does not float. */
function Contacts({ places, side }: { places: CubePlace[]; side: number }) {
  const mesh = useRef<THREE.InstancedMesh>(null);
  const geometry = useMemo(() => new THREE.PlaneGeometry(side * 1.5, side * 1.5).rotateX(-Math.PI / 2), [side]);
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }',
        fragmentShader:
          'uniform float uDark; varying vec2 vUv; void main() { vec2 d = abs(vUv - 0.5) * 2.0; float edge = max(d.x, d.y); gl_FragColor = vec4(0.0, 0.0, 0.0, uDark * (1.0 - smoothstep(0.62, 1.0, edge))); }',
        uniforms: { uDark: { value: GLASS.contact } },
      }),
    [],
  );
  useLayoutEffect(() => {
    const matrix = new THREE.Matrix4();
    places.forEach((place, i) => mesh.current?.setMatrixAt(i, matrix.makeTranslation(place.x, floorOf(place) + 0.002, place.z)));
    if (mesh.current) {
      mesh.current.instanceMatrix.needsUpdate = true;
      mesh.current.computeBoundingSphere();
    }
  }, [places]);
  if (places.length === 0) return null;
  return <instancedMesh key={places.length} ref={mesh} args={[geometry, material, places.length]} raycast={unseen} />;
}

/** The lit cubes: each covers the cube of its tool, and lets the pointer through to it. */
function Accents({ places, side }: { places: CubePlace[]; side: number }) {
  const geometry = useMemo(() => cubeGeometry(side * ACCENT_GROWTH), [side]);
  const material = useMemo(() => crystalMaterial('accent'), []);
  const sunk = (side * (ACCENT_GROWTH - 1)) / 2;
  return (
    <>
      {places.map((place) => (
        <mesh key={place.id} geometry={geometry} material={material} position={[place.x, floorOf(place) - sunk, place.z]} raycast={unseen} />
      ))}
    </>
  );
}

export function Cubes({
  places,
  side,
  dimmed,
  accent,
  events,
}: {
  places: CubePlace[];
  side: number;
  /** The tools drawn faded. */
  dimmed?: ReadonlySet<string>;
  /** The tools drawn lit. */
  accent?: readonly string[];
  events?: CubeEvents;
}) {
  const byLook = useMemo(() => {
    const looks: Look[] = [...STEPS, 'faded'];
    return looks.map((look) => ({ look, places: places.filter((place) => (dimmed?.has(place.id) ? 'faded' : place.step) === look) }));
  }, [places, dimmed]);
  const lit = places.filter((place) => accent?.includes(place.id));
  return (
    <group>
      <Contacts places={places} side={side} />
      {byLook.map(({ look, places: ofLook }) => (
        <LookCubes key={look} look={look} side={side} places={ofLook} events={events} />
      ))}
      <Accents places={lit} side={side} />
    </group>
  );
}
