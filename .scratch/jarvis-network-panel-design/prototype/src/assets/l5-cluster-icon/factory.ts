/**
 * L5.3 cluster-icon v3: a cluster's cut gem (L4.1 v3, the holographic obsidian of the cyberspace
 * redesign, spec D7) as a standalone icon, for the live legend's Cluster entry (and, later, a hover
 * thumbnail). Pure three.js, no React, no DOM.
 *
 * It is the L4.1 factory itself, given one tile, so the look (both passes: the far facets seen
 * through the stone, then the near ones), the states (unlit, lit, hover, focused, dimmed) and the
 * motion (the focus sweep, the sparkle over a lit gem) are L4.1's. The slot is turned to face +z,
 * centred on the origin and scaled so its long side is `size` world units, the gem's culet on y = 0
 * and the gem rising above it. Two draw calls: the gem's back pass and its front pass.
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
  /** Draws the outline lit (the cluster holds an implemented tool) when the frame carries no scene nodes. */
  lit?: boolean;
  /** The tile's long side, in world units (1 if not given). */
  size?: number;
  /**
   * Framebuffer pixels per CSS pixel where the renderer's own pixel ratio does not say it: the
   * legend draws the icon into a cell larger than it shows it. The gem's edge lines keep their
   * width in CSS pixels by it. Not given: the renderer's pixel ratio.
   */
  pixelScale?: number;
  /** The light a lit face gives off (an intensity), for the legend's small offscreen cell; not given, L4.1's. */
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
