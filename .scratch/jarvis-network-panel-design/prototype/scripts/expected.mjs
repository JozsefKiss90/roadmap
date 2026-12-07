/**
 * What the meta checks expect the page to draw, read from the registry (not hard-coded), so a check
 * stays true as the owner approves more assets (ticket 19).
 *
 * - `expectedMode(code, approve)`: 'real' when the asset, and every asset its composition line
 *   carries (the tool star carries L6.1, L6.3, L6.4 and L6.5), is approved at its version or named in
 *   the test build's override; otherwise 'stand-in'. DOM overlays and effects: 'dom' and 'effect'.
 * - `isApproved(code)`: the owner's approval at the built version, without any override.
 * - `record(code)`: the registry record, for its status and version.
 */
import { COMPOSITION, resolveMode } from '../src/meta/compose.ts';
import { REGISTRY, resolveAsset } from '../src/registry.ts';

export { REGISTRY };

/** @param {string} code */
export const record = (code) => resolveAsset(code);

/** @param {string} code */
export const isApproved = (code) => {
  const r = resolveAsset(code);
  return r.status === 'approved' && r.version !== null && r.approvedVersion === r.version;
};

/** @param {string} code @param {readonly string[]} [approve] */
export function expectedMode(code, approve = []) {
  const r = resolveAsset(code);
  if (r.drawnBy !== 'three') return r.drawnBy;
  const entry = COMPOSITION.find((e) => e.code === code);
  const codes = [code, ...(entry?.carries ?? [])];
  return codes.every((c) => resolveMode(resolveAsset(c), approve) === 'real') ? 'real' : 'stand-in';
}

/** Whether an effect is on in a build: approved at its version, or named by the override. @param {string} code @param {readonly string[]} [approve] */
export function effectExpected(code, approve = []) {
  const r = resolveAsset(code);
  return approve.includes(r.id) || approve.includes(r.code) || isApproved(code);
}

/** "L2.1 in review v2" for a verdict's message. @param {string} code */
export const describe = (code) => { const r = resolveAsset(code); return `${code} ${r.status} ${r.version}`; };

/** v3 → 3. @param {string | null | undefined} version */
const versionNumber = (version) => Number(/^v(\d+)$/.exec(version ?? '')?.[1] ?? Number.NaN);

/**
 * The rule src/registry.test.ts holds since the owner's approval of 2026-12-07: an entry is approved at
 * the version the owner approved, or in review one version later with that approval kept (a restyle the
 * owner has not yet reviewed), or approved at that later version (the recolours the owner approved
 * on 2026-12-07). Later owner approvals chain the same way (src/registry.test.ts pins each one): an
 * entry may stand approved at any version from `approvedAt` on, or be in review one version above
 * its latest approval, which is kept (L2.2: approved v4 after the recolour, v5 in review for the glass
 * of 2026-12-07). Nothing else: no agent approves.
 * @param {{ status: string, version: string | null, approvedVersion: string | null } | undefined} r
 * @param {string} approvedAt
 */
export function approvedOrRestyled(r, approvedAt) {
  if (!r) return false;
  const at = versionNumber(approvedAt), approved = versionNumber(r.approvedVersion);
  if (!(approved >= at)) return false;
  if (r.status === 'approved') return r.version === r.approvedVersion;
  return r.status === 'in review' && versionNumber(r.version) === approved + 1;
}
