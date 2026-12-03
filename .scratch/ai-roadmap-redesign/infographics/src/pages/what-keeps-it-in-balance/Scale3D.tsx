/**
 * Page 19's scene: the scale of the balance drawing in 3D, after the pattern in src/three/Drawing3D.tsx. Only
 * the scale is 3D; everything round it is the still's own <svg>, laid over the canvas with the scale's solids
 * hidden. The camera is set to the still's view (balance.ts, project), so at rest the 3D scale lands where the
 * still draws it.
 *
 * The owner chooses the thin or the thick human residual by its box in the drawing, and the scale tips to that
 * side; choosing it again sets the scale level. Dragging turns the scale a little. What stands on a pan, and
 * the pan's name, move with the pan.
 *
 * The two loops run as tokens round their rings for as long as the page is shown, and are told apart by how
 * they move as well as by their letter and line: the reinforcing contraction speeds up and grows on every lap,
 * the balancing response slows and shrinks. They are a flow, not a change of state, so the probe's settled
 * follows the scale only.
 */
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { RefObject } from 'react';
import { BoxGeometry, BufferGeometry, CylinderGeometry, EdgesGeometry, Float32BufferAttribute, MeshBasicMaterial, SphereGeometry, Vector3 } from 'three';
import type { Group, OrthographicCamera } from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { tokenColour } from '../../three/colours.ts';
import type { SceneProps } from '../../three/Drawing3D.tsx';
import { ELEVATION, panCentre, PATHWAYS, PIVOT, project, RESIDUALS, SCALE, SIDE, tiltFor, VIEW } from './balance.ts';
import type { Choice, Pathway } from './balance.ts';

/** How far the owner may turn the scale from its rest, in radians. */
const TURN = 0.3;
/** The beam as a damped spring: it swings past its rest a little and settles within about two seconds. */
const STIFFNESS = 26;
const DAMPING = 6;
/** The share of ink over paper on each solid, as the still mixes them. */
const TONE = { baseTop: 0.22, baseSide: 0.55, panTop: 0.1, panSide: 0.45, metal: 0.7 } as const;

/** The drawing's frame inside a canvas of this size: the still's <svg> is fitted the same way (xMidYMid meet). */
function frameIn(width: number, height: number) {
  const scale = Math.min(width / VIEW.width, height / VIEW.height);
  const w = width / scale;
  const h = height / scale;
  return { x: (VIEW.width - w) / 2, y: (VIEW.height - h) / 2, w, h };
}

const face = (share: number) => new MeshBasicMaterial({ color: tokenColour('paper', { token: 'ink', share }), polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 8 });

/** An upright disc or post: its side in one tone, its upper face in another, and its rims outlined. */
function Cylinder({ radius, tall, top, side, y = 0 }: { radius: number; tall: number; top: number; side: number; y?: number }) {
  const geometry = useMemo(() => new CylinderGeometry(radius, radius, tall, 64), [radius, tall]);
  const edges = useMemo(() => new EdgesGeometry(geometry, 30), [geometry]);
  // CylinderGeometry's groups: the side, the upper face, the lower face.
  const materials = useMemo(() => [face(side), face(top), face(side)], [top, side]);
  const ink = useMemo(() => tokenColour('ink'), []);
  useEffect(
    () => () => {
      geometry.dispose();
      edges.dispose();
      materials.forEach((material) => material.dispose());
    },
    [geometry, edges, materials],
  );
  return (
    <group position={[0, y - tall / 2, 0]}>
      <mesh geometry={geometry} material={materials} />
      <lineSegments geometry={edges}>
        <lineBasicMaterial color={ink} />
      </lineSegments>
    </group>
  );
}

/** A pan: its disc, and the two chains up to the beam's end. */
function Pan() {
  const chains = useMemo(() => {
    const made = new BufferGeometry();
    made.setAttribute('position', new Float32BufferAttribute([0, SCALE.hang, 0, -SCALE.panRadius, 0, 0, 0, SCALE.hang, 0, SCALE.panRadius, 0, 0], 3));
    return made;
  }, []);
  const muted = useMemo(() => tokenColour('muted'), []);
  useEffect(() => () => chains.dispose(), [chains]);
  return (
    <>
      <lineSegments geometry={chains}>
        <lineBasicMaterial color={muted} />
      </lineSegments>
      <Cylinder radius={SCALE.panRadius} tall={SCALE.panThickness} top={TONE.panTop} side={TONE.panSide} />
    </>
  );
}

