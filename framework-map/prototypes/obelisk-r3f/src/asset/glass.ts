/**
 * glass: the black glass of the specimen (.scratch/framework-map/redesign/black-glass-specimen.md),
 * as values, a studio to reflect, and the materials the plate, the cells and the cubes are made of.
 * The colours are the tokens of DESIGN.md.
 */
import * as THREE from 'three';

/** A flat light of the studio: its colour and strength, where it hangs, and its size. It faces the middle of the room. */
export interface StudioPanel {
  colour: string;
  strength: number;
  position: readonly [number, number, number];
  size: readonly [number, number];
}

interface Surface {
  roughness: number;
  clearcoat: number;
  clearcoatRoughness: number;
  ior?: number;
  envMapIntensity: number;
}

/** The glass's values. The page with the obelisk sets them anew for its light mode (theme.ts). */
export const GLASS: {
  stage: string;
  topFace: string;
  sideFace: string;
  cellFloor: string;
  room: string;
  contact: number;
  surface: Surface;
  floor: Surface;
  softbox: StudioPanel;
  band: StudioPanel;
  fill: StudioPanel;
  ambient: { colour: string; strength: number };
  direct: { colour: string; strength: number; position: readonly [number, number, number] };
} = {
  stage: '#0D0D0E',
  topFace: '#1A1B20',
  sideFace: '#101116',
  cellFloor: '#16171B',
  /** The walls of the room the glass reflects. */
  room: '#030304',
  /** How dark the patch under a cube is. */
  contact: 0.55,
  /** The polished surface, as the specimen has it. */
  surface: { roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.05, ior: 1.5, envMapIntensity: 1 },
  /** A cell floor reflects less than the face it is cut into. */
  floor: { roughness: 0.34, clearcoat: 0.5, clearcoatRoughness: 0.2, envMapIntensity: 0.35 },
  /** The one light: a softbox to the upper left, cool-neutral, its dim far end, and a fill for the side face. */
  softbox: { colour: '#E6EBF2', strength: 6, position: [-9, 9, 4], size: [10, 8] },
  band: { colour: '#E6EBF2', strength: 0.5, position: [-12, 9, -17], size: [5, 14] },
  fill: { colour: '#C2C5CC', strength: 0.8, position: [-7, -5, 13], size: [18, 8] },
  ambient: { colour: '#FFFFFF', strength: 2.4 },
  direct: { colour: '#E6EBF2', strength: 1.2, position: [-9, 9, 4] },
};

/** Where the camera stands at rest, for a plate nine units wide: the specimen's own view. The studio is placed for it. */
export const REST_VIEW: { position: THREE.Vector3Tuple; target: THREE.Vector3Tuple } = { position: [6.4, 5.4, 9.6], target: [0, -0.35, 0] };

/** The plate, in layout units: one unit is the pitch of the mark grid. */
export const PLATE = {
  thickness: 1,
  /** One flat cut round the top and round the bottom. */
  chamfer: 0.07,
  /** How deep a cell floor lies under the top face, and how wide the cell's square inner bevel is. */
  recess: 0.16,
  bevel: 0.08,
} as const;

export const STEP_HUES = {
  committed: '#00EE1B',
  planned: '#33CAFF',
  optional: '#A49BC4',
  guarded: '#FF537C',
} as const;
export type Step = keyof typeof STEP_HUES;
export const STEPS = Object.keys(STEP_HUES) as Step[];

/**
 * What the glass reflects: a dark room with the softbox, its far end and the fill in it. The room has
 * no place in the picture; only its directions count.
 */
