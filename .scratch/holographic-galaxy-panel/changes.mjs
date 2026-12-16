/**
 * Writes changes.md: one line per asset of the registry (src/registry.ts REGISTRY and REMOVED, and the
 * L3.5 tier pyramids that L1.4 composes), with the attribute changed and every old and new value read
 * from the code, never typed: today's look files (imported from the prototype) against the revised ones
 * (bundled with the overrides, build.mjs bundleModule), and the shader moves in src/moves.ts.
 *
 *   node changes.mjs
 */
import { mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { bundleModule, protoDir } from './build.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const lookDir = path.join(here, 'src', 'overrides', 'look', 'assets');
const ids = readdirSync(lookDir).filter((f) => f.endsWith('.ts')).map((f) => f.slice(0, -3)).sort();
const load = (rel) => import(pathToFileURL(path.join(protoDir, 'src', rel)).href);
const { REGISTRY, REMOVED } = await load('registry.ts');
const { paramsOf, isTuned, isParam } = await load('look/param.ts');
const { PALETTE } = await load('look/index.ts');

// ---------- the revised looks and the moves, as the mock-up builds them ----------
const tmp = mkdtempSync(path.join(os.tmpdir(), 'holo-changes-'));
const entry = path.join(tmp, 'entry.ts');
writeFileSync(entry, [
  ...ids.map((id, i) => `export { default as look${i} } from '@proto/look/assets/${id}.ts';`),
  "export { LINE_MOVES, MATERIAL_MOVES } from '@holo/moves.ts';",
  "export { PULSE_HZ } from '@holo/pulse.ts';",
].join('\n'));
let revised;
try {
  const code = await bundleModule(entry);
  revised = await import(`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`);
} finally {
  rmSync(tmp, { recursive: true, force: true });
}

const fmt = (n) => String(+n.toFixed(4));

/** Every param the revised look changes: path, today's drawn value, the new one, and both ranges. */
async function paramChanges(id, i) {
  const today = new Map(paramsOf((await load(`look/assets/${id}.ts`)).default.params));
  const out = [];
  const walk = (tree, at) => {
    if (isTuned(tree)) { note(`${at}.proposed`, tree.proposed, at); return; }
    if (isParam(tree)) { note(at, tree, at); return; }
    for (const [k, v] of Object.entries(tree ?? {})) walk(v, at ? `${at}.${k}` : k);
  };
  const note = (key, next, shown) => {
    const was = today.get(key);
    if (!was) out.push({ path: shown, from: null, to: next.value, range: [next.min, next.max], wasRange: [next.min, next.max] });
    else if (was.value !== next.value) out.push({ path: shown, from: was.value, to: next.value, range: [next.min, next.max], wasRange: [was.min, was.max] });
  };
  walk(revised[`look${i}`].params, '');
  return out;
}

/** Every colour role the revised look points at a different existing palette name (new roles are reported with their move). */
async function roleChanges(id, i) {
  const today = (await load(`look/assets/${id}.ts`)).default.colours ?? {};
  return Object.entries(revised[`look${i}`].colours ?? {})
    .filter(([role, name]) => today[role] !== name)
    .map(([role, name]) => (role in today
      ? `\`colours.${role}\` ${today[role]} (${PALETTE.dark[today[role]]}) → **${name}** (${PALETTE.dark[name]})`
      : `\`colours.${role}\` new role: **${name}** (${PALETTE.dark[name]})`));
}
const roles = new Map();
for (const [i, id] of ids.entries()) roles.set(id, await roleChanges(id, i));
const looks = new Map();
for (const [i, id] of ids.entries()) looks.set(id, await paramChanges(id, i));
const revisedLook = (id) => revised[`look${ids.indexOf(id)}`];

const widened = (c) => c.range[0] < c.wasRange[0] || c.range[1] > c.wasRange[1];
const paramCell = (id) => [...(roles.get(id) ?? []), ...(looks.get(id) ?? []).map((c) => c.from === null ? `\`${c.path}\` new: **${fmt(c.to)}** (range ${fmt(c.range[0])}–${fmt(c.range[1])})` : `\`${c.path}\` ${fmt(c.from)} → **${fmt(c.to)}**${widened(c) ? ` (range ${fmt(c.wasRange[0])}–${fmt(c.wasRange[1])} → ${fmt(c.range[0])}–${fmt(c.range[1])})` : ''}`)];

// ---------- the shader moves, by asset code, in L3.5's terms ----------
const TERMS = { shimmer: 'face.shimmer', shimmerPx: 'face.shimmer (px)', hot: 'hotThreshold share' };
const bandText = (b, unit = '') => `band {emission ${b.emission}, speed ${b.speed}/s, period ${fmt(b.period)}${unit}, width ${b.width}}`;
const moveCell = (code) => {
  const cells = [];
  for (const [name, row] of Object.entries(revised.LINE_MOVES)) {
    if (row.code !== code) continue;
    const parts = Object.entries(row.move).map(([k, v]) => (k === 'band' ? bandText(v) : `${TERMS[k]} 0 → **${v}**`));
    cells.push(`line \`${name}\`: ${parts.join(', ')}`);
  }
  for (const [name, m] of Object.entries(revised.MATERIAL_MOVES)) {
    if (m.code !== code) continue;
    const parts = [];
    if (m.additive) parts.push('blending normal → **additive**, no depth write');
    if (m.shimmer) parts.push(`face.shimmer 0 → **${m.shimmer}**`);
    if (m.hot) parts.push(`hotThreshold share 0 → **${m.hot}**`);
    if (m.band) parts.push(bandText(m.band, ' rad'));
    cells.push(`\`${name}\`: ${parts.join(', ')}`);
  }
  if (code === 'L4.1') cells.push('grains: new `Points` (lit on the bloom layer, unlit off it), additive, no depth write, in place of the two glass passes; the same vertex and fragment form as L3.5\'s particles');
  if (['L2.2', 'L2.3', 'L3.1'].includes(code)) cells.push('grains: new `Points` in place of the voxel mesh\'s glass (the mesh is kept, not drawn), additive, no depth write, on the bloom layer as the tiles were');
  if (code === 'L2.3') cells.push('outline: grains along the last lit block\'s edges in place of the line (built, not drawn)');
  return cells;
};

/** The unlit crystal edge's luminance over the lit one's, from the revised look (colour × emission × alpha). */
function edgeRatio() {
  // the edges are the edge cohort's grains: a grain's light times the cohort's density per unit of edge
  const own = revisedLook('l4-cluster-cartouche'), P = own.params, G = P.grains, alpha = G.face.alpha.value + G.face.edge.value;
  const lin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  const lum = (hex) => [0.2126, 0.7152, 0.0722].reduce((s, w, k) => s + w * lin(parseInt(hex.slice(1 + 2 * k, 3 + 2 * k), 16) / 255), 0);
  const lit = lum(PALETTE.dark[own.colours.grainBright]) * G.face.emission.value * Math.min(1, alpha);
  const unlit = lum(PALETTE.dark[own.colours.grainBrightUnlit]) * G.unlit.emission.value * Math.min(1, alpha * G.unlit.alpha.value);
  return (unlit * G.unlitShare.value * P.size.lit.w.value / P.size.unlit.w.value) / lit;
}

/** The light scene's paper densities (the looks' new \`light\` branches). */
const GRAIN_DENSITY = [...new Set(['l3-authority-rings', 'l2-meander-border', 'l2-sigil-ring'].map((id) => revisedLook(id).params.grains.light.particleDensity.value))].join(', ');
const CRYSTAL_DENSITY = Object.fromEntries(Object.entries(revisedLook('l4-cluster-cartouche').params.grains.light).map(([k, v]) => [k, v.value]));

/** Per code: the primitive as drawn today, and the move. Where the brief's primitive differs from the code, the code's is given. */
const ROWS = {
  'L0.1': ['void sphere + ground grid (plane in the brief)', 'deeper black; the faint vignette is L9.2\'s'],
  'L0.4': ['voxel packet (line + head in the brief)', 'luminescence: white-hot head, longer additive tail'],
  'L1.3': ['platform disc + guide rings', 'luminescence lower and tighter, the void stays black'],
  'L1.4': ['its slot composes the L3.5 tier pyramids, which replaced the rim stacks', 'unchanged: the pyramids are a reference, and no rim stack is drawn for a vibrating outline to act on'],
  'L2.1': ['pick plates, lit only on hover', 'transparency: a lower hover light (the plate draws nothing at rest)'],
  'L2.2': ['glass voxel spoke tiles (line set in the brief); here light grains on the same tiles', 'the radials made of light grains, a REZ edge cohort round each tile (see below), dim and unlit except at the ring crossings; no hot step, which read as white dots along the spokes'],
  'L2.3': ['voxel dial blocks + outline line; here light grains on the same blocks + outline grains', 'the tier arcs made of light grains, the outline too, no line; edges beat on the pulse (see below)'],
  'L2.4': ['DOM chip', 'transparency: glass, 1 px luminous rim; type unchanged'],
  'L2.5': ['DOM chip', 'unchanged: not in the brief (its glass and rim are grounded numbers)'],
  'L3.1': ['glass voxel ring tiles; here light grains on the same tiles', 'the rings made of light grains (see below), a band travelling round each, like the pyramid band'],
  'L3.2': ['points', 'transparency: thinner, fainter, additive'],
  'L3.4': ['points', 'unchanged (reference)'],
  'L3.5': ['points (the tier pyramids, composed in L1.4\'s slot; no registry row)', 'unchanged (reference); its face.rate sets the shared pulse'],
  'L4.1': ['hull (back and front glass passes) + edge lines + glint line + pad lines + focus-ring line; here light grains on the same hull (edges and glint among them) + floor grains (pads and focus ring)', 'the hero: a REZ asset made of light grains alone, its edges, pads and focus ring included, one class with L3.4 and L3.5 (see below)'],
  'L4.2': ['bracket arc lines', 'removed from view (the owner\'s request, 2026-12-15: "remove the decorative 2d pink rectangles with the missing sides"): built, never drawn (src/overrides/assets/l4-constellation-arc/factory.ts)'],
  'L5.1': ['voxel star + outline line', 'luminescence: a hotter fill and outline core; the cross flare needs new geometry and is left out'],
  'L5.2': ['line glyph', 'luminescence: laser stroke'],
  'L5.3': ['the L4.1 factory given one tile (legend icon)', 'inherits L4.1\'s grains and edges; no number of its own changes'],
  'L5.4': ['legend icon: blocks + outlines', 'luminescence: laser stroke'],
  'L5.5': ['line glyph', 'luminescence: laser stroke'],
  'L6.1': ['star modifier: outline', 'emission by weight (heaviest star state: up)'],
  'L6.2': ['stem line', 'emission by weight (a step up)'],
  'L6.3': ['star modifier: fill', 'unchanged: the base weight the others are set against'],
  'L6.4': ['star modifier: fill', 'emission by weight (light: down)'],
  'L6.5': ['outline line', 'emission by weight (lightest: down)'],
  'L6.6': ['liveness ring', 'emission by weight (heaviest liveness: a deeper pulse)'],
  'L6.7': ['liveness ring', 'emission by weight (a step up)'],
  'L6.8': ['liveness ring', 'emission by weight (a step down)'],
  'L7.1': ['arc lines', 'luminescence plus a pulse travelling along the line'],
  'L7.2': ['beam lines', 'luminescence plus a stronger travelling pulse (its own)'],
  'L8.1': ['voxel bracket mesh (rings in the brief)', 'vibrating edges'],
  'L8.2': ['ring lines', 'vibrating edges'],
  'L8.3': ['DOM card', 'transparency: glass, 1 px luminous border; type unchanged'],
  'L8.4': ['DOM legend', 'transparency: glass, 1 px luminous border; type unchanged'],
  'L8.5': ['DOM keys', 'transparency: glass, 1 px luminous border; type unchanged'],
  'L8.6': ['DOM word + caption', 'transparency: the caption\'s glass, 1 px luminous border; type unchanged'],
  'L8.7': ['DOM hint (plain text)', 'unchanged: no panel to glaze'],
  'L8.8': ['DOM header', 'transparency: its 1 px line luminous'],
  'L9.1': ['pass', 'strength raised, threshold kept'],
  'L9.2': ['pass', 'a faint screen scanline and the vignette; the shared pulse (src/pulse.ts) beats with L3.5'],
  'L9.3': ['pass', 'unchanged'], 'L9.4': ['pass', 'unchanged'], 'L9.5': ['pass', 'unchanged'], 'L9.6': ['pass', 'unchanged'],
  'L9.7': ['pass', 'unchanged; now shown (the Light and Dark keys), and the grains follow it: multiply on paper'],
};

const order = [
  ...REGISTRY.map((r) => ({ code: r.code, id: r.id, removed: null })),
  ...REMOVED.map((r) => ({ code: r.code, id: r.id, removed: r.when })),
  { code: 'L3.5', id: 'l3-rez-bipyramid', removed: null },
];
const key = (code) => code.slice(1).split('.').map(Number);
order.sort((a, b) => key(a.code)[0] - key(b.code)[0] || key(a.code)[1] - key(b.code)[1]);

const missing = order.filter((r) => !r.removed && !ROWS[r.code]).map((r) => r.code);
if (missing.length) throw new Error(`no ROWS entry for ${missing.join(', ')}`);

const lines = order.map((r) => {
  if (r.removed) return `| ${r.code} | ${r.id} | removed (${r.removed}) | stays removed | n/a | n/a |`;
  const [primitive, move] = ROWS[r.code];
  const params = paramCell(r.id), moves = moveCell(r.code);
  const header = r.code === 'L8.8' ? ['`HEADER_NUMBERS.dark.rimAlpha` 0.45 → **0.9** (src/hud.css)'] : [];
  const all = [...params, ...moves, ...header];
  const where = r.code === 'L8.8' ? '`src/meta/theme.ts` (L8.8 has no look file)'
    : params.length ? `\`src/look/assets/${r.id}.ts\``
    : moves.length ? `\`src/look/assets/${r.id}.ts\` (L3.5's params, new to it)` : 'n/a';
  return `| ${r.code} | ${r.id} | ${primitive} | ${move} | ${all.join('<br>') || 'no change'} | ${where} |`;
});

const md = `# Holographic galaxy panel: what changes, per asset

Generated by \`node changes.mjs\` from the code. Every old value is today's look file in
\`.scratch/jarvis-network-panel-design/prototype/src/look/assets/\`. Every new value is either the
mock-up's revised look (\`src/overrides/look/assets/\`, made with \`revise()\`, which refuses a param that
today's look does not have) or a shader move (\`src/moves.ts\`). Values are the dark theme's. The light theme follows today's
L9.7 light-scene (see the last section).

How to read a value:

- **A look param** (\`path\` old → **new**) is a change to an existing param of that asset's look file,
  ready to move into \`src/look/assets/<id>.ts\`. Where the new value lies outside the param's range
  today, the range it needs is given.
- **A shader move** is named in L3.5's vocabulary (\`src/look/assets/l3-rez-bipyramid.ts\`), as the brief
  asks. \`face.shimmer\` is the depth of the brightness beat on the shared pulse, and its px form is the
  extra core width at the top of the beat. \`hotThreshold share\` is the share of a line's core pushed
  toward its hot step: the line's own colour lifted toward white, keeping its hue, as L3.5's crowded
  particles step from gold to a pale gold. \`band\` is a brighter stretch travelling along the line. Additive blending is L3.5's own
  \`fixed.blending\`. To move one into the prototype, give the asset's look file that L3.5 param with
  the value here, and give its factory the few shader lines in \`src/overrides/look/lines.ts\` (vector
  lines) or \`src/patch.ts\` (built-in materials).
- **The shared pulse** runs at ${fmt(revised.PULSE_HZ)} Hz, twice L3.5's \`face.rate\`: a sharp beat with a mean of
  zero, so every vibrating edge keeps its mean brightness. Under \`prefers-reduced-motion\` the beat is 0
  and the clock stops, so edges hold at their mean, nothing vibrates and no band travels.

Layout, positions, sizes, counts, orbit radii, labels, interaction and the asset inventory are unchanged,
except that L4.2's brackets are no longer drawn (the owner's request).
The registry's removed assets stay removed.

| Code | Asset | Primitive (as drawn today) | Move | Attribute: old → new | Look param lives in |
|---|---|---|---|---|---|
${lines.join('\n')}

## The hero crystal (L4.1, L5.3) in one place

The crystal is a complete REZ asset, one symbol class with the sphere (L3.4) and the pyramids (L3.5).
This goes beyond the brief's "no new geometry": at the owner's later request (2026-12-15, "Make the
crystal to reflect all the fundamental design attributes of the sphere and pyramid, turning it into a
complete, Rez Infinite-inspired asset"), the glass passes give way to light grains on the same hull.
The grains' numbers are a new look branch, \`grains\`, in L3.5's vocabulary (every row above marked new).

| Attribute | L3.4 sphere | L3.5 pyramid | L4.1 crystal, here |
|---|---|---|---|
| Made of light grains on a fixed hull, additive, no depth write | shell particles | facet particles | facet grains on MASTER_CRYSTAL (\`grains.count.facet\`) |
| Fresnel: brightest at grazing, so the body reads hollow | \`shell.alphaRim\` | \`face.fresnel\` | \`grains.face.fresnel\` |
| Edges made of crowded light, no line drawn | (none: a sphere) | the edge cohort, \`face.edge\` | the edge cohort alone: dense and tight on the real hull edges (\`grains.count.edge\`, \`grains.jitterEdge\`, \`grains.face.edge\`), fainter on the far side (\`edge.back\`); today's edge lines are gone |
| A faint interior fill | inner specks | \`inner\` | \`grains.inner\` |
| A seeded two-tone ramp, and a hot step where light crowds | teal to aqua, white when crowded | amber to gold, \`hotThreshold\` | deep to bright violet (\`colours.grainDeep\`, \`grainBright\`), hot step \`grains.hotThreshold\` in \`colours.grainHot\`, pale lavender, not white |
| Shimmer per grain | the pulse | \`face.shimmer\`, \`face.rate\` | \`grains.face.shimmer\`, \`grains.face.rate\`, and the edge cohort's beat on the shared pulse (\`grains.face.pulse\`) |
| A travelling band of light | (none) | \`band\` | \`grains.band\`, up the crystal |
| On the bloom layer | yes | yes | the lit crystal's grains |
| Hull fixed, all motion in the light | yes | yes | yes; under reduced motion no shimmer, beat or band |

- **No line in the crystal**: as in the pyramids, the edges emerge from the particles. The crystal draws
  no edge line and no glint line. Its edges are the edge cohort, and its glint is the cohort lighting up
  in a short run up one edge (\`glint.length\`, \`grains.glint.gain\`).
- **No line on the floor either**: the projector pads and the focus ring are rings of light grains
  (\`grains.floor\`), one floor object with today's radii, alphas and timing, in the crystal's ramp. They
  shimmer and beat on the shared pulse, and the focus ring's brightest seeds step to the pale lavender hot
  colour. They are not on the bloom layer, as today's pads were not. The asset draws no line at all.
- **The crystal's own, kept**: the master shape and its lit and unlit sizes, the glint's timing, the
  projector pad's and the focus ring's radii, alphas and timing, v7's unlit rest and every state.
- **Colour**: deeper and more purple, not pink (the owner's request, 2026-12-15). The ramp runs from
  crystal.tintUnlit (#3C14A8) to cyber.violet (#905CFF), and the pads and the focus ring take cyber.violet
  (dial.lit's magenta, #C455FF, before). The low shift at the rim (\`grains.chroma\`, 0.18, half what it was)
  runs from the L1.4 rim-glow cyan to dial.lit's violet-magenta, in place of rim-glow magenta's pink.
  Measured in the crystal close-up's reduced-motion cells, the brightest tenth of the lit crystal's
  pixels sit at a hue of about 257° at the panel's size (1×; about 280° before) and 238° at 4×, with a
  saturation of about 0.5 at 1× and 0.6 at 2× and 4×.
- **Lit and unlit**: the unlit crystal's grains are fewer (\`grains.unlitShare\`), dimmer
  (\`grains.unlit\`, emission 0.65, a little brighter than the 0.5 before at the owner's request), in its own deeper roles, off the bloom, with no hot step. The unlit edge's
  luminance is ${edgeRatio().toFixed(3)} of the lit edge's (a cohort grain's colour × emission × alpha,
  times the cohort's density per unit of edge; the rule allows a third at most).
- No white dots: the hot step is pale lavender, on only the brightest 6 % of seeds where light crowds.

## The authority rings, the radials and the tier arcs (L3.1, L2.2, L2.3) as grains

At the owner's request (2026-12-15, "make authority rings, the tier arcs and the radials particles too"),
the three voxel tile sets are drawn as light grains, as the crystal is. Each tile keeps today's place,
size, colour and bloom. Its glass box is no longer drawn. In its place:

- **An edge cohort round each tile's rim** (\`grains.count.edge\`, stratified so every side has light, σ
  \`grains.jitter\` across the rim) and **a faint fill** over its top (\`grains.count.fill\`), so a
  tile's edges emerge from the particles, with no line. Seen whole, each ring, spoke and arc is a
  glittering band of grains.
- **The tile's own colour on L3.5's ramp**, deep to bright by seed, with no hot step. Every
  grain shimmers at its own phase (\`grains.shimmer\`, \`grains.rate\`). Additive, no depth write.
- **States, unchanged**: the grains read the tile mesh's live colours and placements each frame, so a
  hovered or focused tier's arc lights as before, the dial's counts rebuild it as before, and the bloom
  source pass draws them in the colours the tiles fed it (\`bloomEmission\`, \`offBloomEmission\`).
- **L3.1**: a band of light travels round each ring (\`grains.band\`, the move L3.1 had before, now in the grains).
- **L2.3**: the last lit block's outline is grains along its edges (\`grainOutline\`), at the level the
  line had. The edge cohort beats with the shared pulse's shape (\`grains.pulse\`), but seldom: at its own
  \`grains.beatHz\` (0.4 Hz, a flash every 2.5 s, the owner's request of 2026-12-15) in place of the shared
  2.4 Hz. The dial draws no line.
- **Every grain ring is a derby volume** (the owner's request, 2026-12-15: "All pixel rings should be
  expanded into a Derby-like 3D shape from the current flat surface, while also decreasing the number of
  pixels"): the outer halo's band (L3.2) lifted into 3D. Each grain spreads across its ring as the halo
  spreads its specks (~normal, \`grains.volume.across\`) and rises off the floor under a dome, highest
  at the band's middle (\`grains.volume.up\`). That covers the authority rings and the dial, and the
  crystal's pads and focus ring (\`grains.floor.volume\`). Each tile now has 4 grains, not 11, and the
  floor rings less than half their grains, so a close view no longer saturates into glow.
- **L2.2**: no band, no beat and no volume. The spokes are radials, not rings, and stay flat and steady.
  Only the tiles at the ring crossings (spoke.hot, one in each authority band row) stay lit and glowing.
  The plain tiles between them are dim and unlit (the owner's request, 2026-12-15): \`grains.plain.alpha\`
  of the lit alpha, with no glow (\`grains.plain.bloom\` 0). The spoke factory is today's, wrapped to mark
  which tiles cross a ring (\`src/overrides/assets/l2-meander-border/factory.ts\`).
- Under reduced motion, no shimmer, beat or band.

## The light theme (L9.7)

At the owner's request (2026-12-15, "apply the light mode switch"; the light theme in full) the page's
Light | Dark keys are shown again, and the brief's "dark mode only" no longer holds. No new colour is
made. Today's L9.7 light-scene is approved, so on a light page the scene, its grid and the HUD turn to
paper and every role takes its light palette value (the deeper violets: \`cyberViolet\` #49029A,
\`crystalTintUnlit\` #5302C4, \`crystalEdgeUnlitVivid\` #5917D5, \`dialLit\` #6C0198). What adds light on
the void multiplies the paper toward its colour instead (\`look/blend.ts\` \`sceneBlend\`), so crowded
grains deepen rather than whiten.

- **The grains follow the scene theme**: the crystal's grains, pads and focus ring (in its \`setTheme\`),
  the authority rings, the radials, the dial and its outline (\`src/scene-paint.ts\`, repainted when the
  panel changes the scene theme), and the L3.2 specks and L0.4 packet (their additive move).
- **How densely they stain the paper**: a new \`light\` branch, as L3.5's \`light.particleDensity\`: the
  rings, the radials and the dial ${GRAIN_DENSITY}; the crystal lit ${CRYSTAL_DENSITY.lit}, unlit
  ${CRYSTAL_DENSITY.unlit}, floor ${CRYSTAL_DENSITY.floor}. The unlit crystal stays the fainter.
- \`crystal.html#theme=light\` shows the close-ups on paper. \`capture.mjs\` takes
  \`mock-rest-1440-light.png\`, \`page-focus-1440-light.png\` and \`crystal-light.png\`, and checks that the keys
  show and that switching repaints every grain (multiply on paper, additive on the void).
`;

writeFileSync(path.join(here, 'changes.md'), md);
console.log(`wrote changes.md: ${lines.length} assets, ${[...looks.values()].reduce((n, l) => n + l.length, 0)} look params changed`);