/** The camera, the scale, its tipping, and what the overlay moves with the pans. */
function Scale({ choice, overlay, moving, settled }: { choice: Choice; overlay: RefObject<HTMLDivElement | null> } & Pick<SceneProps, 'moving' | 'settled'>) {
  const camera = useThree((state) => state.camera) as OrthographicCamera;
  const gl = useThree((state) => state.gl);
  const size = useThree((state) => state.size);
  const invalidate = useThree((state) => state.invalidate);
  const angle = useRef(0);
  const speed = useRef(0);
  const resting = useRef(false);
  const beam = useRef<Group>(null);
  const pans = useRef<Record<Pathway, Group | null>>({ thin: null, thick: null });

  // The camera frames the drawing as the still's <svg> is framed: the pivot at PIVOT, one model unit a drawing unit.
  useLayoutEffect(() => {
    const frame = frameIn(size.width, size.height);
    camera.left = frame.x - PIVOT.x;
    camera.right = frame.x + frame.w - PIVOT.x;
    camera.top = PIVOT.y - frame.y;
    camera.bottom = PIVOT.y - frame.y - frame.h;
    camera.near = 1;
    camera.far = 8000;
    camera.zoom = 1;
    camera.updateProjectionMatrix();
    invalidate();
  }, [camera, size.width, size.height, invalidate]);

  const controls = useMemo(() => {
    const polar = Math.PI / 2 - ELEVATION;
    camera.position.setFromSphericalCoords(4000, polar, 0);
    camera.up.set(0, 1, 0);
    camera.lookAt(0, 0, 0);
    const made = new OrbitControls(camera, gl.domElement);
    made.enablePan = false;
    made.enableZoom = false;
    made.enableDamping = false;
    made.rotateSpeed = 0.5;
    made.minAzimuthAngle = -TURN;
    made.maxAzimuthAngle = TURN;
    made.minPolarAngle = polar;
    made.maxPolarAngle = polar;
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

  // A new choice: the motion starts, and the probe hears it.
  useEffect(() => {
    resting.current = false;
    moving();
    invalidate();
  }, [choice, moving, invalidate]);

  const metal = useMemo(() => face(TONE.metal), []);
  const beamGeometry = useMemo(() => new BoxGeometry(SCALE.arm * 2, SCALE.beamThickness, SCALE.beamThickness), []);
  const beamEdges = useMemo(() => new EdgesGeometry(beamGeometry), [beamGeometry]);
  const finial = useMemo(() => new SphereGeometry(SCALE.finialRadius, 32, 16), []);
  const ink = useMemo(() => tokenColour('ink'), []);
  useEffect(
    () => () => {
      metal.dispose();
      beamGeometry.dispose();
      beamEdges.dispose();
      finial.dispose();
    },
    [metal, beamGeometry, beamEdges, finial],
  );

  // What the overlay moves with each pan. Found on the first frame that has it; its markup never changes.
  const followers = useRef<Record<Pathway, SVGGElement | null> | null>(null);
  const point = useMemo(() => new Vector3(), []);

  useFrame((_, delta) => {
    const target = tiltFor(choice);
    if (!resting.current) {
      // Two half steps keep the spring stable on a slow frame.
      const step = Math.min(delta, 0.05) / 2;
      for (let i = 0; i < 2; i += 1) {
        speed.current += (STIFFNESS * (target - angle.current) - DAMPING * speed.current) * step;
        angle.current += speed.current * step;
      }
      if (Math.abs(target - angle.current) < 0.0005 && Math.abs(speed.current) < 0.002) {
        angle.current = target;
        speed.current = 0;
        resting.current = true;
        settled();
      } else {
        invalidate();
      }
    }
    if (beam.current) beam.current.rotation.z = angle.current;
    const holder = overlay.current;
    if (!followers.current && holder) {
      followers.current = { thin: holder.querySelector<SVGGElement>('[data-pan="thin"]'), thick: holder.querySelector<SVGGElement>('[data-pan="thick"]') };
    }
    const frame = frameIn(size.width, size.height);
    // The camera may have been turned this frame; project against its current matrices.
    camera.updateMatrixWorld();
    for (const key of PATHWAYS) {
      const centre = panCentre(SIDE[key], angle.current);
      pans.current[key]?.position.set(...centre);
      // Where the camera now sees the pan, against where the still draws it.
      point.set(...centre).project(camera);
      const [restX, restY] = project(...panCentre(SIDE[key], 0));
      const x = frame.x + ((point.x + 1) / 2) * frame.w - restX;
      const y = frame.y + ((1 - point.y) / 2) * frame.h - restY;
      followers.current?.[key]?.setAttribute('transform', `translate(${x.toFixed(2)} ${y.toFixed(2)})`);
    }
  });

  return (
    <>
      <Cylinder radius={SCALE.baseRadius} tall={SCALE.baseThickness} top={TONE.baseTop} side={TONE.baseSide} y={-SCALE.column} />
      <Cylinder radius={SCALE.columnRadius} tall={SCALE.column} top={TONE.metal} side={TONE.metal} />
      <mesh geometry={finial} material={metal} />
      <group ref={beam}>
        <mesh geometry={beamGeometry} material={metal} />
        <lineSegments geometry={beamEdges}>
          <lineBasicMaterial color={ink} />
        </lineSegments>
      </group>
      {PATHWAYS.map((key) => (
        <group
          key={key}
          ref={(group) => {
            pans.current[key] = group;
          }}
          position={panCentre(SIDE[key], 0)}
        >
          <Pan />
        </group>
      ))}
    </>
  );
}

/** One lap pattern of a loop's tokens, in ms. */
const CYCLE = 8000;
const LAPS = 3;
const SHAPE = 2.5;
/** Four tokens to a ring of three stations: the stations hide a token as it passes, and never all at once. */
const TOKENS = 4;

/**
 * Runs tokens round each ring of the overlay. A reinforcing loop (R) speeds up and its tokens grow through the
 * cycle; a balancing loop (B) slows and its tokens shrink. Returns how to stop.
 */
function runLoops(holder: HTMLElement): () => void {
  const rings = [...holder.querySelectorAll<SVGGElement>('[data-loop]')].map((ring) => {
    const layer = ring.querySelector<SVGGElement>('[data-loop-tokens]');
    const tokens = Array.from({ length: TOKENS }, () => {
      const token = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
      token.setAttribute('class', 'token');
      layer?.append(token);
      return token;
    });
    return { reinforcing: ring.dataset.kind === 'R', cx: Number(ring.dataset.cx), cy: Number(ring.dataset.cy), r: Number(ring.dataset.r), tokens };
  });
  const start = performance.now();
  let frame = 0;
  const tick = (now: number) => {
    const u = ((now - start) % CYCLE) / CYCLE;
    // The fade at either end hides the jump back to the start of the cycle.
    const opacity = Math.min(1, u / 0.06, (1 - u) / 0.06);
    for (const ring of rings) {
      const progress = ring.reinforcing ? (Math.exp(SHAPE * u) - 1) / (Math.exp(SHAPE) - 1) : (1 - Math.exp(-SHAPE * u)) / (1 - Math.exp(-SHAPE));
      const radius = ring.reinforcing ? 4 + 5 * u : 9 - 5 * u;
      ring.tokens.forEach((token, i) => {
        const angle = -Math.PI / 2 + (i / TOKENS + LAPS * progress) * 2 * Math.PI;
        token.setAttribute('cx', (ring.cx + ring.r * Math.cos(angle)).toFixed(2));
        token.setAttribute('cy', (ring.cy + ring.r * Math.sin(angle)).toFixed(2));
        token.setAttribute('r', radius.toFixed(2));
        token.setAttribute('opacity', opacity.toFixed(3));
      });
    }
    frame = requestAnimationFrame(tick);
  };
  frame = requestAnimationFrame(tick);
  return () => {
    cancelAnimationFrame(frame);
    rings.forEach((ring) => ring.tokens.forEach((token) => token.remove()));
  };
}

export function Scale3D({ still, moving, settled, fail }: SceneProps) {
  const [choice, setChoice] = useState<Choice>(null);
  const overlay = useRef<HTMLDivElement>(null);

  useEffect(() => (overlay.current ? runLoops(overlay.current) : undefined), []);

  // The residuals' boxes become the owner's two choices.
  useEffect(() => {
    const holder = overlay.current;
    if (!holder) return;
    const boxes = PATHWAYS.map((key) => ({ key, box: holder.querySelector<SVGGElement>(`[data-pathway="${key}"]`) }));
    const stops = boxes.map(({ key, box }) => {
      if (!box) return () => undefined;
      const choose = (event: Event) => {
        // A source mark inside the box opens its page; it is not a choice.
        if (event.target instanceof Element && event.target.closest('a')) return;
        setChoice((was) => (was === key ? null : key));
      };
      const onKey = (event: KeyboardEvent) => {
        if (event.key !== 'Enter' && event.key !== ' ') return;
        event.preventDefault();
        choose(event);
      };
      box.setAttribute('role', 'button');
      box.setAttribute('tabindex', '0');
      box.setAttribute('aria-label', `${RESIDUALS[key].name}: tip the scale`);
      box.addEventListener('click', choose);
      box.addEventListener('keydown', onKey);
      return () => {
        box.removeEventListener('click', choose);
        box.removeEventListener('keydown', onKey);
      };
    });
    return () => stops.forEach((stop) => stop());
  }, []);
  useEffect(() => {
    const holder = overlay.current;
    if (!holder) return;
    for (const key of PATHWAYS) {
      const chosen = choice === key;
      const box = holder.querySelector(`[data-pathway="${key}"]`);
      box?.setAttribute('aria-pressed', String(chosen));
      box?.classList.toggle('chosen', chosen);
      holder.querySelector(`[data-arrow="${key}"]`)?.classList.toggle('chosen', chosen);
    }
  }, [choice]);

  return (
    <div className="three-stage balance-stage">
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
        <Scale choice={choice} overlay={overlay} moving={moving} settled={settled} />
      </Canvas>
      <div className="three-overlay" ref={overlay} dangerouslySetInnerHTML={{ __html: still }} />
      <p className="balance-hint">Choose a residual to tip the scale</p>
    </div>
  );
}
