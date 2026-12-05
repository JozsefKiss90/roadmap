/**
 * The look's shared GLSL chunks (src/look/glsl.ts, spec D6 to D8) compile, and return what they say.
 * Offline, in Playwright, with no build: an empty page, a WebGL2 context, the chunks as strings.
 *
 *   1. Each chunk compiles alone (it carries what it needs), and every chunk at once, twice over,
 *      compiles too (the include guards hold). The info logs are printed.
 *   2. One fragment shader that calls every function of every chunk compiles and links.
 *   3. That program is drawn into an RGBA8 target and read back: measured values, never a picture.
 *      - the line: its coverage across the line sums to core + feather pixels, whatever the field's scale;
 *      - Fresnel: the analytic value, for unnormalised vectors and for a back face;
 *      - the facet edge: the same width in pixels on a large and a small triangle, and a raised
 *        component hides its edge;
 *      - the curves: a tilted great-circle arc and an offset arc lie where the geometry says, at
 *        the stated width; a meridian passes through its convergence point, bent or not;
 *      - the hash: bit for bit the TypeScript hashU and hashOf.
 *
 * Usage, from the prototype folder: node scripts/check-glsl-21.mjs
 */
import { GLSL, hashOf, hashU, lookGlsl } from '../src/look/glsl.ts';
import { launchBrowser } from './page.mjs';

const W = 256, H = 128;
const FOV_TAN = Math.tan((40 * Math.PI) / 360);
const TILT = (18 * Math.PI) / 180;
const SEED = 20261204;

const VERTEX = `#version 300 es
in vec2 aPosition;
in vec3 aBary;
uniform float uScale;
out vec3 vBary;
void main() {
  vBary = aBary;
  gl_Position = vec4(aPosition * uScale, 0.0, 1.0);
}`;

/** Every function of every chunk, behind a mode switch. */
const FRAGMENT = `#version 300 es
precision highp float;
precision highp int;
${lookGlsl}
uniform int uMode;
uniform vec2 uSize;
uniform float uA;
uniform float uB;
uniform float uC;
uniform float uD;
uniform vec3 uHide;
uniform highp uint uSeed;
in vec3 vBary;
out vec4 o;

vec3 viewDirection() {
  vec2 ndc = (gl_FragCoord.xy - 0.5 * uSize) / (0.5 * uSize.y);
  return normalize(vec3(ndc * ${FOV_TAN.toFixed(8)}, -1.0));
}
vec4 bytes(highp uint h) {
  return vec4(float((h >> 24u) & 255u), float((h >> 16u) & 255u), float((h >> 8u) & 255u), float(h & 255u)) / 255.0;
}
void main() {
  vec2 px = gl_FragCoord.xy;
  if (uMode == 0) {
    // a vertical line through the pixel centre at uC, as the zero of a field scaled by uD
    float f = (px.x - uC) * uD;
    o = vec4(lookLine(f, uA, uB), lookLinePx(abs(px.x - uC), uA, uB), min(lookPx(f), 255.0) / 255.0, 1.0);
  } else if (uMode == 1) {
    // Fresnel across a quarter turn, with vectors that are not unit, and for a back face
    float t = px.x / uSize.x * 1.5707963267948966;
    vec3 v = vec3(sin(t), 0.0, cos(t));
    o = vec4(lookFresnel(vec3(0.0, 0.0, 2.0), 3.0 * v, uA), lookFresnel(vec3(0.0, 0.0, -1.0), v, uA), 0.0, 1.0);
  } else if (uMode == 2) {
    o = vec4(lookFacetEdge(vBary + uHide, uA, uB), 0.0, 0.0, 1.0);
  } else if (uMode == 3) {
    // a great-circle arc (r) and an arc at sine-latitude uC (g) about a pole tilted toward azimuth 0
    vec3 d = viewDirection();
    vec3 pole = lookTiltedPole(${TILT.toFixed(8)}, 0.0);
    o = vec4(lookLinePx(lookArcPx(d, pole, 0.0), uA, uB), lookLinePx(lookArcPx(d, pole, uC), uA, uB), 0.0, 1.0);
  } else if (uMode == 4) {
    // meridians through the point at azimuth 0, elevation -0.2: upright (r), turned by uC and bent by uD (g)
    vec3 d = viewDirection();
    vec3 point = lookDirection(0.0, -0.2);
    o = vec4(lookLinePx(lookMeridianPx(d, point, 0.0, 0.0), uA, uB), lookLinePx(lookMeridianPx(d, point, uC, uD), uA, uB), 0.0, 1.0);
  } else if (uMode == 5) {
    o = bytes(lookHashU(uint(px.x) + 256u * uint(px.y)));
  } else {
    o = bytes(uint(lookHash(uint(px.x), uSeed) * 16777216.0));
  }
}`;

