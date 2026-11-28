/**
 * Obelisk: the standing stone that takes the rail's place. It is the black glass of the plates and
 * nothing more: a tapered shaft with its edges cut flat, and a pointed cap. What it switches is cut
 * into it as marks. On the front face, from the top: the power mark that calls the stack up, then
 * the icons the map's rail has for search, lens, filters and outline, and the legend of the decision
 * classes. On the left face, the face turned to the stack: the short name of each tier, in the order
 * the plates lie. At the foot of the front face, side by side: a sun and a moon, for the light and the
 * dark mode of the page. The cuts are part of the stone, so they turn and grow with it. The tip of the cap
 * is glass like the rest, and lights only while a tool is selected. The stone stands on y = 0 with
 * its front face towards +z.
 */
import { useThree } from '@react-three/fiber';
import { Eye, ListFilter, ListTree, Moon, Power, Search, Shapes, Sun } from 'lucide';
import type { IconNode } from 'lucide';
import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { Faces, GLASS, LOOK_HUES, stoneMaterial } from '../asset/glass';
import type { StudioPanel } from '../asset/glass';
import { roman, ROMAN_FACE } from '../roman';
import { STONE } from '../theme';
import type { Theme, Tone } from '../theme';

export type { Tone };

/** What the obelisk projects, from the top mark down. */
export const SLOTS = ['search', 'lens', 'filters', 'outline'] as const;
export type Slot = (typeof SLOTS)[number];
/** Every emitter: the four slots, and the cap for the selected tool. */
export type Emitter = Slot | 'tool';

export const EMITTER_NAMES: Record<Emitter, string> = { search: 'Search', lens: 'Lens', filters: 'Filters', outline: 'Outline', tool: 'Tool' };

/** The icons under the power mark, from the top down: the four slots, and the legend of the decision classes. */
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
  /** The power mark, at the head of the front face. */
  power: { y: 7.6, side: 0.72 },
  /** The side of the square a mark is cut in. */
  mark: 0.58,
  /** The height of each mark's middle. */
  marks: { search: 6.45, lens: 5.35, filters: 4.25, outline: 3.15, legend: 2.05 } satisfies Record<Mark, number>,
  /** The tiers' names on the left face: the heights of the first and the last, and the room of each. */
  tiers: { from: 7.5, to: 1.4, width: 0.9, height: 0.5 },
  /** The sun and the moon at the foot of the front face: their height, their side, and how far each lies from the middle. */
  modes: { y: 0.95, side: 0.5, apart: 0.36 },
  /** Where the tip of the cap begins. */
  capFrom: 9.25,
} as const;

/** The id of the power mark, and of a tier's name. */
export const POWER = 'power';
export const tierCut = (tier: string): string => `tier:${tier}`;
/** The id of a mode's cut: the sun for the light mode, the moon for the dark. */
export const modeCut = (theme: Theme): string => `mode:${theme}`;

/** A cut in the stone: an icon or a few letters, on one face, with its middle at a height. */
export interface Cut {
  id: string;
  face: 'front' | 'left';
  y: number;
  /** How far its middle lies from the middle of the face, to the right. */
  x?: number;
  width: number;
  height: number;
  icon?: IconNode;
  text?: string;
}

/** Every cut of a stone that names these tiers, the topmost first. */
export function cutsOf(tiers: readonly string[]): Cut[] {
  const { power, mark, marks, modes, tiers: band } = OBELISK;
  return [
    { id: POWER, face: 'front', y: power.y, width: power.side, height: power.side, icon: Power },
    ...MARKS.map((each): Cut => ({ id: each, face: 'front', y: marks[each], width: mark, height: mark, icon: MARK_ICONS[each] })),
    { id: modeCut('light'), face: 'front', y: modes.y, x: -modes.apart, width: modes.side, height: modes.side, icon: Sun },
    { id: modeCut('dark'), face: 'front', y: modes.y, x: modes.apart, width: modes.side, height: modes.side, icon: Moon },
    ...tiers.map(
      (tier, index): Cut => ({
        id: tierCut(tier),
        face: 'left',
        y: tiers.length > 1 ? THREE.MathUtils.mapLinear(index, 0, tiers.length - 1, band.from, band.to) : (band.from + band.to) / 2,
        width: band.width,
        height: band.height,
        text: roman(tier),
      }),
    ),
  ];
}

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

/** The four corners of a cut's room on its face, in the stone's own space: lower left, lower right, upper right, upper left. */
export function cutCorners(cut: Cut): THREE.Vector3[] {
  // The face leans back as the shaft tapers; the room lies in it.
  const lean = (OBELISK.shaft.base - OBELISK.shaft.top) / OBELISK.shaft.to;
  const up = new THREE.Vector3(0, 1, -lean).normalize().multiplyScalar(cut.height / 2);
  const middle = new THREE.Vector3(0, cut.y, halfAt(cut.y));
  return [
    [-cut.width / 2, -1],
    [cut.width / 2, -1],
    [cut.width / 2, 1],
    [-cut.width / 2, 1],
  ]
    .map(([x, rise]) => middle.clone().addScaledVector(up, rise!).setX(x! + (cut.x ?? 0)))
    .map((corner) => (cut.face === 'left' ? new THREE.Vector3(...turned(3, corner.toArray())) : corner));
}

