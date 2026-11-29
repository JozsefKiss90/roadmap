/**
 * Page 7's scene: the iceberg in 3D, after the pattern in src/three/Drawing3D.tsx. The two solids of iceberg.ts
 * under an orthographic camera set to the still's 2:1 dimetric view, so that at rest every face and every leader
 * lands where the still draws it. When the page appears, only the part above the surface shows; the part below
 * then grows down to its full depth. The owner hides and shows it again with the button, and can turn the
 * iceberg and look at it from lower down by dragging. The labels never leave: they are the still's own <svg>.
 */
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { RefObject } from 'react';
import { BufferAttribute, BufferGeometry, DoubleSide, Vector3 } from 'three';
import type { Group, OrthographicCamera } from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import ledgerJson from '../../../../ledger.json';
import type { Ledger } from '../../ledger.ts';
import { tokenColour } from '../../three/colours.ts';
import type { SceneProps } from '../../three/Drawing3D.tsx';
import { AZIMUTH, iceberg, labelY, POLAR, SHEET, tone, TONES, VIEW, world } from './iceberg.ts';
import type { Part, Vec } from './iceberg.ts';

const ledger = ledgerJson as Ledger;

/** World units per drawing unit: iso() draws a model unit along x as one drawing unit; the camera sees it as √½. */
const K = Math.SQRT1_2;
/**
 * How far the owner may turn the iceberg from its rest, in radians: round to either side, and down towards the
 * waterline (never up: seen from higher, the water surface would grow past the frame's top).
 */
const TURN = 0.5;
const TILT = 0.2;
/** How fast the part below closes on its target: 1 − e^(−rate × seconds). */
const RATE = 3;
/** The share of paper in the water surface's veil, as the still draws it. */
const VEIL = 0.55;

/** The drawing's frame inside a canvas of this size: the still's <svg> is fitted the same way (xMidYMid meet). */
function frameIn(width: number, height: number) {
  const scale = Math.min(width / VIEW.width, height / VIEW.height);
  const w = width / scale;
  const h = height / scale;
  return { x: (VIEW.width - w) / 2, y: (VIEW.height - h) / 2, w, h };
}

/** A part's faces with the still's tones, and the edges between them. */
function useSolid(part: Part) {
  return useMemo(() => {
    const drawn = part.faces.filter((face) => face.drawn);
    const positions: number[] = [];
    const colours: number[] = [];
    const lines: number[] = [];
    const tint = part.focal ? 'accent' : 'ink';
    const tones = TONES[part.focal ? 'focal' : 'plain'];
    const edges = new Set<string>();
    for (const face of drawn) {
      const colour = tokenColour('paper', { token: tint, share: tones[tone(face)] ?? 0 });
      // Model to world swaps two axes, so the winding is turned round to keep the faces' fronts outwards.
      const [a, c, b] = face.points.map(world) as [Vec, Vec, Vec];
      for (const point of [a, b, c]) {
        positions.push(...point);
        colours.push(colour.r, colour.g, colour.b);
      }
      for (const [from, to] of [[a, b], [b, c], [c, a]] as [Vec, Vec][]) {
        const id = [from.join(','), to.join(',')].sort().join(' ');
        if (edges.has(id)) continue;
        edges.add(id);
        lines.push(...from, ...to);
      }
    }
    const faces = new BufferGeometry();
    faces.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
    faces.setAttribute('color', new BufferAttribute(new Float32Array(colours), 3));
    const edgeLines = new BufferGeometry();
    edgeLines.setAttribute('position', new BufferAttribute(new Float32Array(lines), 3));
    return { faces, edges: edgeLines, line: tokenColour('paper', { token: 'ink', share: 0.55 }) };
  }, [part]);
}

function Solid({ part }: { part: Part }) {
  const { faces, edges, line } = useSolid(part);
  useEffect(
    () => () => {
      faces.dispose();
      edges.dispose();
    },
    [faces, edges],
  );
  return (
    <>
      <mesh geometry={faces}>
        <meshBasicMaterial vertexColors polygonOffset polygonOffsetFactor={2} polygonOffsetUnits={8} />
      </mesh>
      <lineSegments geometry={edges}>
        <lineBasicMaterial color={line} />
      </lineSegments>
    </>
  );
}

