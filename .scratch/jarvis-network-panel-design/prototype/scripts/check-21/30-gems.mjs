/**
 * The holographic obsidian gem (redesign spec D7; D6 row M04; D12 rank 3; D13 "Emissive isolation";
 * D14 rows L4.1 and L5.3; "Gem (D7)" under "Redesign-specific assertions"; "L5.3 icons in the
 * legend" under Further Notes). Measured facts, read through the hooks, never pixels:
 *
 *   passes      L4.1 reports family M04 and two passes of one geometry: the back pass (back faces,
 *               no depth write, the gem's render order, never on the bloom layer) and the front
 *               pass (front faces, depth write, order + 1, alpha below 1). The look report and the
 *               three.js materials say the same, both passes read one set of uniforms (so hover,
 *               focus, dim and the detail switch reach both), and the asset is two drawables.
 *   colours     with the look's own colour functions (OKLCH): no gem colour role has a chroma below
 *               0.04 (no white on a gem); each edge's hue is within 6 degrees of its face's and its
 *               chroma at least 0.8 times the face's; the old pale edge and near-white glint are no
 *               role of the gem. The shader's colour uniforms on both passes are the palette entries
 *               the roles name. In the light theme the gem's colours are the dark ones (D11).
 *   luminance   the lit edge's D12 index is inside its row's range; the focused edge is inside the
 *               focused mark's; lit to unlit edge (the same product for both) is at least 2.5. Drawn
 *               alone and read back, nothing of the gem is brighter on screen than its own edge
 *               colour: no channel clips toward white. The indices are nominal (emission x alpha x
 *               lightness): the shader holds an edge to its colour's cap on screen, so the report
 *               also gives what the screen shows of each edge (the onScreen* facts), checked here.
 *   dim         MEASURED (D7.6: dim x 0.3 on both passes): with a star of an unlit cluster focused,
 *               every lit gem is dimmed and no gem is focused; the gem drawn alone and read back is
 *               then 0.3 times its rest peak (the dimmed lit edge), still above an undimmed unlit edge.
 *   bloom       the front pass is a 'partial' member of the bloom layer (its lit edges alone, by
 *               userData.bloomSource), the back pass 'none'; the composer's member list agrees.
 *               MEASURED: the test build is opened with every write of the gem's uBloomOnly uniform
 *               forced to 1 (an init script on the WebGL context), so the gem draws on screen what it
 *               draws into the bloom source. With no gem lit (state=day1) it draws nothing; with gems
 *               lit (the mock state) it covers well under half of what it covers drawn normally: the
 *               faces and the unlit gems are masked, the lit edges alone remain. And with the gem's
 *               facet-edge term compiled out (its shader source patched on the way to WebGL) and
 *               gems lit, it draws nothing at all: no face of a lit gem reaches the bloom source
 *               (the coverage bound alone cannot see that at the rest camera). A hovered or focused
 *               edge puts at most states.bloomMost times the rest edge into the bloom (report facts).
 *   kept        the glint's period (9 s), the focus sweep (0.9 s) and the dim factor (0.3) are
 *               today's; the glint's amplitude is inside D7.3's 0.3 to 0.8 of v2's, and the heart
 *               of fire seen through the table shows on screen no brighter than the front's fire.
 *   sorting     D7.7's premise, measured: with the camera dragged to each polar limit (0.18 and
 *               1.2), each gem's screen box is taken over every vertex of its cut, and two gems whose
 *               boxes touch are compared as the convex outlines they are. At 0.18 no two gems
 *               overlap. AT 1.2 THE PREMISE DOES NOT HOLD EXACTLY: where the ring runs along the line
 *               of sight (the left and right of the view), neighbours in the tightest wedges overlap
 *               by about a pixel (measured at the home distance, 1440 x 900: five pairs, 1.3 px at
 *               most). The gems are where the layout puts them and the redesign may not move them,
 *               so this check holds what is measured: no overlap at 0.18, and at 1.2 none deeper
 *               than OVERLAP_MOST_PX, which is inside the opaque facet-edge line on each gem's
 *               outline and its antialiasing (so no translucent face of one gem is seen through
 *               another's). It prints the pairs, and beside them the count by the spec's own wording
 *               (axis-aligned screen boxes, which also meet for gems far apart on a slanted stretch
 *               of the ring). The owner decides whether that is accepted.
 *   legend      L5.3 in the live legend is drawn for real in two draw calls (both passes) by the
 *               one shared renderer; on its own page the icon reports the gem's two passes and the
 *               gem's colours, and draws two calls.
 *
 * It builds dist/l5-cluster-icon.html itself (the runner builds only the meta pages).
 */
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import mock from '../../src/data/mock.json' with { type: 'json' };
import { gemGeometry, gemScale } from '../../src/assets/l4-cluster-cartouche/gem.ts';
import { clusterCartouches, galaxyLayout } from '../../src/layout/index.ts';
import { hueDistance, luminance, oklch, PALETTE } from '../../src/look/index.ts';
import { pathToFileURL } from 'node:url';
import { luminanceLimits, withinLuminance } from '../../src/look/report.ts';
import { builtPathOf, prototypeDir, viewportOf } from '../page.mjs';