/** Runs in the page: compiles, links, draws each mode and reads the pixels back. */
function inPage({ vertex, fragment, chunks, W, H }) {
  const canvas = document.createElement('canvas');
  const gl = canvas.getContext('webgl2', { antialias: false });
  if (!gl) return { webgl2: false };
  const compile = (type, source) => {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    return { shader, ok: !!gl.getShaderParameter(shader, gl.COMPILE_STATUS), log: (gl.getShaderInfoLog(shader) ?? '').trim() };
  };
  const alone = Object.entries(chunks).map(([name, chunk]) => {
    const { ok, log } = compile(gl.FRAGMENT_SHADER, `#version 300 es\nprecision highp float;\nprecision highp int;\n${chunk}\n${chunk}\nout vec4 o;\nvoid main() { o = vec4(0.0); }`);
    return { name, ok, log };
  });
  const vs = compile(gl.VERTEX_SHADER, vertex), fs = compile(gl.FRAGMENT_SHADER, fragment);
  const program = gl.createProgram();
  gl.attachShader(program, vs.shader);
  gl.attachShader(program, fs.shader);
  gl.bindAttribLocation(program, 0, 'aPosition');
  gl.bindAttribLocation(program, 1, 'aBary');
  gl.linkProgram(program);
  const linked = !!gl.getProgramParameter(program, gl.LINK_STATUS);
  const out = {
    webgl2: true, version: gl.getParameter(gl.VERSION), glsl: gl.getParameter(gl.SHADING_LANGUAGE_VERSION), alone,
    vertex: { ok: vs.ok, log: vs.log }, fragment: { ok: fs.ok, log: fs.log }, linked, linkLog: (gl.getProgramInfoLog(program) ?? '').trim(), modes: {},
  };
  if (!linked) return out;

  const target = gl.createFramebuffer();
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, W, H);
  gl.bindFramebuffer(gl.FRAMEBUFFER, target);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
  gl.viewport(0, 0, W, H);
  gl.useProgram(program);
  // a right triangle: at scale 1 its legs run along the left and bottom sides of clip space and it covers the whole view
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, 0, 0, 3, -1, 0, 1, 0, -1, 3, 0, 0, 1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 20, 0);
  gl.enableVertexAttribArray(1);
  gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 20, 8);
  const u = (name) => gl.getUniformLocation(program, name);
  gl.uniform2f(u('uSize'), W, H);
  const draw = (name, mode, { a = 0, b = 0, c = 0, d = 0, scale = 1, hide = [0, 0, 0], seed = 0 }) => {
    gl.uniform1i(u('uMode'), mode);
    gl.uniform1f(u('uA'), a);
    gl.uniform1f(u('uB'), b);
    gl.uniform1f(u('uC'), c);
    gl.uniform1f(u('uD'), d);
    gl.uniform1f(u('uScale'), scale);
    gl.uniform3f(u('uHide'), hide[0], hide[1], hide[2]);
    gl.uniform1ui(u('uSeed'), seed);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    const pixels = new Uint8Array(W * H * 4);
    gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
    out.modes[name] = Array.from(pixels);
  };
  return { out, draw: null, run(list) { for (const [name, mode, params] of list) draw(name, mode, params); return { ...out, error: gl.getError() }; } };
}

let failed = 0;
const verdict = (ok, what) => {
  if (!ok) failed += 1;
  console.log(`  ${ok ? 'PASS' : 'FAIL'}  ${what}`);
};
const fixed = (n, digits = 3) => n.toFixed(digits);