/** The square of water surface: a veil of paper over what lies below it, and its edge. */
function Sheet() {
  const { fill, edge } = useMemo(() => {
    const corners = [[-SHEET, 0, -SHEET], [SHEET, 0, -SHEET], [SHEET, 0, SHEET], [-SHEET, 0, SHEET]] as Vec[];
    const [a, b, c, d] = corners as [Vec, Vec, Vec, Vec];
    const made = new BufferGeometry();
    made.setAttribute('position', new BufferAttribute(new Float32Array([...a, ...b, ...c, ...a, ...c, ...d]), 3));
    const loop = new BufferGeometry();
    loop.setAttribute('position', new BufferAttribute(new Float32Array(corners.flat()), 3));
    return { fill: made, edge: loop };
  }, []);
  const paper = useMemo(() => tokenColour('paper'), []);
  const line = useMemo(() => tokenColour('paper', { token: 'ink', share: 0.55 }), []);
  useEffect(
    () => () => {
      fill.dispose();
      edge.dispose();
    },
    [fill, edge],
  );
  return (
    <>
      <mesh geometry={fill} renderOrder={1}>
        <meshBasicMaterial color={paper} transparent opacity={VEIL} depthWrite={false} side={DoubleSide} polygonOffset polygonOffsetFactor={2} polygonOffsetUnits={8} />
      </mesh>
      <lineLoop geometry={edge} renderOrder={2}>
        <lineBasicMaterial color={line} />
      </lineLoop>
    </>
  );
}

/** The camera, the solids, the growing of the part below, and the leaders of the overlay. */
function Iceberg({ parts, shown, overlay, moving, settled }: { parts: Part[]; shown: boolean; overlay: RefObject<HTMLDivElement | null> } & Pick<SceneProps, 'moving' | 'settled'>) {
  const camera = useThree((state) => state.camera) as OrthographicCamera;
  const gl = useThree((state) => state.gl);
  const size = useThree((state) => state.size);
  const invalidate = useThree((state) => state.invalidate);
  // How much of the part below is drawn, 0 to 1. It starts hidden and grows down when the page appears.
  const depth = useRef(0);
  const resting = useRef(false);
  const below = useRef<Group>(null);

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
    made.minPolarAngle = POLAR;
    made.maxPolarAngle = POLAR + TILT;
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
  }, [shown, moving, invalidate]);

  // The leaders: each runs from its part's anchor, as the camera now sees it, to its label. Found in the overlay
  // on the first frame that has it; its markup never changes while the scene is up.
  const leaders = useRef<{ part: Part; line: SVGLineElement | null; dot: SVGCircleElement | null }[] | null>(null);
  const point = useMemo(() => new Vector3(), []);

  useFrame((_, delta) => {
    const target = shown ? 1 : 0;
    if (!resting.current) {
      depth.current += (target - depth.current) * (1 - Math.exp(-RATE * Math.min(delta, 0.1)));
      if (Math.abs(target - depth.current) < 0.002) {
        depth.current = target;
        resting.current = true;
        settled();
      } else {
        invalidate();
      }
    }
    if (below.current) {
      below.current.scale.y = Math.max(depth.current, 0.001);
      below.current.visible = depth.current > 0.002;
    }
    const holder = overlay.current;
    if (!leaders.current && holder) {
      leaders.current = parts.map((part) => ({
        part,
        line: holder.querySelector<SVGLineElement>(`[data-part="${part.key}"] [data-role="leader"]`),
        dot: holder.querySelector<SVGCircleElement>(`[data-part="${part.key}"] circle`),
      }));
    }
    const frame = frameIn(size.width, size.height);
    // The owner's drag has moved the camera since the last frame was drawn: bring its matrices up to date, or
    // the leaders are placed by the view before the drag.
    camera.updateMatrixWorld();
    for (const { part, line, dot } of leaders.current ?? []) {
      const [x0, y0, z0] = world(part.anchor);
      point.set(x0, part.key === 'hidden' ? y0 * depth.current : y0, z0).project(camera);
      const x = frame.x + ((point.x + 1) / 2) * frame.w;
      const y = frame.y + ((1 - point.y) / 2) * frame.h;
      dot?.setAttribute('cx', x.toFixed(2));
      dot?.setAttribute('cy', y.toFixed(2));
      line?.setAttribute('x1', (x + 6).toFixed(2));
      line?.setAttribute('y1', y.toFixed(2));
      line?.setAttribute('y2', labelY(part).toFixed(2));
    }
  });

  const [visible, hidden] = parts as [Part, Part];
  return (
    <>
      <group ref={below} scale={[1, 0.001, 1]} visible={false}>
        <Solid part={hidden} />
      </group>
      <Sheet />
      <Solid part={visible} />
    </>
  );
}

export function Iceberg3D({ still, moving, settled, fail }: SceneProps) {
  const parts = useMemo(() => {
    const berg = iceberg(ledger);
    return [berg.visible, berg.hidden];
  }, []);
  const [shown, setShown] = useState(true);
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
        <Iceberg parts={parts} shown={shown} overlay={overlay} moving={moving} settled={settled} />
      </Canvas>
      <div className="three-overlay" ref={overlay} dangerouslySetInnerHTML={{ __html: still }} />
      <button type="button" className="three-action" aria-pressed={!shown} onClick={() => setShown((was) => !was)}>
        {shown ? 'Hide what is below' : 'Show what is below'}
      </button>
    </div>
  );
}