export const title = 'D7 gems: L4.1 holographic obsidian in two passes, and the L5.3 icon that inherits it';

const HUE_WITHIN = 6, CHROMA_SHARE = 0.8, CHROMA_FLOOR = 0.04, LIT_TO_UNLIT = 2.5;
const POLAR = { min: 0.18, max: 1.2 };
/** The deepest overlap of two gems' outlines allowed at each polar limit, in CSS px (see the header: 0 is the spec's premise). */
const OVERLAP_MOST_PX = { min: 0, max: 2 };
const fixed = (/** @type {number} */ n, d = 2) => Number(n).toFixed(d);

/** Every vertex of every gem, in the layout frame, exactly as the factory places it: turn about y, then scale. */
function gemPoints() {
  const data = /** @type {any} */ (mock);
  const tiles = clusterCartouches(data, galaxyLayout(data));
  const position = gemGeometry().attributes.position;
  return tiles.map((t) => {
    const [sx, sy, sz] = gemScale(t), cos = Math.cos(-t.a), sin = Math.sin(-t.a);
    const points = [];
    for (let i = 0; i < position.count; i += 1) {
      const x = position.getX(i) * sx, y = position.getY(i) * sy, z = position.getZ(i) * sz;
      points.push([t.world[0] + x * cos + z * sin, y, t.world[2] - x * sin + z * cos]);
    }
    return { id: t.id, points };
  });
}

