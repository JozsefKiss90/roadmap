import { describe, expect, it } from 'vitest';
import { constants } from './constants';
import { PRESET_NAMES, cameraPreset, sceneSpec } from './scene-spec';
import type { SceneSpec } from './scene-spec';

describe('cameraPreset', () => {
  it('gives the preset of each distance from the spec the map is built with', () => {
    for (const name of PRESET_NAMES) expect(cameraPreset(name)).toBe(sceneSpec.camera.presets[name]);
  });

  it('throws when the spec lacks a preset the map asks for, and names it', () => {
    const { cluster: _left_out, ...presets } = sceneSpec.camera.presets;
    const lacking: SceneSpec = { ...sceneSpec, camera: { ...sceneSpec.camera, presets } };
    expect(() => cameraPreset('cluster', lacking)).toThrow('no camera preset "cluster"');
    expect(() => cameraPreset('cluster', lacking)).toThrow('stack, tier');
    expect(cameraPreset('tier', lacking)).toBe(sceneSpec.camera.presets.tier);
  });
});

describe('the scene spec the map is built with', () => {
  it('holds the camera values the map starts from', () => {
    const { camera } = sceneSpec;
    const stack = cameraPreset('stack');
    const tier = cameraPreset('tier');
    const cluster = cameraPreset('cluster');
    expect(constants).toMatchObject({
      fieldOfViewDegrees: camera.fieldOfViewDegrees,
      restTiltDegrees: stack.tiltDegrees,
      restTurnDegrees: stack.turnDegrees,
      minTiltDegrees: stack.limits.minTiltDegrees,
      maxTiltDegrees: stack.limits.maxTiltDegrees,
      nearestZoom: stack.limits.nearestZoom,
      farthestZoom: stack.limits.farthestZoom,
      underBarRestTiltDegrees: stack.underBar.tiltDegrees,
      underBarMostTiltDegrees: stack.underBar.mostTiltDegrees,
      underBarMostTurnDegrees: stack.underBar.mostTurnDegrees,
      tierTiltDegrees: tier.tiltDegrees,
      tierTurnDegrees: tier.turnDegrees,
      tierMostPixelsPerUnit: tier.mostPixelsPerUnit,
      clusterTiltDegrees: cluster.tiltDegrees,
      clusterTurnDegrees: cluster.turnDegrees,
      clusterMostPixelsPerUnit: cluster.mostPixelsPerUnit,
      focusTiltSlackDegrees: camera.focusLimits.tiltSlackDegrees,
      focusMaxTiltDegrees: camera.focusLimits.maxTiltDegrees,
      focusTurnDegrees: camera.focusLimits.turnDegrees,
      focusNearestZoom: camera.focusLimits.nearestZoom,
      focusFarthestZoom: camera.focusLimits.farthestZoom,
    });
  });

  it('keeps each tilt inside its limits', () => {
    const stack = cameraPreset('stack');
    expect(stack.tiltDegrees).toBeGreaterThanOrEqual(stack.limits.minTiltDegrees);
    expect(stack.tiltDegrees).toBeLessThanOrEqual(stack.limits.maxTiltDegrees);
    expect(stack.underBar.tiltDegrees).toBeLessThanOrEqual(stack.underBar.mostTiltDegrees);
    for (const name of ['tier', 'cluster'] as const) {
      expect(cameraPreset(name).tiltDegrees).toBeLessThanOrEqual(sceneSpec.camera.focusLimits.maxTiltDegrees);
    }
  });

  it('gives every light a name of its own, and a directional light a position', () => {
    const names = sceneSpec.lights.map((light) => light.name);
    expect(new Set(names).size).toBe(names.length);
    for (const light of sceneSpec.lights) {
      expect(['ambient', 'directional']).toContain(light.type);
      expect(light.colour).toMatch(/^#[0-9a-f]{6}$/i);
      if (light.type === 'directional') expect(light.position).toHaveLength(3);
    }
  });
});
