/**
 * What an effect folder (L9: a pass or a motion of the whole scene, drawn by no factory) tells the
 * registry about itself: its id, version and approval. One file per effect, so an approval touches
 * only that effect's own folder. The meta prototype turns an effect on only once it is approved at
 * its version, or named by a test build's approval override, as it does for every asset.
 */
import type { ApprovalStatus } from '../asset-meta.ts';

export interface EffectMeta {
  /** The folder name: `l9-<spec name>`, e.g. l9-selective-bloom. */
  id: string;
  /** This effect's version, bumped on every reviewed change (v1, v2, ...). */
  version: string;
  /** Agents set at most "in review"; only the owner sets "approved". */
  status: ApprovalStatus;
  /** The version the owner approved, or null. */
  approvedVersion: string | null;
}

/** Types an effect's meta; returns it unchanged. */
export function defineEffect(meta: EffectMeta): EffectMeta {
  return meta;
}