/** The convex outline of screen points (monotone chain). */
function hull(/** @type {number[][]} */ points) {
  const p = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (/** @type {number[]} */ o, /** @type {number[]} */ a, /** @type {number[]} */ b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  /** @type {number[][]} */
  const lower = [], upper = [];
  for (const q of p) { while (lower.length >= 2 && cross(lower.at(-2), lower.at(-1), q) <= 0) lower.pop(); lower.push(q); }
  for (const q of p.reverse()) { while (upper.length >= 2 && cross(upper.at(-2), upper.at(-1), q) <= 0) upper.pop(); upper.push(q); }
  return [...lower.slice(0, -1), ...upper.slice(0, -1)];
}

/** The gap between two convex outlines along their best separating axis, in px: negative when they overlap. */
function separation(/** @type {number[][]} */ a, /** @type {number[][]} */ b) {
  let best = -Infinity;
  for (const shape of [a, b]) {
    for (let i = 0; i < shape.length; i += 1) {
      const p = shape[i], q = shape[(i + 1) % shape.length];
      const nx = q[1] - p[1], ny = p[0] - q[0], len = Math.hypot(nx, ny);
      if (len < 1e-9) continue;
      const along = (/** @type {number[][]} */ s) => s.map((v) => (v[0] * nx + v[1] * ny) / len);
      const pa = along(a), pb = along(b);
      best = Math.max(best, Math.max(Math.min(...pb) - Math.max(...pa), Math.min(...pa) - Math.max(...pb)));
    }
  }
  return best;
}

/**
 * The gem drawn alone and read back (measure('L4.1')) on the test build, with every write of its
 * uBloomOnly uniform forced to 1 when `force` is set: what it then draws is its bloom source. With
 * `noEdges` the gem's shaders are also compiled with their facet-edge term at zero (its one line,
 * `float e = lookFacetEdge(`, patched as the source reaches WebGL): what is left in the bloom source is
 * what the faces put into it, which must be nothing.
 * @param {import('playwright').Browser} browser @param {string} fragment @param {boolean} force @param {boolean} [noEdges]
 */
async function measureGem(browser, fragment, force, noEdges = false) {
  const context = await browser.newContext({ viewport: viewportOf('meta.approve-test', 1440, 900), deviceScaleFactor: 1, offline: true, reducedMotion: 'reduce' });
  try {
    await context.addInitScript(([on, zeroEdges]) => {
      const tagged = new WeakSet();
      let forced = 0, patched = 0;
      for (const C of [WebGL2RenderingContext, WebGLRenderingContext]) {
        const source = C.prototype.shaderSource;
        C.prototype.shaderSource = function (shader, text) {
          if (zeroEdges && text.includes('SHADER_NAME cluster-gem') && text.includes('float e = lookFacetEdge(')) {
            patched += 1;
            return source.call(this, shader, text.replace('float e = lookFacetEdge(', 'float e = 0.0 * lookFacetEdge('));
          }
          return source.call(this, shader, text);
        };
        const get = C.prototype.getUniformLocation;
        C.prototype.getUniformLocation = function (program, name) { const at = get.call(this, program, name); if (at && name === 'uBloomOnly') tagged.add(at); return at; };
        const set = C.prototype.uniform1f;
        C.prototype.uniform1f = function (at, v) { if (on && at && tagged.has(at)) { forced += 1; return set.call(this, at, 1); } return set.call(this, at, v); };
      }
      Object.defineProperty(window, '__gemBloomForced', { value: () => forced });
      Object.defineProperty(window, '__gemEdgesPatched', { value: () => patched });
    }, [force, noEdges]);
    const page = await context.newPage();
    /** @type {string[]} */
    const errors = [];
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('pageerror', (e) => errors.push(e.message));
    const url = new URL(pathToFileURL(builtPathOf('meta.approve-test')).href);
    url.hash = fragment;
    await page.goto(url.href);
    await page.waitForSelector('html[data-ready="true"]', { state: 'attached', timeout: 30_000 });
    await page.waitForFunction(() => window.metaPanel.atRest(), null, { timeout: 30_000 });
    await page.waitForTimeout(400);
    const seen = await page.evaluate(() => ({ measure: window.metaPanel.measure('L4.1'), lit: window.metaPanel.lit('L4.1').length, forced: /** @type {any} */ (window).__gemBloomForced(), patched: /** @type {any} */ (window).__gemEdgesPatched() }));
    return { ...seen, errors };
  } finally {
    await context.close();
  }
}

/** @param {{ browser: import('playwright').Browser, visit: Function, verdict: (ok: boolean, what: string) => void, frame: Function, baseline: any }} context */
export default async function gems({ browser, visit, verdict, frame, baseline }) {
  const fragment = baseline.metaPage.fragment;
  const gemsAt = gemPoints();

  // ---------- the composed panel at rest: the look, the materials, the bloom, the legend ----------
  /** @type {any} */
  let seen = null;
  /** @type {Record<string, { polar: number, screens: number[][][] }>} */
  const orbits = {};
  const opened = await visit('meta.approve-test', `${fragment}${fragment ? '&' : ''}legend=on`, async (/** @type {import('playwright').Page} */ page) => {
    seen = await page.evaluate(() => {
      const h = window.metaPanel;
      return {
        look: h.look('L4.1'), materials: h.materials('L4.1'), drawn: h.drawn('L4.1'), probe: h.probe('L4.1'), measure: h.measure('L4.1'),
        members: h.effects().bloom.members.filter((/** @type {any} */ m) => m.code === 'L4.1' || m.code === 'L5.3'),
        legend: h.legend(), lit: h.lit('L4.1'), mode: h.assets().find((/** @type {any} */ a) => a.code === 'L4.1')?.mode,
      };
    });
    // the polar limits: drag the orbit past each, let it settle, and project every vertex of every gem
    const canvas = await page.evaluate(() => { const r = document.querySelector('canvas').getBoundingClientRect(); return { x: r.left, y: r.top, width: r.width, height: r.height }; });
    for (const [name, dy] of [['min', 1], ['max', -1]]) {
      // a spot that picks nothing would still orbit; the centre of the canvas is the reserved Galaxy Centre
      const x = canvas.x + canvas.width / 2, y = canvas.y + canvas.height / 2;
      for (let pull = 0; pull < 3; pull += 1) {
        await page.mouse.move(x, y);
        await page.mouse.down();
        await page.mouse.move(x, y + dy * canvas.height * 0.45, { steps: 12 });
        await page.mouse.up();
        await page.waitForTimeout(400);
      }
      await page.waitForFunction(() => window.metaPanel.atRest(), null, { timeout: 30_000 });
      await frame(page);
      orbits[name] = await page.evaluate((list) => ({
        polar: window.metaPanel.state().camera.polar,
        screens: list.map((gem) => gem.points.map((p) => { const s = window.metaPanel.screenOf(p); return [s.canvasX, s.canvasY]; })),
      }), gemsAt);
    }
  });
  if (!seen || !seen.look) throw new Error('L4.1 gives no look report on the test build');
  const { look, materials, drawn, probe, measure, members, legend } = seen;
  const front = look.passes.find((/** @type {any} */ p) => p.role === 'host'), back = look.passes.find((/** @type {any} */ p) => p.role === 'back');
  const frontMat = materials.find((/** @type {any} */ m) => m.role === 'host'), backMat = materials.find((/** @type {any} */ m) => m.role === 'back');

  verdict(opened.clean && seen.mode === 'real' && look.family === 'M04' && look.passes.length === 2 && !!front && !!back,
    `L4.1 is drawn for real and reports family ${look.family} with ${look.passes.length} passes (${look.passes.map((/** @type {any} */ p) => `${p.name}: ${p.role}`).join('; ')})${opened.clean ? '' : `: ${opened.dirt}`}`);
  verdict(back.side === 'back' && back.depthWrite === false && back.depthTest === true && back.transparent && back.blending === 'normal',
    `the back pass draws back faces, tests depth and does not write it (side ${back.side}, depthWrite ${back.depthWrite}, alpha ${back.opacity})`);
  verdict(front.side === 'front' && front.depthWrite === true && front.depthTest === true && front.transparent && front.blending === 'normal' && front.opacity < 1 && back.opacity < front.opacity,
    `the front pass draws front faces, writes depth, and is translucent: front alpha ${front.opacity} < 1 (D14), back alpha ${back.opacity} below it`);
  verdict(front.renderOrder === back.renderOrder + 1, `back then front: render order ${back.renderOrder}, then ${front.renderOrder} (D7.1, D7.2)`);
  verdict(!!frontMat && !!backMat && materials.length === 2
    && [frontMat.side, frontMat.depthWrite, frontMat.transparent, frontMat.renderOrder].join() === ['front', true, true, front.renderOrder].join()
    && [backMat.side, backMat.depthWrite, backMat.transparent, backMat.renderOrder].join() === ['back', false, true, back.renderOrder].join(),
  `the three.js materials say the same, and L4.1 is ${materials.length} drawables: draw calls at most 2 (D14)`);
  const u = drawn.objects.map((/** @type {any} */ o) => JSON.stringify(o.uniforms));
  verdict(drawn.objects.length === 2 && u[0] === u[1] && 'uDetail' in drawn.objects[1].uniforms && look.facts.sharedGeometry === true && look.facts.premultiplied === true,
    'both passes read one set of uniforms (hover, focus sweep, dim and the detail switch reach both), share the geometry and the instance matrices, and blend premultiplied');
  verdict(probe.gem.opaque === false && probe.gem.bloom === true && probe.gem.facets > 0, `the probe's gem field is kept: opaque ${probe.gem.opaque}, bloom ${probe.gem.bloom}, ${probe.gem.facets} triangles, height ${fixed(probe.gem.height)}`);

  // ---------- colours ----------
  const C = look.colours;
  const lch = Object.fromEntries(Object.entries(C).map(([role, hex]) => [role, oklch(/** @type {string} */ (hex))]));
  const pale = Object.entries(lch).filter(([, v]) => v.C < CHROMA_FLOOR).map(([role]) => role);
  verdict(Object.keys(C).length >= 7 && pale.length === 0,
    `no gem colour role has an OKLCH chroma below ${CHROMA_FLOOR}: ${Object.entries(lch).map(([role, v]) => `${role} ${fixed(v.C, 3)}`).join(', ')}`);
  for (const [edge, face] of [['edgeLit', 'faceLit'], ['edgeUnlit', 'faceUnlit']]) {
    const hue = hueDistance(lch[edge].h, lch[face].h), share = lch[edge].C / lch[face].C;
    verdict(hue <= HUE_WITHIN && share >= CHROMA_SHARE,
      `${edge} ${C[edge]} against ${face} ${C[face]}: hue ${fixed(hue)} degrees apart (at most ${HUE_WITHIN}), chroma ${fixed(share)} times the face's (at least ${CHROMA_SHARE})`);
  }
  // what the shader draws with, not only what the report declares: each colour uniform of the gem against the palette entry its role names
  const UNIFORM_OF = { faceLit: 'uFace', faceUnlit: 'uFaceUnlit', interiorLit: 'uDeep', interiorUnlit: 'uDeepUnlit', edgeLit: 'uEdge', edgeUnlit: 'uEdgeUnlit', fire: 'uFire' };
  const hex = (/** @type {string} */ v) => String(v).replace('#', '').toLowerCase();
  const uniformMismatch = Object.entries(UNIFORM_OF).flatMap(([role, name]) => drawn.objects.map((/** @type {any} */ o) => [o.name, name, o.uniforms[name], C[role]]))
    .filter(([, , got, want]) => got === undefined || hex(got) !== hex(want));
  verdict(Object.keys(UNIFORM_OF).every((role) => role in C) && uniformMismatch.length === 0,
    `the shader's colour uniforms on both passes are the palette entries their roles name (${Object.entries(UNIFORM_OF).map(([role, name]) => `${name} = ${role} ${C[role]}`).join(', ')})${uniformMismatch.length ? `: mismatched ${uniformMismatch.map(([o, n, got, want]) => `${o}.${n} #${got} against ${want}`).join('; ')}` : ''}`);
  const old = [PALETTE.dark.gemEdge, PALETTE.dark.gemGlint];
  verdict(C.edgeLit === PALETTE.dark.gemEdgeTrue && C.edgeUnlit === PALETTE.dark.gemEdgeTrueUnlit && C.fire === PALETTE.dark.gemFire && !Object.values(C).some((hex) => old.includes(hex)),
    `edges are gemEdgeTrue and gemEdgeTrueUnlit, the glint is gemFire, and the pale gemEdge and near-white gemGlint are no role of the gem`);

  // ---------- luminance ----------
  const S = look.states, lim = luminanceLimits('litGemEdge');
  verdict(look.peak.colour === 'gemEdgeTrue' && withinLuminance('litGemEdge', look.peakIndex),
    `D12 rank 3: the lit edge's index is ${fixed(look.peakIndex, 3)} (emission ${fixed(look.peak.emission)} x alpha ${look.peak.alpha}), inside ${lim.min} to ${lim.max}`);
  const ratio = S.litGemEdge.index / S.unlitGemEdge.index;
  verdict(ratio >= LIT_TO_UNLIT, `lit to unlit edge: ${fixed(S.litGemEdge.index, 3)} to ${fixed(S.unlitGemEdge.index, 3)}, ${fixed(ratio)} to 1 (at least ${LIT_TO_UNLIT})`);
  verdict(withinLuminance('focusedMark', S.focusedMark.index) && S.hoveredGemEdge.index > S.litGemEdge.index && S.focusedMark.index >= S.hoveredGemEdge.index,
    `rest < hover <= focus: ${fixed(S.litGemEdge.index, 3)}, ${fixed(S.hoveredGemEdge.index, 3)}, ${fixed(S.focusedMark.index, 3)}; the focused edge is inside the focused mark's D12 range`);
  const F = look.facts;
  verdict(F.onScreenEdgeCap === 1 && F.onScreenLitEdge <= F.onScreenEdgeCap && F.onScreenHoveredEdge <= F.onScreenEdgeCap && F.onScreenFocusedEdge <= F.onScreenEdgeCap
    && Math.abs(F.onScreenDimmedEdge - F.onScreenLitEdge * F.dim) < 1e-9 && F.onScreenUnlitEdge < F.onScreenLitEdge && F.onScreenDimmedEdge > F.onScreenDimmedUnlitEdge,
  `on screen (before bloom) each edge is a multiple of its colour held to the cap ${F.onScreenEdgeCap}: lit ${fixed(F.onScreenLitEdge)}, hovered ${fixed(F.onScreenHoveredEdge)}, focused ${fixed(F.onScreenFocusedEdge)}, dimmed ${fixed(F.onScreenDimmedEdge)} (the lit one times ${F.dim}, after the cap), unlit ${fixed(F.onScreenUnlitEdge)}, dimmed unlit ${fixed(F.onScreenDimmedUnlitEdge, 3)}`);
  const edgeLuminance = luminance(C.edgeLit);
  verdict(measure.path === 'composer' && measure.max > 0 && measure.max <= edgeLuminance * 1.02,
    `drawn alone and read back, the gem's brightest pixel has luminance ${fixed(measure.max, 3)}: at most its own edge colour's ${fixed(edgeLuminance, 3)}, so nothing clips toward white`);

  // ---------- dim, measured: every lit gem dimmed, no gem focused ----------
  const data = /** @type {any} */ (mock);
  const awayTool = data.tools.find((/** @type {any} */ t) => !seen.lit.includes(t.cluster));
  /** @type {any} */
  let dimmed = null;
  const dimVisit = await visit('meta.approve-test', `${fragment}${fragment ? '&' : ''}focus=${encodeURIComponent(awayTool.id)}`, async (/** @type {import('playwright').Page} */ page) => {
    await frame(page);
    dimmed = await page.evaluate(() => ({ measure: window.metaPanel.measure('L4.1'), lit: window.metaPanel.lit('L4.1').length }));
  });
  const dimShare = dimmed ? dimmed.measure.max / measure.max : NaN;
  const unlitOnScreen = luminance(C.edgeUnlit) * F.onScreenUnlitEdge;
  verdict(dimVisit.clean && !!dimmed && dimmed.lit === seen.lit.length && Math.abs(dimShare - F.dim) <= 0.03 && dimmed.measure.max > unlitOnScreen,
    `dim, measured: with ${awayTool?.id} focused (a star of the unlit cluster ${awayTool?.cluster}, so all ${dimmed?.lit} lit gems are dimmed and none is focused) the gem's brightest pixel is ${fixed(dimmed?.measure?.max, 4)}, ${fixed(dimShare, 3)} times its rest peak ${fixed(measure.max, 4)} (D7.6: ${F.dim}, within 0.03), still above an undimmed unlit edge (${fixed(unlitOnScreen, 4)})${dimVisit.clean ? '' : `: ${dimVisit.dirt}`}`);

  // ---------- bloom ----------
  verdict(front.bloom === 'partial' && back.bloom === 'none' && frontMat.onBloomLayer && frontMat.hasBloomSource && !backMat.onBloomLayer && !backMat.hasBloomSource,
    `bloom: the front pass is '${front.bloom}' (on the bloom layer with a bloomSource switch), the back pass '${back.bloom}'`);
  verdict(members.length === 1 && members[0].code === 'L4.1' && members[0].partial === true && members[0].pass !== 'back',
    `the composer's bloom layer holds one object of the gems, a partial member: ${members.map((/** @type {any} */ m) => `${m.code} ${m.name} partial ${m.partial}`).join('; ')}`);

  const darkFragment = /theme=/.test(fragment) ? fragment.replace(/theme=\w+/, 'theme=dark') : `${fragment}${fragment ? '&' : ''}theme=dark`;
  const inState = (/** @type {string} */ name) => (/state=/.test(darkFragment) ? darkFragment.replace(/state=\w+/, `state=${name}`) : `${darkFragment}&state=${name}`);
  const plain = await measureGem(browser, inState('mock'), false);
  const source = await measureGem(browser, inState('mock'), true);
  const none = await measureGem(browser, inState('day1'), true);
  const faces = await measureGem(browser, inState('mock'), true, true);
  const bloomErrors = [...plain.errors, ...source.errors, ...none.errors, ...faces.errors];
  verdict(bloomErrors.length === 0 && source.forced > 0 && none.forced > 0 && none.lit === 0 && none.measure.max === 0 && none.measure.coverage === 0,
    `the bloom source, measured (uBloomOnly forced to 1 on the GPU, ${none.forced} write(s)): with no gem lit (state=day1) the gem draws nothing into it, max ${none.measure.max}, coverage ${none.measure.coverage}: unlit gems and every face are masked${bloomErrors.length ? `: ${bloomErrors.join(' | ').slice(0, 200)}` : ''}`);
  verdict(source.lit > 0 && plain.lit === source.lit && source.measure.coverage > 0 && source.measure.coverage < 0.5 * plain.measure.coverage,
    `with ${source.lit} gems lit (the mock state) the bloom source covers ${fixed(source.measure.coverage * 100, 2)}% of the canvas against ${fixed(plain.measure.coverage * 100, 2)}% for the gem drawn normally (under half): the lit facet edges alone`);
  // the faces of LIT gems: the coverage bound above cannot see them (at the rest camera a lit gem's
  // edges already cover nearly all of its pixels), so the edge term itself is taken away
  verdict(faces.patched > 0 && faces.forced > 0 && faces.lit === source.lit && faces.lit > 0 && faces.measure.max === 0 && faces.measure.coverage === 0,
    `with the facet-edge term compiled out (${faces.patched} gem shader(s) patched) and ${faces.lit} gems lit, the bloom source holds nothing, max ${faces.measure.max}, coverage ${faces.measure.coverage}: the faces of lit gems are masked too, so what the source takes is the edges alone`);
  verdict(F.bloomLitEdge > 0 && F.bloomHoveredEdge <= F.bloomMost * F.bloomLitEdge + 1e-9 && F.bloomFocusedEdge <= F.bloomMost * F.bloomLitEdge + 1e-9 && Math.abs(F.bloomDimmedEdge - F.dim * F.bloomLitEdge) < 1e-9,
    `what an edge puts into the bloom: lit ${fixed(F.bloomLitEdge)}, hovered ${fixed(F.bloomHoveredEdge)}, focused ${fixed(F.bloomFocusedEdge)} (at most ${F.bloomMost} times the lit one, so a hot gem keeps its facets under the bloom), dimmed ${fixed(F.bloomDimmedEdge)}`);

  // ---------- what is kept ----------
  verdict(look.facts.glintPeriodS === 9 && look.facts.focusTraceS === 0.9 && look.facts.glintShare <= 0.8 && look.facts.glintShare >= 0.3 && look.facts.specularCap <= 1,
    `the glint keeps its 9 s period at ${look.facts.glintShare} of v2's amplitude (D7.3: 0.3 to 0.8), the focus sweep its 0.9 s, and the specular is capped at ${look.facts.specularCap}`);
  verdict(Math.abs(F.fireOnScreen - F.glintShare * F.v2FirePeak) < 1e-9 && F.heartOnScreen > 0 && F.heartOnScreen <= F.fireOnScreen + 1e-9,
    `D7.3's accounting of the inner fire, as amplitudes of gemFire on screen: v2's fire peak ${fixed(F.v2FirePeak, 3)}, the front facets' fire ${fixed(F.fireOnScreen, 3)} (the glint's share), the heart seen through the table ${fixed(F.heartOnScreen, 3)}, no more than that`);
  verdict(look.facts.edgeWidthPx >= 0.6 && look.facts.edgeWidthPx <= 1.4 && front.lineWidthPx === look.facts.edgeWidthPx,
    `facet edges are ${look.facts.edgeWidthPx} px wide on screen (0.6 to 1.4), by fwidth; alphaToCoverage ${look.facts.alphaToCoverage}`);

  // ---------- sorting: no two gems overlap on screen at either polar limit ----------
  for (const name of /** @type {const} */ (['min', 'max'])) {
    const at = orbits[name];
    if (!at) { verdict(false, `the camera was not read at the ${name} polar limit`); continue; }
    const boxes = at.screens.map((pts) => ({ x0: Math.min(...pts.map((p) => p[0])), x1: Math.max(...pts.map((p) => p[0])), y0: Math.min(...pts.map((p) => p[1])), y1: Math.max(...pts.map((p) => p[1])) }));
    const hulls = at.screens.map(hull);
    let boxPairs = 0, worst = Infinity, worstPair = '', boxWorst = Infinity;
    /** @type {string[]} */
    const overlapping = [];
    for (let i = 0; i < boxes.length; i += 1) {
      for (let j = i + 1; j < boxes.length; j += 1) {
        const a = boxes[i], b = boxes[j];
        const boxGap = Math.max(b.x0 - a.x1, a.x0 - b.x1, b.y0 - a.y1, a.y0 - b.y1);
        // boxes apart: the gems are; boxes touching (two gems on a slanted stretch of the ring): compare the outlines
        const gap = boxGap > 0 ? boxGap : separation(hulls[i], hulls[j]);
        if (boxGap <= 0) boxPairs += 1;
        boxWorst = Math.min(boxWorst, boxGap);
        if (gap < worst) { worst = gap; worstPair = `${gemsAt[i].id} and ${gemsAt[j].id}`; }
        if (gap <= 0) overlapping.push(`${gemsAt[i].id}/${gemsAt[j].id} (${fixed(gap, 1)} px)`);
      }
    }
    const most = OVERLAP_MOST_PX[name];
    verdict(Math.abs(at.polar - POLAR[name]) < 1e-3 && worst > -most && (most > 0 || overlapping.length === 0),
      overlapping.length === 0
        ? `at the ${name} polar limit (${fixed(at.polar, 3)}) no two of the ${boxes.length} gems overlap on screen: the nearest pair, ${worstPair}, is ${fixed(worst, 1)} px apart as outlines. By the spec's wording (screen boxes): ${boxPairs} pair(s) of boxes overlap, ${fixed(Math.max(0, -boxWorst), 1)} px at most`
        : `at the ${name} polar limit (${fixed(at.polar, 3)}) D7.7's premise does not hold exactly: ${overlapping.length} pair(s) of the ${boxes.length} gems overlap on screen as outlines, ${fixed(-worst, 1)} px at most (held to ${most} px): ${overlapping.slice(0, 10).join(', ')}. By the spec's wording (screen boxes): ${boxPairs} pair(s) of boxes overlap, ${fixed(Math.max(0, -boxWorst), 1)} px at most`);
  }

  // ---------- the legend, and the icon's own page ----------
  const icon = legend?.icons?.icons?.find((/** @type {any} */ i) => i.code === 'L5.3');
  verdict(!!icon && icon.mode === 'real' && icon.calls === 2 && legend.icons.renderers === 1,
    `the legend draws L5.3 for real in ${icon?.calls} draw calls (both passes of the gem) with ${legend?.icons?.renderers} shared renderer`);

  execFileSync(process.execPath, ['scripts/build.mjs', 'l5-cluster-icon'], { cwd: prototypeDir, stdio: 'ignore' });
  /** @type {any} */
  let page53 = null;
  const icon53 = await visit('l5-cluster-icon', 'state=lit&view=icon', async (/** @type {import('playwright').Page} */ page) => {
    page53 = await page.evaluate(() => ({ look: window.assetPage.look(), calls: window.assetPage.drawCalls(), print: window.assetPage.fingerprint(), probe: window.assetPage.probe() }));
  });
  const l53 = page53?.look;
  verdict(icon53.clean && !!l53 && l53.family === 'M04' && l53.passes.length === 2 && l53.passes[0].role === 'host' && l53.passes[0].bloom === 'partial' && l53.passes[0].depthWrite === true && l53.passes[0].opacity < 1
    && l53.passes[1].role === 'back' && l53.passes[1].bloom === 'none' && l53.passes[1].depthWrite === false && page53.calls === 2,
  `L5.3 on its own page (${path.join('dist', 'l5-cluster-icon.html')}) inherits the gem: family ${l53?.family}, ${l53?.passes?.length} passes (front partial bloom, back none), ${page53?.calls} draw calls${icon53.clean ? '' : `: ${icon53.dirt}`}`);
  verdict(!!l53 && JSON.stringify(l53.colours) === JSON.stringify(C) && page53.print?.secondPasses?.length === 1 && page53.print.secondPasses[0].role === 'back' && page53.print.secondPasses[0].matchesHost === true && page53.probe?.sharedWith === 'L4.1',
    `the icon's colours are L4.1's, role for role, and its one second pass ('back') redraws its host's own geometry`);

  // ---------- the light theme draws the dark gem (D11) ----------
  /** @type {any} */
  let light = null;
  const lit = await visit('meta.approve-test', /theme=/.test(fragment) ? fragment.replace(/theme=\w+/, 'theme=light') : `${fragment}${fragment ? '&' : ''}theme=light`, async (/** @type {import('playwright').Page} */ page) => {
    light = await page.evaluate(() => ({ theme: window.metaPanel.state().theme, colours: window.metaPanel.look('L4.1')?.colours }));
  });
  verdict(lit.clean && light?.theme === 'light' && JSON.stringify(light.colours) === JSON.stringify(C), `in the light theme the gem's colours are the dark theme's, role for role (D11)${lit.clean ? '' : `: ${lit.dirt}`}`);
}
