/**
 * What a DOM overlay (L2.4, L2.5, L8.3 to L8.8: HTML drawn over the scene, by no factory) tells the
 * registry about itself: its id, version and approval. One file per overlay, as for effects, so an
 * approval touches only that overlay's own folder. The overlays themselves are built by
 * src/meta/overlays.ts, legend.ts and meta.css.
 */
import type { ApprovalStatus } from '../asset-meta.ts';

export interface OverlayMeta {
  /** The folder name: `l<layer>-<spec name>`, e.g. l8-hover-card. */
  id: string;
  /** This overlay's version, bumped on every reviewed change (v1, v2, ...). */
  version: string;
  /** Agents set at most "in review"; only the owner sets "approved". */
  status: ApprovalStatus;
  /** The version the owner approved, or null. */
  approvedVersion: string | null;
}

/** Types an overlay's meta; returns it unchanged. */
export function defineOverlay(meta: OverlayMeta): OverlayMeta {
  return meta;
}
