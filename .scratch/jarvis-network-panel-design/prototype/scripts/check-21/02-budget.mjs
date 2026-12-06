/**
 * The render budget of the composed panel at rest, on the test build, against the baseline's totals
 * (metaPanel.totals(): one plain render of the scene, offscreen):
 *
 *   draw calls   D16: "Draw calls: ≤ the v1 baseline", on both tiers, each against its own baseline
 *                (high 38, low 32 in baseline.json). Ticket 40 review: was the old D18's baseline plus 4
 *                (the gem back pass, the ring halo, the centre-boundary halo, and one to spare), high
 *                tier only. Known to fail at ticket 40 (39 on each tier): report Q14
 *   textures     at most the baseline (high tier): the redesign adds no texture (the four removals of
 *                spec revision 3, D2, may free some)
 *   geometries   at most the baseline plus 3 (high tier)
 *
 * Frame time is not measured here: it needs the owner's GPU (check-meta-17 section 6).
 */
export const title = 'D16 budget: draw calls on both tiers, textures and geometries at rest (high tier)';

const MORE_CALLS = 0, MORE_GEOMETRIES = 3;

/** @param {{ visit: Function, verdict: (ok: boolean, what: string) => void, baseline: any }} context */
export default async function budget({ visit, verdict, baseline }) {
  const fragment = String(baseline.metaPage.fragment);
  if (!/(^|&)tier=high(&|$)/.test(fragment)) throw new Error(`the baseline's fragment "${fragment}" does not name the high tier`);
  for (const tier of ['high', 'low']) {
    const then = baseline.metaPage.totals[tier];
    /** @type {{ tier: string, totals: any, again: any } | null} */
    let seen = null;
    const opened = await visit('meta.approve-test', fragment.replace(/tier=high/, `tier=${tier}`), async (/** @type {import('playwright').Page} */ page) => {
      seen = await page.evaluate(() => ({ tier: window.metaPanel.effects().tier, totals: window.metaPanel.totals(), again: window.metaPanel.totals() }));
    });
    if (!seen || !seen.totals) throw new Error('totals() gave nothing: the page has no WebGL');
    const now = seen.totals;
    verdict(opened.clean && seen.tier === tier && JSON.stringify(now) === JSON.stringify(seen.again),
      `read on the ${seen.tier} tier at rest, and totals() gives the same twice (${now.triangles} triangles, ${now.lines} lines, ${now.points} points, ${now.programs} programs)${opened.clean ? '' : `: ${opened.dirt}`}`);
    verdict(now.calls <= then.calls + MORE_CALLS, `${tier} tier: draw calls ${now.calls}, at most the ${tier} tier's v1 baseline of ${then.calls} (D16)`);
    if (tier !== 'high') continue;
    verdict(now.textures <= then.textures, `textures ${now.textures}: at most the baseline's ${then.textures} (spec revision 3 removed L0.2, L0.3, L1.2 and L7.3)`);
    verdict(now.geometries <= then.geometries + MORE_GEOMETRIES, `geometries ${now.geometries}: at most the baseline's ${then.geometries} plus ${MORE_GEOMETRIES}`);
  }
}
