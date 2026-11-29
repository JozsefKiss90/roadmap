/**
 * Page 3's scene: the AI stack in 3D, after the pattern in src/three/Drawing3D.tsx. The slabs of stack.ts as
 * boxes under an orthographic camera set to the still's 2:1 dimetric view, so that at rest every slab and every
 * leader lands where the still draws it. The stack opens from closed when the page appears; the owner closes
 * and pulls it apart again with the button, and can turn it a little by dragging.
 */
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { RefObject } from 'react';
import { BoxGeometry, EdgesGeometry, MeshBasicMaterial, Vector3 } from 'three';
import type { Group, OrthographicCamera } from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import ledgerJson from '../../../../ledger.json';
import type { Ledger } from '../../ledger.ts';
import { tokenColour } from '../../three/colours.ts';
import type { SceneProps } from '../../three/Drawing3D.tsx';
import { CLOSED_GAP, GAP, labelY, levelZ, parts, THICKNESS, VIEW } from './stack.ts';
import type { Part } from './stack.ts';

const ledger = ledgerJson as Ledger;

/** World units per drawing unit: iso() draws a model unit along x as one drawing unit; the camera sees it as √½. */
const K = Math.SQRT1_2;
/** The still's projection draws a unit of height as tall as a unit along x; a 30° camera sees it √(3/2) taller. */
const HEIGHT = Math.sqrt(2 / 3);
/** The camera's rest: 45° round from x towards y, 30° above the ground (the 2:1 dimetric view). */
const AZIMUTH = Math.PI / 4;
const POLAR = Math.PI / 3;
/**
 * How far the owner may turn the stack from its rest, in radians: a little round, and only towards looking down,
 * so the stack never grows past the frame's top and its right edge stays clear of the label column.
 */
const TURN = 0.25;
const TILT = 0.25;
/** How fast the gap closes on its target: 1 − e^(−rate × seconds). */
const RATE = 4;

/** The share of the tint over paper on the top, left and right faces (type-exploded.md, "Faces and lines"). */
const SHARES = { focal: [0.1, 0.2, 0.32], plain: [0, 0.07, 0.15] } as const;

/** The drawing's frame inside a canvas of this size: the still's <svg> is fitted the same way (xMidYMid meet). */
function frameIn(width: number, height: number) {
  const scale = Math.min(width / VIEW.width, height / VIEW.height);
  const w = width / scale;
  const h = height / scale;
  return { x: (VIEW.width - w) / 2, y: (VIEW.height - h) / 2, w, h };
}

/** One slab: a box with the still's three face tones and its outline. */
function Slab({ part, gap }: { part: Part; gap: RefObject<number> }) {
  const [x0, y0, x1, y1] = part.rect;
  const geometry = useMemo(() => new BoxGeometry(x1 - x0, THICKNESS, y1 - y0), [x0, y0, x1, y1]);
  const edges = useMemo(() => new EdgesGeometry(geometry), [geometry]);
  const tint = part.focal ? 'accent' : 'ink';
  const shares = part.focal ? SHARES.focal : SHARES.plain;
  // BoxGeometry's faces: +x, −x, +y, −y, +z, −z. +y is the top, +x the right (shade) side, +z the left (lit) side.
  const materials = useMemo(() => {
    const [top = 0, left = 0, right = 0] = shares;
    const face = (share: number) => new MeshBasicMaterial({ color: tokenColour('paper', { token: tint, share }), polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 8 });
    return [face(right), face(0), face(top), face(0), face(left), face(0)];
  }, [tint, shares]);
  const outline = useMemo(() => tokenColour(part.focal ? 'accent' : 'ink'), [part.focal]);
  const group = useRef<Group>(null);
  useFrame(() => {
    if (group.current) group.current.position.y = levelZ(part.level, gap.current) + THICKNESS / 2;
  });
  useEffect(
    () => () => {
      geometry.dispose();
      edges.dispose();
      materials.forEach((material) => material.dispose());
    },
    [geometry, edges, materials],
  );
  return (
    <group ref={group} position={[(x0 + x1) / 2, levelZ(part.level, gap.current) + THICKNESS / 2, (y0 + y1) / 2]}>
      <mesh geometry={geometry} material={materials} />
      <lineSegments geometry={edges}>
        <lineBasicMaterial color={outline} />
      </lineSegments>
    </group>
  );
}

