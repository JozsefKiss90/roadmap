/**
 * L5.3 cluster-icon v4 (ticket 35, spec revision 3 D7): a cluster's crystal (L4.1 v4, the vertical
 * holographic obsidian crystal) as a standalone icon, for the live legend's Cluster entry. Pure
 * three.js, no React, no DOM.
 *
 * It is the L4.1 factory itself, given one tile, so the look (the glass in two passes, the hull
 * edges, a lit crystal's projector pad; since recolour 3 no nodes or specks), the states (unlit, lit, hover, focused,
 * dimmed) and the motion (the glint, the focus pulse) are L4.1's. The slot is turned to face +z,
 * centred on the origin and scaled so its long side is `size` world units, the crystal rising above it.
 *
 * In the meta prototype the scene's clusters are L4.1's: this asset's composition line builds with
 * `sharedWith: 'L4.1'` and draws nothing there.
 */
import * as THREE from 'three';
import type { AssetFactory, AssetProps } from '../../contract.ts';
import { S, type Cartouche } from '../../layout/index.ts';
import { createClusterCartouche } from '../l4-cluster-cartouche/factory.ts';

export interface ClusterIconProps extends AssetProps {
  /** The tile to draw, as clusterCartouches() gives it. */
  cluster: Cartouche;
  /** Draws the crystal lit (the cluster holds an implemented tool) when the frame carries no scene nodes. */
  lit?: boolean;
  /** The tile's long side, in world units (1 if not given). */
  size?: number;
  /**
   * The crystal's line and point widths times this, where the renderer's own pixel ratio does not
   * say how large they are shown (the legend's icon cell). Not given: 1.
   */
  pixelScale?: number;
  /** The glass's colour times this, for the legend's small offscreen cell; not given, 1. */
  faceEmission?: number;
  /** Draws nothing: the clusters are drawn by the named asset (the meta prototype's L4.1). */
  sharedWith?: string;
}

export const createClusterIcon: AssetFactory<ClusterIconProps> = (props, look) => {
  const group = new THREE.Group();
  group.name = 'l5-cluster-icon';
  if (props.sharedWith) {
    group.userData.sharedWith = props.sharedWith;
    return { group, update() {}, dispose() {} };
  }
  const c = props.cluster;
  const tile = createClusterCartouche({ theme: props.theme, cartouches: [c], lit: props.lit === false ? [] : [c.id], pixelScale: props.pixelScale, faceEmission: props.faceEmission }, look);
  // turn the tile's centre direction onto +z, then bring its centre to the origin and scale it
  const turn = new THREE.Group();
  turn.name = 'cluster-icon:turn';
  turn.rotation.y = Math.PI + c.a;
  turn.add(tile.group);
  const fit = new THREE.Group();
  fit.name = 'cluster-icon:fit';
  const long = Math.max((c.a1 - c.a0) * c.r * S, (c.r1 - c.r0) * S);
  fit.scale.setScalar((props.size ?? 1) / long);
  fit.position.set(0, 0, 0);
  turn.position.set(0, 0, -c.r * S);
  fit.add(turn);
  group.add(fit);
  group.userData.probe = () => ({ kind: 'cluster-icon', id: c.id, sharedWith: 'L4.1', ...(tile.group.userData.probe?.() ?? {}) });

  return {
    group,
    update: (dt, state) => tile.update(dt, state),
    setTheme: (theme) => tile.setTheme?.(theme),
    dispose() {
      tile.dispose();
      group.clear();
    },
  };
};
