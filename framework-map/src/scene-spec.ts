/**
 * scene-spec: the camera presets and the lights of the scene, read from src/scene-spec.json.
 * The JSON is the one place those values are written (docs/agents/figma-blueprint.md, "Scene
 * spec"). A `3D_STAGE` frame in Figma names one of its presets, and the build inlines it with
 * the rest of the code. No three.js here: src/scene.ts makes the lights the spec lists.
 *
 * Angles are as in src/camera.ts: tilt from straight down on the stack (0) toward level (90),
 * and turn around the vertical axis. A zoom limit is a multiple of the camera's range at rest.
 */
import shipped from './scene-spec.json';

/** The distances of the map. Each has one camera preset, under its own name. */
export const PRESET_NAMES = ['stack', 'tier', 'cluster'] as const;
export type PresetName = (typeof PRESET_NAMES)[number];

/** Where the camera stands at rest at the stack distance, and how far the partner may move it. */
export interface StackPreset {
  tiltDegrees: number;
  turnDegrees: number;
  limits: { minTiltDegrees: number; maxTiltDegrees: number; nearestZoom: number; farthestZoom: number };
  /** In the two page layouts with the bar: the tilt at rest, and the most the angle is fitted to the window. */
  underBar: { tiltDegrees: number; mostTiltDegrees: number; mostTurnDegrees: number };
}

/** The camera at the tier or the cluster distance. It comes no closer than `mostPixelsPerUnit` for a layout unit. */
export interface FocusPreset {
  tiltDegrees: number;
  turnDegrees: number;
  mostPixelsPerUnit: number;
}

export interface CameraPresets {
  stack: StackPreset;
  tier: FocusPreset;
  cluster: FocusPreset;
}

/** A light of the scene. `position` is where a directional light shines from, toward the origin. */
export interface LightSpec {
  name: string;
  type: 'ambient' | 'directional';
  colour: string;
  intensity: number;
  position?: readonly [number, number, number];
}

export interface SceneSpec {
  version: number;
  camera: {
    /** The camera's vertical field of view, at every distance. */
    fieldOfViewDegrees: number;
    presets: Partial<CameraPresets>;
    /** The limits at the tier and cluster distances: tilt, turn to either side, and zoom. */
    focusLimits: { tiltSlackDegrees: number; maxTiltDegrees: number; turnDegrees: number; nearestZoom: number; farthestZoom: number };
  };
  lights: readonly LightSpec[];
}

/** The spec the map is built with. */
export const sceneSpec = shipped as SceneSpec;

/** The preset of a distance. It throws where the spec has none under that name: the map cannot place its camera without it. */
export function cameraPreset<Name extends PresetName>(name: Name, spec: SceneSpec = sceneSpec): CameraPresets[Name] {
  const preset = spec.camera.presets[name];
  if (!preset) {
    const held = Object.keys(spec.camera.presets).join(', ') || 'none';
    throw new Error(`The scene spec has no camera preset "${name}". It holds: ${held}.`);
  }
  return preset as CameraPresets[Name];
}