/** A cut's room, as a face to draw it on. */
function cutGeometry(cut: Cut): THREE.BufferGeometry {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(cutCorners(cut).flatMap((corner) => corner.toArray()), 3));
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

/** The face the tiers' names are cut in. */
const LETTERS = `400 104px ${ROMAN_FACE}`;

/**
 * A cut in the glass: the line in white, for the material to tint, and beside it, up and to the
 * left, the wall of the cut that the light from the upper left leaves in shadow, where the mode draws one. `draw` draws it
 * again, for letters whose face has come since.
 */
function cutTexture(cut: Cut): { texture: THREE.CanvasTexture; draw: () => void } {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = Math.round((256 * cut.height) / cut.width);
  const context = canvas.getContext('2d')!;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  const draw = (): void => {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.lineCap = 'round';
    context.lineJoin = 'round';
    if (cut.icon) {
      context.scale(canvas.width / (GRID + 4), canvas.height / (GRID + 4));
      context.translate(2, 2);
      for (const [colour, width, shift] of [[STONE.wall, 1.9, -0.55], ['#FFFFFF', 1.5, 0]] as const) {
        if (!colour) continue;
        context.save();
        context.translate(shift, shift);
        context.strokeStyle = colour;
        context.lineWidth = width;
        for (const [tag, attrs] of cut.icon) context.stroke(outlineOf(tag, attrs));
        context.restore();
      }
    } else if (cut.text) {
      context.font = LETTERS;
      context.textAlign = 'center';
      context.textBaseline = 'middle';
      (context as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = '10px';
      // The left face is seen from the side, so its letters are cut a little wide.
      context.translate(canvas.width / 2 + 4, canvas.height / 2 + 6);
      context.scale(1.22, 1);
      for (const [colour, width, shift] of [[STONE.wall, 7, -4], ['#FFFFFF', 4, 0]] as const) {
        if (!colour) continue;
        context.fillStyle = colour;
        context.strokeStyle = colour;
        context.lineWidth = width;
        context.strokeText(cut.text, shift, shift);
        context.fillText(cut.text, shift, shift);
      }
    }
    texture.needsUpdate = true;
  };
  draw();
  return { texture, draw };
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

/**
 * The stone. `tool` lights the tip of its cap, the one colour it ever shows; `tiers` names the tiers
 * cut in its left face, the topmost first; `tones` says how each cut is drawn, by its id, where it
 * is not at rest.
 */
export function Obelisk({ tool = false, tiers = [], tones = {} }: { tool?: boolean; tiers?: readonly string[]; tones?: Readonly<Record<string, Tone>> }) {
  const stone = useMemo(obeliskGeometry, []);
  const tip = useMemo(tipGeometry, []);
  const glass = useMemo(stoneMaterial, []);
  const light = useMemo(() => new THREE.MeshBasicMaterial({ color: LOOK_HUES.accent, toneMapped: false }), []);
  const named = tiers.join();
  const cuts = useMemo(() => cutsOf(named ? named.split(',') : []).map((cut) => ({ cut, face: cutGeometry(cut), ...cutTexture(cut) })), [named]);
  useEffect(
    () => () => {
      stone.dispose();
      tip.dispose();
      glass.dispose();
      light.dispose();
    },
    [stone, tip, glass, light],
  );
  useEffect(() => () => cuts.forEach(({ face, texture }) => (face.dispose(), texture.dispose())), [cuts]);
  const invalidate = useThree((state) => state.invalidate);
  // The letters are drawn again once their face is there.
  useEffect(() => {
    let live = true;
    void document.fonts
      .load(LETTERS)
      .catch(() => undefined)
      .then(() => {
        if (!live) return;
        cuts.forEach(({ cut, draw }) => cut.text && draw());
        invalidate();
      });
    return () => {
      live = false;
    };
  }, [cuts, invalidate]);
  const drawn = JSON.stringify(tones);
  useEffect(() => invalidate(), [tool, drawn, cuts, invalidate]);
  return (
    <group>
      <mesh geometry={stone} material={glass} />
      <mesh geometry={tip} material={tool ? light : glass} />
      {cuts.map(({ cut, face, texture }) => (
        <mesh key={cut.id} geometry={face} renderOrder={1}>
          <meshBasicMaterial map={texture} color={STONE.cut[tones[cut.id] ?? 'rest']} transparent depthWrite={false} toneMapped={false} polygonOffset polygonOffsetFactor={-2} polygonOffsetUnits={-2} />
        </mesh>
      ))}
    </group>
  );
}
