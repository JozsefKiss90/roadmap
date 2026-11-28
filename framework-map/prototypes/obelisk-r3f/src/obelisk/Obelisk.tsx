/**
 * Obelisk: the standing stone that takes the rail's place. It is the black glass of the plates: a
 * plinth, a tapered shaft with its edges cut flat, and a pointed cap. Four slots are cut into its
 * front face, one for each thing the rail held (search, lens, filters, outline); the floor of a slot
 * is an emitter, and the one that is on throws its hologram. The cap is a fifth emitter, for the
 * selected tool. The stone stands on y = 0 with its front face towards +z.
 */
import { useThree } from '@react-three/fiber';
import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { Faces, GLASS, LOOK_HUES, stoneMaterial } from '../asset/glass';
import type { StudioPanel } from '../asset/glass';

/** What the obelisk projects from its slots, from the top one down. */
export const SLOTS = ['search', 'lens', 'filters', 'outline'] as const;
export type Slot = (typeof SLOTS)[number];
/** Every emitter: the four slots, and the cap for the selected tool. */
export type Emitter = Slot | 'tool';

export const EMITTER_NAMES: Record<Emitter, string> = { search: 'Search', lens: 'Lens', filters: 'Filters', outline: 'Outline', tool: 'Tool' };

/** The stone, in its own units. */
export const OBELISK = {
  plinth: { half: 1.25, height: 0.42 },
  /** The shaft's half width where it leaves the plinth and where the cap begins. */
  shaft: { base: 0.86, top: 0.6, to: 8.5 },
  apex: 9.7,
  chamfer: 0.06,
  /** A slot: its share of the face's width, its height, how deep its floor lies and how wide its bevel is. */
  slot: { share: 0.62, height: 0.46, recess: 0.07, bevel: 0.05 },
  /** The height of each slot's middle. */
  slots: { search: 6.75, lens: 5.4, filters: 4.05, outline: 2.7 } satisfies Record<Slot, number>,
  /** Where the cap's light begins. */
  capFrom: 9.25,
} as const;

/** The shaft's half width at a height. */
const halfAt = (y: number): number => {
  const { plinth, shaft } = OBELISK;
  return THREE.MathUtils.mapLinear(y, plinth.height, shaft.to, shaft.base, shaft.top);
};
/** The cap's half width at a height: it closes at the apex. */
const capHalfAt = (y: number): number => THREE.MathUtils.mapLinear(y, OBELISK.shaft.to, OBELISK.apex, OBELISK.shaft.top, 0);

/** A point of the front face turned to the face `turns` quarter turns round. */
const turned = (turns: number, [x, y, z]: THREE.Vector3Tuple): THREE.Vector3Tuple => {
  let [a, b] = [x, z];
  for (let i = 0; i < turns; i += 1) [a, b] = [b, -a];
  return [a, y, b];
};

/** A slot's four corners on the front face, and the corners of its floor. */
function slotCorners(slot: Slot) {
  const { chamfer } = OBELISK;
  const { share, height, recess, bevel } = OBELISK.slot;
  const [low, high] = [OBELISK.slots[slot] - height / 2, OBELISK.slots[slot] + height / 2];
  const edge = (y: number, inset: number, sunk: number): [THREE.Vector3Tuple, THREE.Vector3Tuple] => {
    const reach = (halfAt(y) - chamfer) * share - inset;
    return [
      [-reach, y, halfAt(y) - sunk],
      [reach, y, halfAt(y) - sunk],
    ];
  };
  const [a, b] = edge(low, 0, 0);
  const [d, c] = edge(high, 0, 0);
  const [fa, fb] = edge(low + bevel, bevel, recess);
  const [fd, fc] = edge(high - bevel, bevel, recess);
  return { low, high, face: [a, b, c, d] as const, floor: [fa, fb, fc, fd] as const };
}

