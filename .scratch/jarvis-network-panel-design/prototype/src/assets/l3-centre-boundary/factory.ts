/**
 * L3.3 centre-boundary: the edge of the reserved centre. One hairline ring at exactly the reserved
 * radius (CENTRE_RADIUS), on the plane, in faint ivory; nothing inside it. No motion, no states.
 * One draw call. Colours come only from the shared look.
 */
import * as THREE from 'three';
import type { AssetFactory, AssetProps, Theme } from '../../contract.ts';
import { CENTRE_RADIUS, polar } from '../../layout/index.ts';

/** How far above y = 0 the line is drawn, so it does not fight the plates' top face for depth. */
export const RING_LIFT = 0.002;
const SEGMENTS = 256;
const OPACITY: Record<Theme, number> = { dark: 0.42, light: 0.7 };

export const createCentreBoundary: AssetFactory<AssetProps> = (props, look) => {
  const points: THREE.Vector3[] = [];
  for (let i = 0; i < SEGMENTS; i++) points.push(new THREE.Vector3(...polar((i / SEGMENTS) * Math.PI * 2, CENTRE_RADIUS, RING_LIFT)));
  const geometry = new THREE.BufferGeometry().setFromPoints(points);
  const material = new THREE.LineBasicMaterial({ name: 'centre-boundary', transparent: true, depthWrite: false, toneMapped: false });
  const line = new THREE.LineLoop(geometry, material);
  line.name = 'centre-boundary:hairline';
  line.layers.set(look.layers.base);
  const group = new THREE.Group();
  group.name = 'l3-centre-boundary';
  group.add(line);

  const setTheme = (theme: Theme) => {
    material.color.copy(look.colour(theme, 'centreBoundary'));
    material.opacity = OPACITY[theme];
  };
  setTheme(props.theme);

  return {
    group,
    update() {},
    setTheme,
    dispose() {
      group.remove(line);
      geometry.dispose();
      material.dispose();
    },
  };
};