const DRAWS = [
  ['line', 0, { a: 3, b: 1, c: 128.5, d: 7.3 }],
  ['lineFine', 0, { a: 1, b: 1.5, c: 128.5, d: 0.004 }],
  ['fresnel', 1, { a: 2.5 }],
  ['facetLarge', 2, { a: 2, b: 1, scale: 0.5 }],
  ['facetSmall', 2, { a: 2, b: 1, scale: 0.25 }],
  ['facetHidden', 2, { a: 2, b: 1, scale: 0.5, hide: [0, 1, 0] }],
  ['arcs', 3, { a: 2, b: 1.5, c: 0.12 }],
  ['meridians', 4, { a: 2, b: 1.5, c: 0.6, d: 0.35 }],
  ['hashU', 5, {}],
  ['hash', 6, { seed: SEED }],
];

const browser = await launchBrowser();
let seen;
try {
  const context = await browser.newContext({ offline: true, viewport: { width: 400, height: 300 } });
  const page = await context.newPage();
  await page.setContent('<!doctype html><title>look GLSL</title>');
  seen = await page.evaluate(
    ({ source, args, draws }) => {
      // eslint-disable-next-line no-new-func
      const made = new Function(`return (${source})`)()(args);
      return made.run ? made.run(draws) : made;
    },
    { source: inPage.toString(), args: { vertex: VERTEX, fragment: FRAGMENT, chunks: GLSL, W, H }, draws: DRAWS },
  );
} finally {
  await browser.close();
}

console.log('The look\'s GLSL chunks (src/look/glsl.ts)');
if (!seen.webgl2) {
  console.log('  FAIL  the browser gave no WebGL2 context');
  process.exit(1);
}
console.log(`  ${seen.version}; ${seen.glsl}`);

