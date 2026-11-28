/**
 * Obelisk: the standing stone that takes the rail's place. It is the black glass of the plates and
 * nothing more: a tapered shaft with its edges cut flat, and a pointed cap. What it projects or
 * shows (search, lens, filters, outline, and the legend of the decision classes) is cut into its
 * front face as marks: the icons the map's rail has where it stands as icons. They are part of the
 * stone, so they turn and grow with it. The tip of the cap is glass like the rest, and lights only
 * while a tool is selected. The stone stands on y = 0 with its front face towards +z.
 */
import { useThree } from '@react-three/fiber';
import { Eye, ListFilter, ListTree, Search, Shapes } from 'lucide';
import type { IconNode } from 'lucide';
import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { Faces, GLASS, LOOK_HUES, stoneMaterial } from '../asset/glass';
import type { StudioPanel } from '../asset/glass';

/** What the obelisk projects, from the top mark down. */
export const SLOTS = ['search', 'lens', 'filters', 'outline'] as const;
export type Slot = (typeof SLOTS)[number];
/** Every emitter: the four slots, and the cap for the selected tool. */
export type Emitter = Slot | 'tool';

export const EMITTER_NAMES: Record<Emitter, string> = { search: 'Search', lens: 'Lens', filters: 'Filters', outline: 'Outline', tool: 'Tool' };

/** Every mark cut into the front face, from the top down: the four slots, and the legend of the decision classes. */
export const MARKS = [...SLOTS, 'legend'] as const;
export type Mark = (typeof MARKS)[number];

export const MARK_NAMES: Record<Mark, string> = { search: 'Search', lens: 'Lens', filters: 'Filters', outline: 'Outline', legend: 'Decision class' };

/** The same icons as the rail of the map has for these parts. */
const MARK_ICONS: Record<Mark, IconNode> = { search: Search, lens: Eye, filters: ListFilter, outline: ListTree, legend: Shapes };

/** The stone, in its own units. */
export const OBELISK = {
  /** The shaft's half width at the ground and where the cap begins. */
  shaft: { base: 0.9, top: 0.6, to: 8.5 },
  apex: 9.7,
  chamfer: 0.06,
  /** The side of the square a mark is cut in. */
  mark: 0.58,
  /** The height of each mark's middle. */
  marks: { search: 7, lens: 5.85, filters: 4.7, outline: 3.55, legend: 2.4 } satisfies Record<Mark, number>,
  /** Where the tip of the cap begins. */
  capFrom: 9.25,
} as const;

/** A cut at rest, and the cut of what is on. Neither is a colour: the stone's one colour is its tip. */
const CUT = { rest: '#7F7C76', on: '#F2EFE8' };

/** The shaft's half width at a height. */
const halfAt = (y: number): number => THREE.MathUtils.mapLinear(y, 0, OBELISK.shaft.to, OBELISK.shaft.base, OBELISK.shaft.top);
/** The cap's half width at a height: it closes at the apex. */
const capHalfAt = (y: number): number => THREE.MathUtils.mapLinear(y, OBELISK.shaft.to, OBELISK.apex, OBELISK.shaft.top, 0);

/** A point of the front face turned to the face `turns` quarter turns round. */
const turned = (turns: number, [x, y, z]: THREE.Vector3Tuple): THREE.Vector3Tuple => {
  let [a, b] = [x, z];
  for (let i = 0; i < turns; i += 1) [a, b] = [b, -a];
  return [a, y, b];
};