/** The stone: plinth, shaft and cap, with the slots left open and bevelled. */
export function obeliskGeometry(): THREE.BufferGeometry {
  const { plinth, shaft, chamfer } = OBELISK;
  const front = new THREE.Color(GLASS.topFace);
  const side = new THREE.Color(GLASS.sideFace);
  const faces = new Faces();

  // The plinth: its top, the cut round it, and its four sides.
  const P = plinth.half;
  const p = P - chamfer;
  const top = plinth.height;
  faces.quad([-p, top, -p], [-p, top, p], [p, top, p], [p, top, -p], [0, 1, 0], front);
  for (let turns = 0; turns < 4; turns += 1) {
    const at = (point: THREE.Vector3Tuple) => turned(turns, point);
    const out = turned(turns, [0, 0, 1]);
    faces.quad(at([-p, top, p]), at([p, top, p]), at([P, top - chamfer, P]), at([-P, top - chamfer, P]), [out[0], 1, out[2]], side);
    faces.quad(at([-P, top - chamfer, P]), at([P, top - chamfer, P]), at([P, 0, P]), at([-P, 0, P]), out, turns === 0 ? front : side);
  }

  const slots = SLOTS.map(slotCorners);
  for (let turns = 0; turns < 4; turns += 1) {
    const at = (point: THREE.Vector3Tuple) => turned(turns, point);
    const out = turned(turns, [0, 0, 1]);
    const corner = turned(turns, [1, 0, 1]);
    const colour = turns === 0 ? front : side;
    const reachAt = (y: number): number => halfAt(y) - chamfer;
    /** A strip of the face between two heights and two shares of its width. */
    const strip = (y0: number, y1: number, u0: number, u1: number) =>
      faces.quad(at([u0 * reachAt(y0), y0, halfAt(y0)]), at([u1 * reachAt(y0), y0, halfAt(y0)]), at([u1 * reachAt(y1), y1, halfAt(y1)]), at([u0 * reachAt(y1), y1, halfAt(y1)]), out, colour);

    if (turns === 0) {
      // The front face, in the pieces the slots cut it into.
      const heights = [top, ...slots.flatMap((slot) => [slot.low, slot.high]), shaft.to].sort((a, b) => a - b);
      const s = OBELISK.slot.share;
      for (let i = 0; i + 1 < heights.length; i += 1) {
        const [y0, y1] = [heights[i]!, heights[i + 1]!];
        if (slots.some((slot) => slot.low === y0 && slot.high === y1)) {
          strip(y0, y1, -1, -s);
          strip(y0, y1, s, 1);
        } else {
          strip(y0, y1, -1, 1);
        }
      }
      // Each slot's bevel, from the face down to its floor.
      for (const { face, floor } of slots) {
        faces.quad(face[0], face[1], floor[1], floor[0], [0, 1, 1], side);
        faces.quad(face[3], face[2], floor[2], floor[3], [0, -1, 1], side);
        faces.quad(face[0], face[3], floor[3], floor[0], [1, 0, 1], side);
        faces.quad(face[1], face[2], floor[2], floor[1], [-1, 0, 1], side);
      }
    } else {
      strip(top, shaft.to, -1, 1);
    }
    // The cut edge between this face and the next.
    faces.quad(
      at([reachAt(top), top, halfAt(top)]),
      at([halfAt(top), top, reachAt(top)]),
      at([halfAt(shaft.to), shaft.to, reachAt(shaft.to)]),
      at([reachAt(shaft.to), shaft.to, halfAt(shaft.to)]),
      [corner[0], 0, corner[2]],
      front,
    );

    // The cap, up to where its light begins: this face and its cut edge.
    const capTo = OBELISK.capFrom;
    const capReach = (y: number): number => Math.max(capHalfAt(y) - chamfer * (capHalfAt(y) / shaft.top), 0);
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

/** The floor of one slot: what lights. */
function slotFloorGeometry(slot: Slot): THREE.BufferGeometry {
  const faces = new Faces();
  const { floor } = slotCorners(slot);
  faces.quad(floor[0], floor[1], floor[2], floor[3], [0, 0, 1], new THREE.Color('#FFFFFF'));
  return faces.geometry();
}

/** The tip of the cap: what lights for the selected tool. */
function capGeometry(): THREE.BufferGeometry {
  const { apex, capFrom } = OBELISK;
  const faces = new Faces();
  const white = new THREE.Color('#FFFFFF');
  const half = capHalfAt(capFrom);
  for (let turns = 0; turns < 4; turns += 1) {
    const at = (point: THREE.Vector3Tuple) => turned(turns, point);
    const out = turned(turns, [0, 0, 1]);
    faces.quad(at([-half, capFrom, half]), at([half, capFrom, half]), at([0, apex, 0]), at([0, apex, 0]), [out[0], 0.5, out[2]], white);
  }
  return faces.geometry();
}

/** Where an emitter's light leaves the stone, in the stone's own space: the middle of it, and its upper and lower end. */
export function emitterPlace(emitter: Emitter): { middle: THREE.Vector3; top: THREE.Vector3; bottom: THREE.Vector3; halfWidth: number } {
  if (emitter === 'tool') {
    const { apex, capFrom } = OBELISK;
    return { middle: new THREE.Vector3(0, (apex + capFrom) / 2, 0), top: new THREE.Vector3(0, apex, 0), bottom: new THREE.Vector3(0, capFrom, 0), halfWidth: capHalfAt(capFrom) / 2 };
  }
  const { floor } = slotCorners(emitter);
  const [a, b, c, d] = floor.map((corner) => new THREE.Vector3(...corner));
  return {
    middle: a!.clone().add(b!).add(c!).add(d!).multiplyScalar(0.25),
    top: c!.clone().add(d!).multiplyScalar(0.5),
    bottom: a!.clone().add(b!).multiplyScalar(0.5),
    halfWidth: b!.x,
  };
}

const BEAM_THROW: THREE.Vector3Tuple = [-5.4, 5.1, 2.6];
const BEAM_SIZE: [number, number] = [3.6, 4.6];

/**
 * The studio the standing stone reflects, for a camera that looks at its front face from the left:
 * a tall softbox the front face shows, a dim one for the left face, and the plates' own softbox
 * overhead for the plinth and the cap.
 */
export const OBELISK_STUDIO: readonly StudioPanel[] = [
  { colour: '#E6EBF2', strength: 0.9, position: [9, 9, 16], size: [9, 22] },
  { colour: '#C2C5CC', strength: 0.5, position: [-8, 4, -17], size: [10, 20] },
  { colour: '#E6EBF2', strength: 5, position: [-9, 12, 4], size: [10, 8] },
];

/** How strongly an emitter lights: at rest, under the pointer, and while it projects. */
const LEVELS = { rest: 0.2, hover: 0.55, on: 1 } as const;

export function Obelisk({ active, hovered = null }: { active: Emitter | null; hovered?: Emitter | null }) {
  const stone = useMemo(obeliskGeometry, []);
  const glass = useMemo(stoneMaterial, []);
  const floors = useMemo(() => SLOTS.map((slot) => ({ slot, geometry: slotFloorGeometry(slot), material: new THREE.MeshBasicMaterial({ toneMapped: false }) })), []);
  const cap = useMemo(() => ({ geometry: capGeometry(), material: new THREE.MeshBasicMaterial({ toneMapped: false }) }), []);
  useEffect(
    () => () => {
      stone.dispose();
      glass.dispose();
      for (const part of [...floors, cap]) (part.geometry.dispose(), part.material.dispose());
    },
    [stone, glass, floors, cap],
  );
  const mint = new THREE.Color(LOOK_HUES.accent);
  const dark = new THREE.Color(GLASS.cellFloor);
  const lit = (emitter: Emitter): THREE.Color => dark.clone().lerp(mint, emitter === active ? LEVELS.on : emitter === hovered ? LEVELS.hover : LEVELS.rest);
  for (const { slot, material } of floors) material.color.copy(lit(slot));
  // The cap is glass until a tool is selected.
  cap.material.color.copy(active === 'tool' ? mint : dark.clone().lerp(mint, 0.04));
  const invalidate = useThree((state) => state.invalidate);
  useEffect(() => invalidate(), [active, hovered, invalidate]);
  return (
    <group>
      <mesh geometry={stone} material={glass} />
      {floors.map(({ slot, geometry, material }) => (
        <mesh key={slot} geometry={geometry} material={material} />
      ))}
      <mesh geometry={cap.geometry} material={cap.material} />
    </group>
  );
}

/**
 * The light an emitter throws, in three dimensions, for the asset page: a fan from the emitter to a
 * flat frame that stands off the stone, and the frame's own lines. On the map page the hologram is a
 * panel of the page, and the fan is drawn on the page to reach it.
 */
export function Beam({ emitter, throwTo = BEAM_THROW, size = BEAM_SIZE }: { emitter: Emitter; throwTo?: THREE.Vector3Tuple; size?: [number, number] }) {
  const { fan, frame } = useMemo(() => {
    const place = emitterPlace(emitter);
    const centre = new THREE.Vector3(...throwTo);
    // The frame faces the way the stone's front does, turned a little to the stone.
    const across = new THREE.Vector3(1, 0, 0.35).normalize();
    const up = new THREE.Vector3(0, 1, 0);
    const corner = (sx: number, sy: number): THREE.Vector3 => centre.clone().addScaledVector(across, (sx * size[0]) / 2).addScaledVector(up, (sy * size[1]) / 2);
    const mint = new THREE.Color(LOOK_HUES.accent);

    const positions: number[] = [];
    const colours: number[] = [];
    const push = (point: THREE.Vector3, alpha: number): void => {
      positions.push(point.x, point.y, point.z);
      colours.push(mint.r, mint.g, mint.b, alpha);
    };
    // Two sheets of light, from the emitter's upper end to the frame's top edge and from its lower end to the bottom edge, and the frame's own faint face.
    const sheets: [THREE.Vector3, number, THREE.Vector3, THREE.Vector3][] = [
      [place.top, 0.18, corner(-1, 1), corner(1, 1)],
      [place.bottom, 0.18, corner(-1, -1), corner(1, -1)],
      [corner(-1, 1), 0.05, corner(1, 1), corner(1, -1)],
      [corner(-1, 1), 0.05, corner(1, -1), corner(-1, -1)],
    ];
    for (const [from, alpha, a, b] of sheets) {
      push(from, alpha);
      push(a, 0.05);
      push(b, 0.05);
    }
    const fanGeometry = new THREE.BufferGeometry();
    fanGeometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    fanGeometry.setAttribute('color', new THREE.Float32BufferAttribute(colours, 4));

    // The frame: its border, and a few rows that stand for what it shows.
    const lines: number[] = [];
    const line = (a: THREE.Vector3, b: THREE.Vector3): void => void lines.push(a.x, a.y, a.z, b.x, b.y, b.z);
    const ring = [corner(-1, 1), corner(1, 1), corner(1, -1), corner(-1, -1)];
    ring.forEach((each, i) => line(each, ring[(i + 1) % 4]!));
    for (let row = 0; row < 7; row += 1) {
      const sy = 0.72 - row * 0.22;
      line(corner(-0.82, sy), corner(row === 0 ? 0.82 : 0.1 + ((row * 37) % 60) / 100, sy));
    }
    const frameGeometry = new THREE.BufferGeometry();
    frameGeometry.setAttribute('position', new THREE.Float32BufferAttribute(lines, 3));
    return { fan: fanGeometry, frame: frameGeometry };
  }, [emitter, throwTo, size]);
  const light = useMemo(
    () => new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, toneMapped: false }),
    [],
  );
  const ink = useMemo(() => new THREE.LineBasicMaterial({ color: LOOK_HUES.accent, transparent: true, opacity: 0.85, toneMapped: false }), []);
  useEffect(() => () => (fan.dispose(), frame.dispose()), [fan, frame]);
  useEffect(() => () => (light.dispose(), ink.dispose()), [light, ink]);
  return (
    <group>
      <mesh geometry={fan} material={light} renderOrder={3} />
      <lineSegments geometry={frame} material={ink} renderOrder={4} />
    </group>
  );
}