console.log('Compiling');
for (const each of seen.alone) verdict(each.ok, `the chunk "${each.name}" compiles alone, included twice; info log: ${each.log || '(empty)'}`);
verdict(seen.vertex.ok, `the vertex shader compiles; info log: ${seen.vertex.log || '(empty)'}`);
verdict(seen.fragment.ok, `the fragment shader that calls every function of every chunk compiles; info log: ${seen.fragment.log || '(empty)'}`);
verdict(seen.linked, `the program links; info log: ${seen.linkLog || '(empty)'}`);
const used = ['lookPx', 'lookLinePx', 'lookLine', 'lookFresnel', 'lookFacetEdge', 'lookDirection', 'lookTiltedPole', 'lookArcPx', 'lookMeridianPx', 'lookHashU', 'lookHash'];
const defined = [...lookGlsl.matchAll(/^\s*(?:highp\s+)?(?:float|vec3|uint)\s+(look\w+)\s*\(/gm)].map((match) => match[1]);
const main = FRAGMENT.slice(FRAGMENT.indexOf('uniform int uMode'));
const uncalled = [...new Set(defined)].filter((name) => !main.includes(`${name}(`));
verdict(uncalled.length === 0 && used.every((name) => defined.includes(name)), `the shader calls every function the chunks define (${[...new Set(defined)].join(', ')})${uncalled.length ? `; not called: ${uncalled.join(', ')}` : ''}`);
verdict(!/\b(for|while|do)\s*[({]|texture\w*\s*\(|texelFetch\s*\(|sampler/.test(lookGlsl), 'no chunk loops, and none reads a texture');

if (seen.linked) {
  verdict(seen.error === 0, `drawing every mode left no GL error (${seen.error})`);
  const at = (name, x, y, channel = 0) => seen.modes[name][(y * W + x) * 4 + channel] / 255;
  const row = (name, y, channel = 0) => Array.from({ length: W }, (_, x) => at(name, x, y, channel));
  const column = (name, x, channel = 0) => Array.from({ length: H }, (_, y) => at(name, x, y, channel));
  const sum = (values) => values.reduce((total, value) => total + value, 0);
  const full = (values) => values.filter((value) => value > 0.99).length;
  /** The coverage-weighted centre of a run of values, in pixel coordinates (a pixel's centre is its index + 0.5). */
  const centre = (values) => sum(values.map((value, i) => value * (i + 0.5))) / sum(values);

  console.log('The line (lookPx, lookLinePx, lookLine)');
  {
    const byField = row('line', 40, 0), byPixels = row('line', 40, 1);
    verdict(Math.abs(sum(byField) - 4) < 0.05 && full(byField) === 3, `a 3 px core with a 1 px feather covers 3 whole pixels and sums to core + feather: ${fixed(sum(byField))} px (4), ${full(byField)} whole`);
    verdict(byField.every((value, x) => Math.abs(value - byPixels[x]) <= 1 / 255), 'the field form and the pixel form agree, with the field scaled by 7.3: the width does not follow the field\'s scale');
    verdict(Math.abs(centre(byField) - 128.5) < 0.01, `the line is centred on its zero: ${fixed(centre(byField))} (128.5)`);
    const distance = row('line', 40, 2).map((value) => value * 255);
    verdict([126, 128, 131, 140].every((x) => Math.abs(distance[x] - Math.abs(x + 0.5 - 128.5)) < 0.51), `lookPx is the distance in pixels: ${[126, 128, 131, 140].map((x) => `${fixed(distance[x], 0)} at ${x}`).join(', ')}`);
    const fine = row('lineFine', 40, 0);
    verdict(Math.abs(sum(fine) - 2.5) < 0.05 && full(fine) === 1, `a 1 px core with a 1.5 px feather (the D8 wireframe line), field scaled by 0.004: ${fixed(sum(fine))} px (2.5), ${full(fine)} whole`);
  }

  console.log('Fresnel (lookFresnel)');
  {
    let worst = 0, worstBack = 0;
    for (let x = 0; x < W; x += 1) {
      const t = ((x + 0.5) / W) * (Math.PI / 2);
      const expected = (1 - Math.cos(t)) ** 2.5;
      worst = Math.max(worst, Math.abs(at('fresnel', x, 10, 0) - expected));
      worstBack = Math.max(worstBack, Math.abs(at('fresnel', x, 10, 1) - expected));
    }
    verdict(worst <= 1.5 / 255, `(1 − |n·v|)^2.5 across a quarter turn, with vectors that are not unit: the largest error is ${fixed(worst * 255, 2)} of 255`);
    verdict(worstBack <= 1.5 / 255, `a back face gives the same term: the largest error is ${fixed(worstBack * 255, 2)} of 255`);
    verdict(at('fresnel', 0, 10) < 0.01 && at('fresnel', W - 1, 10) > 0.95, `0 facing the eye, 1 edge-on: ${fixed(at('fresnel', 0, 10))} and ${fixed(at('fresnel', W - 1, 10))}`);
  }

  console.log('The facet edge (lookFacetEdge)');
  {
    // the row a quarter of the way up each triangle's left leg; the leg stands on a pixel boundary
    const inward = (name, scale) => {
      const y = Math.round(H / 2 - scale * H / 2 + scale * H * 0.25);
      const left = Math.round((W / 2) * (1 - scale));
      return { y, left, values: row(name, y, 0).slice(left, left + 12) };
    };
    const large = inward('facetLarge', 0.5), small = inward('facetSmall', 0.25), hidden = inward('facetHidden', 0.5);
    verdict(Math.abs(sum(large.values) - 1.5) < 0.1, `on a triangle half the view wide, a 2 px edge with a 1 px feather covers ${fixed(sum(large.values))} px inside the facet (half the core + half the feather: 1.5)`);
    verdict(Math.abs(sum(small.values) - sum(large.values)) < 0.1, `on a triangle half that size the edge is as wide: ${fixed(sum(small.values))} px against ${fixed(sum(large.values))} px (a constant screen-space width, spec D7)`);
    verdict(sum(hidden.values) === 0, `an edge whose component is raised by 1 is not drawn: ${fixed(sum(hidden.values))} px`);
    const deep = at('facetLarge', large.left + 20, large.y);
    verdict(deep === 0, `the facet's inside is clear of the edge: ${deep}`);
  }

  console.log('The curves (lookDirection, lookTiltedPole, lookArcPx, lookMeridianPx)');
  {
    const rowOf = (ndcY) => H / 2 + (ndcY / FOV_TAN) * (H / 2);
    // the pole leans 18 degrees toward -z: the great circle is the level line y = -tan(18 degrees) in view space
    const great = rowOf(-Math.tan(TILT));
    for (const x of [20, 128, 236]) {
      const values = column('arcs', x, 0);
      verdict(Math.abs(centre(values) - great) < 0.5 && Math.abs(sum(values) - 3.5) < 0.2, `the great-circle arc at column ${x}: row ${fixed(centre(values), 2)} (${fixed(great, 2)} by geometry), ${fixed(sum(values), 2)} px across (core 2 + feather 1.5)`);
    }
    // the arc at sine-latitude 0.12 about the same pole: where dot(d, pole) = 0.12 on each column
    for (const x of [20, 128, 236]) {
      const vx = ((x + 0.5 - W / 2) / (H / 2)) * FOV_TAN;
      let lo = -Math.tan(TILT), hi = 1;
      for (let i = 0; i < 60; i += 1) {
        const mid = (lo + hi) / 2;
        if ((mid * Math.cos(TILT) + Math.sin(TILT)) / Math.hypot(vx, mid, 1) < 0.12) lo = mid; else hi = mid;
      }
      const expected = rowOf(lo), values = column('arcs', x, 1);
      verdict(Math.abs(centre(values) - expected) < 0.5 && sum(values) > 3.3 && sum(values) < 4.2, `the arc at sine-latitude 0.12 at column ${x}: row ${fixed(centre(values), 2)} (${fixed(expected, 2)} by geometry), ${fixed(sum(values), 2)} px down the column`);
    }
    const pointRow = rowOf(-Math.tan(0.2));
    const py = Math.floor(pointRow), pxl = W / 2;
    const upright = row('meridians', 30, 0);
    verdict(Math.abs(centre(upright) - W / 2) < 0.05 && Math.abs(sum(upright) - 3.5) < 0.2, `the upright meridian is the vertical through the convergence point: column ${fixed(centre(upright), 2)} (${W / 2}), ${fixed(sum(upright), 2)} px across`);
    const through = Math.max(at('meridians', pxl - 1, py, 1), at('meridians', pxl, py, 1));
    verdict(through > 0.99, `a meridian turned by 0.6 rad and bent by 0.35 still passes through the convergence point (row ${fixed(pointRow, 1)}): coverage ${fixed(through)} there`);
    const high = centre(row('meridians', H - 8, 1)), low = centre(row('meridians', 8, 1));
    verdict(Number.isFinite(high) && Number.isFinite(low) && Math.abs(high - low) > 10 && Math.abs(high - W / 2) > 3, `and it leans away from the upright one: column ${fixed(low, 1)} near the bottom, ${fixed(high, 1)} near the top`);
  }

  console.log('The seeded hash (lookHashU, lookHash)');
  {
    const word = (name, x, y) => {
      const i = (y * W + x) * 4, m = seen.modes[name];
      return ((m[i] << 24) | (m[i + 1] << 16) | (m[i + 2] << 8) | m[i + 3]) >>> 0;
    };
    let wrong = 0;
    for (let y = 0; y < H; y += 1) for (let x = 0; x < W; x += 1) if (word('hashU', x, y) !== hashU(x + 256 * y)) wrong += 1;
    verdict(wrong === 0, `lookHashU gives the 32 bits of hashU in TypeScript for ${W * H} inputs (${wrong} differ)`);
    let wrongFloat = 0;
    for (let x = 0; x < W; x += 1) if (word('hash', x, 0) !== Math.round(hashOf(x, SEED) * 16777216)) wrongFloat += 1;
    verdict(wrongFloat === 0, `lookHash(n, ${SEED}) is hashOf(n, ${SEED}) to all 24 bits for n = 0 to ${W - 1} (${wrongFloat} differ)`);
    const values = Array.from({ length: W }, (_, x) => hashOf(x, SEED));
    const mean = sum(values) / W;
    verdict(values.every((value) => value >= 0 && value < 1) && new Set(values).size === W && Math.abs(mean - 0.5) < 0.06, `the values lie in 0 to 1, all different, mean ${fixed(mean)}`);
  }
}

console.log(failed ? `\n${failed} check(s) failed` : '\nall checks passed');
process.exit(failed ? 1 : 0);
