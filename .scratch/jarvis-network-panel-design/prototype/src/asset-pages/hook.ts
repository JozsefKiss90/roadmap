/**
 * The asset prototype's test hook, `window.assetPage`: what the contract checks read from outside.
 * Read-only, but for `teardown`, which removes and disposes the asset once, for the dispose check.
 */
import type { ApprovalStatus } from '../asset-meta.ts';
import type { GeometryFingerprint, MaterialFacts } from '../fingerprint.ts';
import type { PageSettings } from './fragment.ts';

export interface MemoryCounts {
  geometries: number;
  textures: number;
}

export interface SceneEntry {
  name: string;
  type: string;
  visible: boolean;
  /** Depth under the asset's group (the group itself is 0). */
  depth: number;
}

export interface AssetPageHook {
  readonly id: string;
  readonly code: string;
  readonly version: string | null;
  readonly status: ApprovalStatus;
  readonly approvedVersion: string | null;
  /** True once the asset is mounted and two frames are drawn. */
  ready(): boolean;
  /** What the fragment and the switches have selected. */
  current(): PageSettings;
  states(): string[];
  views(): string[];
  /** Every object under the asset's group, in traversal order. */
  scene(): SceneEntry[];
  /** contract.ts motionSignature of the asset's group: equal twice means nothing moved. */
  signature(): string;
  /** renderer.info.memory now. */
  memory(): MemoryCounts;
  /** renderer.info.memory before the asset was mounted (composer and look already set up). */
  baseline(): MemoryCounts;
  /** Draw calls of one plain render of the scene, which holds the asset alone. */
  drawCalls(): number;
  /** Whether the post-processing composer runs, and its effects (none on the low tier). */
  composer(): {
    enabled: boolean;
    effects: string[];
    /** L9.1 (ticket 17): the bloom layer, what the last bloom source pass drew (its camera layer mask, draw calls), and the names of the objects on the bloom layer. */
    bloom?: { layer: number; mask: number; calls: number; passes: number; members: string[] };
  };
  /** Each named object under the asset's group and its world rotation as drawn last ([x, y, z, w]). */
  worldRotations(): { name: string; quaternion: [number, number, number, number] }[];
  /** Removes the asset, calls its dispose(), draws two frames, and gives renderer.info.memory. */
  teardown(): Promise<MemoryCounts>;

  // ticket 21: the measurement seam of the redesign, the same four as window.metaPanel gives per code
  /** What the asset reports about itself (its group's userData.probe()), or null if it reports nothing. */
  probe(): unknown;
  /** The look report the asset gives of itself (the `look` field of its probe()), or null if it gives none. */
  look(): unknown;
  /** The geometry fingerprint of the asset's group (src/fingerprint.ts), or null while no asset is mounted. */
  fingerprint(): GeometryFingerprint | null;
  /** Every drawable's material and layer settings, read from the three.js objects (src/fingerprint.ts), or null while no asset is mounted. */
  materials(): MaterialFacts[] | null;
}

declare global {
  interface Window {
    assetPage?: AssetPageHook;
  }
}
