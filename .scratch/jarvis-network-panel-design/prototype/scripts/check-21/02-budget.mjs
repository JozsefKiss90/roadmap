/**
 * D18, the render budget of the composed panel at rest, on the high tier of the test build, against
 * the baseline's totals (metaPanel.totals(): one plain render of the scene, offscreen):
 *
 *   draw calls   at most the baseline plus 4 (the gem back pass, the ring halo, the centre-boundary
 *                halo, and one to spare)
 *   textures     at most the baseline: the redesign adds no texture (the four removals of spec
 *                revision 3, D2, may free some)
 *   geometries   at most the baseline plus 3
 *
 * Frame time is not measured here: it needs the owner's GPU (check-meta-17 section 6).
 */
export const title = 'D18 budget: draw calls, textures and geometries at rest (high tier)';

const MORE_CALLS = 4, MORE_GEOMETRIES = 3;

/** @param {{ visit: Function, verdict: (ok: boolean, what: string) => void, baseline: any }} context */
export default async function budget({ visit, verdict, baseline }) {
  const then = baseline.metaPage.totals.high;
  /** @type {{ tier: string, totals: any, again: any } | null} */
  let seen = null;
  const opened = await visit('meta.approve-test', baseline.metaPage.fragment, async (/** @type {import('playwright').Page} */ page) => {
    seen = await page.evaluate(() => ({ tier: window.metaPanel.effects().tier, totals: window.metaPanel.totals(), again: window.metaPanel.totals() }));
  });
  if (!seen || !seen.totals) throw new Error('totals() gave nothing: the page has no WebGL');
  const now = seen.totals;
  verdict(opened.clean && seen.tier === 'high' && JSON.stringify(now) === JSON.stringify(seen.again),
    `read on the ${seen.tier} tier at rest, and totals() gives the same twice (${now.triangles} triangles, ${now.lines} lines, ${now.points} points, ${now.programs} programs)${opened.clean ? '' : `: ${opened.dirt}`}`);
  verdict(now.calls <= then.calls + MORE_CALLS, `draw calls ${now.calls}: at most the baseline's ${then.calls} plus ${MORE_CALLS}`);
  verdict(now.textures <= then.textures, `textures ${now.textures}: at most the baseline's ${then.textures} (spec revision 3 removed L0.2, L0.3, L1.2 and L7.3)`);
  verdict(now.geometries <= then.geometries + MORE_GEOMETRIES, `geometries ${now.geometries}: at most the baseline's ${then.geometries} plus ${MORE_GEOMETRIES}`);
}
