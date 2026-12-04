/**
 * L3.4 galaxy-centre: the empty slot for the future centrepiece. No geometry at all: one named,
 * empty group at the origin, the mount point, with the reserved radius (world units) exposed in
 * `userData.reservedRadius`. No pick target, no motion, nothing to free. Budget: 0 draw calls.
 *
 * The meta prototype's stand-in for L3.4 mounts the same group (`createMountPoint`), so the mount
 * point is one thing whether the asset is approved or not.
 */
import * as THREE from 'three';
import type { AssetFactory, AssetProps } from '../../contract.ts';
import { CENTRE_RADIUS_WORLD } from '../../layout/index.ts';

/** The name of the empty group at the Galaxy Centre: the mount point for the future centrepiece. */
export const MOUNT_NAME = 'galaxy-centre-mount';

/** The empty, named mount point at the origin, with the reserved radius. */
export function createMountPoint(): THREE.Group {
  const mount = new THREE.Group();
  mount.name = MOUNT_NAME;
  mount.userData = { reservedRadius: CENTRE_RADIUS_WORLD };
  return mount;
}

export const createGalaxyCentre: AssetFactory<AssetProps> = () => {
  const group = createMountPoint();
  return {
    group,
    update() {},
    dispose() {
      // Nothing was made but the group; whatever is mounted later belongs to its own asset.
    },
  };
};