/** The camera, the slabs, the opening and closing, and the leaders of the overlay. */
function Stack({ stack, open, overlay, moving, settled }: { stack: Part[]; open: boolean; overlay: RefObject<HTMLDivElement | null> } & Pick<SceneProps, 'moving' | 'settled'>) {
  const camera = useThree((state) => state.camera) as OrthographicCamera;
  const gl = useThree((state) => state.gl);
  const size = useThree((state) => state.size);
  const invalidate = useThree((state) => state.invalidate);
  // The stack starts closed and opens when the page appears, as type-exploded.md's motion does.
  const gap = useRef(CLOSED_GAP);
  const resting = useRef(false);

  // The camera frames the drawing as the still's <svg> is framed: model (0, 0, 0) at (ox, oy).
  useLayoutEffect(() => {
    const frame = frameIn(size.width, size.height);
    camera.left = (frame.x - VIEW.ox) * K;
    camera.right = (frame.x + frame.w - VIEW.ox) * K;
    camera.top = (VIEW.oy - frame.y) * K;
    camera.bottom = (VIEW.oy - frame.y - frame.h) * K;
    camera.near = 1;
    camera.far = 8000;
    camera.zoom = 1;
    camera.updateProjectionMatrix();
    invalidate();
  }, [camera, size.width, size.height, invalidate]);

  const controls = useMemo(() => {
    camera.position.setFromSphericalCoords(4000, POLAR, AZIMUTH);
    camera.up.set(0, 1, 0);
    camera.lookAt(0, 0, 0);
    const made = new OrbitControls(camera, gl.domElement);
    made.enablePan = false;
    made.enableZoom = false;
    made.enableDamping = false;
    made.rotateSpeed = 0.5;
    made.minAzimuthAngle = AZIMUTH - TURN;
    made.maxAzimuthAngle = AZIMUTH + TURN;
    made.minPolarAngle = POLAR - TILT;
    made.maxPolarAngle = POLAR;
    made.update();
    return made;
  }, [camera, gl]);
  useEffect(() => {
    const onChange = () => invalidate();
    controls.addEventListener('change', onChange);
    return () => {
      controls.removeEventListener('change', onChange);
      controls.dispose();
    };
  }, [controls, invalidate]);

  // A new target: the motion starts, and the probe hears it.
  useEffect(() => {
    resting.current = false;
    moving();
    invalidate();
  }, [open, moving, invalidate]);

  // The leaders: each runs from its part's right extreme, as the camera now sees it, to its label. Found in the
  // overlay on the first frame that has it; its markup never changes while the scene is up.
  const leaders = useRef<{ part: Part; line: SVGLineElement | null; dot: SVGCircleElement | null }[] | null>(null);
  const point = useMemo(() => new Vector3(), []);

  useFrame((_, delta) => {
    const target = open ? GAP : CLOSED_GAP;
    if (!resting.current) {
      gap.current += (target - gap.current) * (1 - Math.exp(-RATE * Math.min(delta, 0.1)));
      if (Math.abs(target - gap.current) < 0.25) {
        gap.current = target;
        resting.current = true;
        settled();
      } else {
        invalidate();
      }
    }
    const holder = overlay.current;
    if (!leaders.current && holder) {
      leaders.current = stack.map((part) => ({
        part,
        line: holder.querySelector<SVGLineElement>(`[data-part="${part.key}"] [data-role="leader"]`),
        dot: holder.querySelector<SVGCircleElement>(`[data-part="${part.key}"] circle`),
      }));
    }
    const frame = frameIn(size.width, size.height);
    // The camera may have been turned this frame; project against its current matrices.
    camera.updateMatrixWorld();
    for (const { part, line, dot } of leaders.current ?? []) {
      // The world point of the part's right extreme at mid-thickness: model (x1, y0, z + t/2).
      point.set(part.rect[2], (levelZ(part.level, gap.current) + THICKNESS / 2) * HEIGHT, part.rect[1]).project(camera);
      const x = frame.x + ((point.x + 1) / 2) * frame.w;
      const y = frame.y + ((1 - point.y) / 2) * frame.h;
      dot?.setAttribute('cx', x.toFixed(2));
      dot?.setAttribute('cy', y.toFixed(2));
      line?.setAttribute('x1', (x + 6).toFixed(2));
      line?.setAttribute('y1', y.toFixed(2));
      line?.setAttribute('y2', labelY(part).toFixed(2));
    }
  });

  return (
    // Heights are drawn √(2/3) as tall in the world, so the 30° camera shows them at the still's scale.
    <group scale={[1, HEIGHT, 1]}>
      {stack.map((part) => (
        <Slab key={part.key} part={part} gap={gap} />
      ))}
    </group>
  );
}

export function Stack3D({ still, moving, settled, fail }: SceneProps) {
  const stack = useMemo(() => parts(ledger), []);
  const [open, setOpen] = useState(true);
  const overlay = useRef<HTMLDivElement>(null);
  return (
    <div className="three-stage">
      <Canvas
        flat
        orthographic
        frameloop="demand"
        dpr={[1, 2]}
        resize={{ offsetSize: true }}
        style={{ position: 'absolute', inset: 0 }}
        camera={{ manual: true, position: [0, 0, 4000] }}
        onCreated={({ gl }) => gl.domElement.addEventListener('webglcontextlost', fail)}
      >
        <Stack stack={stack} open={open} overlay={overlay} moving={moving} settled={settled} />
      </Canvas>
      <div className="three-overlay" ref={overlay} dangerouslySetInnerHTML={{ __html: still }} />
      <button type="button" className="three-action" aria-pressed={!open} onClick={() => setOpen((was) => !was)}>
        {open ? 'Close the stack' : 'Pull it apart'}
      </button>
    </div>
  );
}