/** The stone: the shaft and the cap up to its tip. */
export function obeliskGeometry(): THREE.BufferGeometry {
  const { shaft, chamfer } = OBELISK;
  const front = new THREE.Color(GLASS.topFace);
  const side = new THREE.Color(GLASS.sideFace);
  const faces = new Faces();
  const reachAt = (y: number): number => halfAt(y) - chamfer;
  const capTo = OBELISK.capFrom;
  const capReach = (y: number): number => Math.max(capHalfAt(y) - chamfer * (capHalfAt(y) / shaft.top), 0);

  for (let turns = 0; turns < 4; turns += 1) {
    const at = (point: THREE.Vector3Tuple) => turned(turns, point);
    const out = turned(turns, [0, 0, 1]);
    const corner = turned(turns, [1, 0, 1]);
    const colour = turns === 0 ? front : side;
    // This face of the shaft, and the cut edge between it and the next.
    faces.quad(at([-reachAt(0), 0, halfAt(0)]), at([reachAt(0), 0, halfAt(0)]), at([reachAt(shaft.to), shaft.to, halfAt(shaft.to)]), at([-reachAt(shaft.to), shaft.to, halfAt(shaft.to)]), out, colour);
    faces.quad(
      at([reachAt(0), 0, halfAt(0)]),
      at([halfAt(0), 0, reachAt(0)]),
      at([halfAt(shaft.to), shaft.to, reachAt(shaft.to)]),
      at([reachAt(shaft.to), shaft.to, halfAt(shaft.to)]),
      [corner[0], 0, corner[2]],
      front,
    );
    // The cap, up to its tip: this face and its cut edge.
    faces.quad(
      at([-capReach(shaft.to), shaft.to, capHalfAt(shaft.to)]),
      at([capReach(shaft.to), shaft.to, capHalfAt(shaft.to)]),
      at([capReach(capTo), capTo, capHalfAt(capTo)]),
      at([-capReach(capTo), capTo, capHalfAt(capTo)]),
      [out[0], 0.5, out[2]],
      colour,
    );
    faces.quad(
      at([capReach(shaft.to), shaft.to, capHalfAt(shaft.to)]),
      at([capHalfAt(shaft.to), shaft.to, capReach(shaft.to)]),
      at([capHalfAt(capTo), capTo, capReach(capTo)]),
      at([capReach(capTo), capTo, capHalfAt(capTo)]),
      [corner[0], 0.5, corner[2]],
      front,
    );
  }
  return faces.geometry();
}

/** The tip of the cap: glass, or lit for the selected tool. */
function tipGeometry(): THREE.BufferGeometry {
  const { apex, capFrom } = OBELISK;
  const faces = new Faces();
  const front = new THREE.Color(GLASS.topFace);
  const side = new THREE.Color(GLASS.sideFace);
  const half = capHalfAt(capFrom);
  for (let turns = 0; turns < 4; turns += 1) {
    const at = (point: THREE.Vector3Tuple) => turned(turns, point);
    const out = turned(turns, [0, 0, 1]);
    faces.quad(at([-half, capFrom, half]), at([half, capFrom, half]), at([0, apex, 0]), at([0, apex, 0]), [out[0], 0.5, out[2]], turns === 0 ? front : side);
  }
  return faces.geometry();
}

/** The four corners of a mark's square on the front face, in the stone's own space: lower left, lower right, upper right, upper left. */
export function markCorners(mark: Mark): THREE.Vector3[] {
  const y = OBELISK.marks[mark];
  const half = OBELISK.mark / 2;
  // The face leans back as the shaft tapers; the square lies in it.
  const lean = (OBELISK.shaft.base - OBELISK.shaft.top) / OBELISK.shaft.to;
  const up = new THREE.Vector3(0, 1, -lean).normalize().multiplyScalar(half);
  const middle = new THREE.Vector3(0, y, halfAt(y));
  return [
    [-half, -1],
    [half, -1],
    [half, 1],
    [-half, 1],
  ].map(([x, rise]) => middle.clone().addScaledVector(up, rise!).setX(x!));
}