export function studio(renderer: THREE.WebGLRenderer, panels: readonly StudioPanel[] = [GLASS.softbox, GLASS.band, GLASS.fill]): THREE.Texture {
  const room = new THREE.Scene();
  room.add(new THREE.Mesh(new THREE.BoxGeometry(60, 60, 60), new THREE.MeshBasicMaterial({ color: GLASS.room, side: THREE.BackSide })));
  for (const panel of panels) {
    const light = new THREE.Mesh(
      new THREE.PlaneGeometry(panel.size[0], panel.size[1]),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(panel.colour).multiplyScalar(panel.strength), side: THREE.DoubleSide }),
    );
    light.position.set(panel.position[0], panel.position[1], panel.position[2]);
    light.lookAt(0, 0, 0);
    room.add(light);
  }
  const pmrem = new THREE.PMREMGenerator(renderer);
  const texture = pmrem.fromScene(room, 0.02).texture;
  pmrem.dispose();
  return texture;
}

/** The polished stone: its colour comes from the geometry, face by face. */
export function stoneMaterial(): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({ vertexColors: true, metalness: 0, ...GLASS.surface });
}

export function floorMaterial(): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({ color: GLASS.cellFloor, metalness: 0, ...GLASS.floor });
}

/** What a cube can look like: its tool's step, faded by a filter, or lit by hover and selection. */
export type Look = Step | 'faded' | 'accent';
export const LOOK_HUES: Record<Look, string> = { ...STEP_HUES, faded: '#34353A', accent: '#4DF0B4' };

/**
 * The body of a cube: the glass of an outlined cube and how much of its own hue is in it, how much
 * light a solid cube gives off and an outlined one, and how much darker an outline is on a side
 * face than on the top.
 */
export const CRYSTAL = { body: '#0B0B0C', tint: 0.05, glow: 0.45, veil: 0.03, side: 0.5 };

/** How much of a committed cube covers what lies behind it. */
export const COMMITTED_OPACITY = 0.82;

/**
 * The body of a cube. A committed cube is its colour all through, and so is a lit one; the outlined
 * looks are smoked glass with a little of their own hue, so the centre still reads as open.
 */
export function crystalMaterial(look: Look): THREE.MeshPhysicalMaterial {
  const hue = new THREE.Color(LOOK_HUES[look]);
  if (look === 'committed' || look === 'accent') {
    const solid = new THREE.MeshPhysicalMaterial({ color: hue, emissive: hue, emissiveIntensity: CRYSTAL.glow, roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.06, envMapIntensity: 0.9 });
    // A committed cube lets a little of the glass under it through; a lit cube stays whole.
    if (look === 'committed') {
      solid.transparent = true;
      solid.opacity = COMMITTED_OPACITY;
    }
    return solid;
  }
  const smoked = new THREE.Color(CRYSTAL.body).lerp(hue, CRYSTAL.tint);
  return new THREE.MeshPhysicalMaterial({ color: smoked, emissive: hue, emissiveIntensity: CRYSTAL.veil, roughness: 0.14, clearcoat: 1, clearcoatRoughness: 0.04, envMapIntensity: 1 });
}

/** Collects flat four-sided faces, each with its own colour, into one geometry. */
export class Faces {
  private readonly positions: number[] = [];
  private readonly normals: number[] = [];
  private readonly colours: number[] = [];

  /** A face through four corners in order round it. `out` is roughly where it faces. */
  quad(a: THREE.Vector3Tuple, b: THREE.Vector3Tuple, c: THREE.Vector3Tuple, d: THREE.Vector3Tuple, out: THREE.Vector3Tuple, colour: THREE.Color): void {
    const va = new THREE.Vector3(...a);
    const normal = new THREE.Vector3(...b).sub(va).cross(new THREE.Vector3(...d).sub(va)).normalize();
    const corners = normal.dot(new THREE.Vector3(...out)) < 0 ? [a, d, c, a, c, b] : [a, b, c, a, c, d];
    if (normal.dot(new THREE.Vector3(...out)) < 0) normal.negate();
    for (const corner of corners) {
      this.positions.push(...corner);
      this.normals.push(normal.x, normal.y, normal.z);
      this.colours.push(colour.r, colour.g, colour.b);
    }
  }

  geometry(): THREE.BufferGeometry {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(this.normals, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(this.colours, 3));
    return geometry;
  }
}