/** A mark's square, as a face to draw its cut on. */
function markGeometry(mark: Mark): THREE.BufferGeometry {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(markCorners(mark).flatMap((corner) => corner.toArray()), 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  return geometry;
}

/** Lucide draws every icon on a 24 by 24 grid. */
const GRID = 24;

function outlineOf(tag: string, attrs: Record<string, string | number | undefined>): Path2D {
  const number = (name: string): number => Number(attrs[name] ?? 0);
  const path = new Path2D();
  if (tag === 'path') return new Path2D(String(attrs.d ?? ''));
  if (tag === 'circle') path.arc(number('cx'), number('cy'), number('r'), 0, Math.PI * 2);
  else if (tag === 'rect') path.roundRect(number('x'), number('y'), number('width'), number('height'), number('rx'));
  else if (tag === 'line') {
    path.moveTo(number('x1'), number('y1'));
    path.lineTo(number('x2'), number('y2'));
  } else throw new Error(`The obelisk cannot cut the SVG element <${tag}> of an icon.`);
  return path;
}

/**
 * A mark as a cut in the glass: the icon's line in white, for the material to tint, and beside it,
 * up and to the left, the wall of the cut that the light from the upper left leaves in shadow.
 */
function markTexture(mark: Mark): THREE.CanvasTexture {
  const side = 256;
  const canvas = document.createElement('canvas');
  canvas.width = side;
  canvas.height = side;
  const context = canvas.getContext('2d')!;
  context.scale(side / (GRID + 4), side / (GRID + 4));
  context.translate(2, 2);
  context.lineCap = 'round';
  context.lineJoin = 'round';
  const cut = (colour: string, width: number, shift: number): void => {
    context.save();
    context.translate(shift, shift);
    context.strokeStyle = colour;
    context.lineWidth = width;
    for (const [tag, attrs] of MARK_ICONS[mark]) context.stroke(outlineOf(tag, attrs));
    context.restore();
  };
  cut('rgba(0, 0, 0, 0.85)', 1.9, -0.55);
  cut('#FFFFFF', 1.5, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

/**
 * The studio the standing stone reflects, for a camera that looks at its front face from the left:
 * a tall softbox the front face shows, a dim one for the left face, and the plates' own softbox
 * overhead for the cap.
 */
export const OBELISK_STUDIO: readonly StudioPanel[] = [
  { colour: '#E6EBF2', strength: 0.9, position: [9, 9, 16], size: [9, 22] },
  { colour: '#C2C5CC', strength: 0.5, position: [-8, 4, -17], size: [10, 20] },
  { colour: '#E6EBF2', strength: 5, position: [-9, 12, 4], size: [10, 8] },
];

/** The stone. `tool` lights the tip of its cap, the one colour it ever shows; `on` names the marks whose cut is bright. */
export function Obelisk({ tool = false, on = [] }: { tool?: boolean; on?: readonly Mark[] }) {
  const stone = useMemo(obeliskGeometry, []);
  const tip = useMemo(tipGeometry, []);
  const glass = useMemo(stoneMaterial, []);
  const light = useMemo(() => new THREE.MeshBasicMaterial({ color: LOOK_HUES.accent, toneMapped: false }), []);
  const cuts = useMemo(() => MARKS.map((mark) => ({ mark, face: markGeometry(mark), texture: markTexture(mark) })), []);
  useEffect(
    () => () => {
      stone.dispose();
      tip.dispose();
      glass.dispose();
      light.dispose();
      cuts.forEach(({ face, texture }) => (face.dispose(), texture.dispose()));
    },
    [stone, tip, glass, light, cuts],
  );
  const invalidate = useThree((state) => state.invalidate);
  const lit = on.join();
  useEffect(() => invalidate(), [tool, lit, invalidate]);
  return (
    <group>
      <mesh geometry={stone} material={glass} />
      <mesh geometry={tip} material={tool ? light : glass} />
      {cuts.map(({ mark, face, texture }) => (
        <mesh key={mark} geometry={face} renderOrder={1}>
          <meshBasicMaterial map={texture} color={on.includes(mark) ? CUT.on : CUT.rest} transparent depthWrite={false} toneMapped={false} polygonOffset polygonOffsetFactor={-2} polygonOffsetUnits={-2} />
        </mesh>
      ))}
    </group>
  );
}
