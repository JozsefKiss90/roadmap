// Evaluator body: compile.mjs injects trusted `input` before this module on stdin.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const src = (file) => pathToFileURL(resolve(input.p, 'src', file)).href;
const candidate = 'assets/l3-rez-bipyramid';
const { bipyramidParticles } = await import(src(`${candidate}/bipyramid.ts`));
const A = .245, H = .445, eps = 2e-6, bEps = 2e-5;
const attributes = ['positions', 'normals', 'scale', 'seed', 'kind', 'edge', 'face', 'lane'];
const intervals = [[-1.40, -.94], [-.78, -.20], [-.05, .47], [.65, 1.40]];
const lanesY = [-.050, -.025, 0, .025, .050];
const lanesZ = [-.44, -.22, 0, .22, .44];
const dot = (a, b) => a.reduce((sum, component, i) => sum + component * b[i], 0);

function verifyGeometry(seed) {
  const data = bipyramidParticles(seed, A, H);
  for (const name of attributes) {
    const array = data[name];
    assert.ok(array instanceof Float32Array, name);
    assert.equal(array.length, name === 'positions' || name === 'normals' ? 19200 : 6400, name);
    assert.ok(array.every(Number.isFinite), name);
  }
  const faces = Array.from({ length: 8 }, () => ({ count: 0, edge: 0, axial: 0, mean: [0, 0, 0], key: null }));
  const lanes = Array.from({ length: 5 }, () => [0, 0]);
  const intervalCounts = Array.from({ length: 5 }, () => [0, 0, 0, 0]);
  const population = Array(4).fill(0);
  for (let i = 0; i < 6400; i++) {
    const kind = i < 4800 ? 0 : i < 5440 ? 1 : i < 6160 ? 2 : 3;
    assert.equal(data.kind[i], kind, `population ordering ${i}`);
    population[kind]++;
    assert.ok(data.scale[i] >= .5 - eps && data.scale[i] <= 1.5 + eps);
    assert.ok(data.seed[i] >= 0 && data.seed[i] < 1);
    const xyz = [...data.positions.subarray(i * 3, i * 3 + 3)];
    const n = [...data.normals.subarray(i * 3, i * 3 + 3)];
    const [x, y, z] = xyz;
    if (kind === 0) {
      const face = faces[data.face[i]];
      assert.ok(face, 'valid integer face');
      assert.equal(data.lane[i], -1);
      const signY = data.face[i] < 4 ? 1 : -1;
      const axis = Math.abs(n[0]) > Math.abs(n[2]) ? 0 : 2;
      const sign = Math.sign(n[axis]);
      const raw = [0, signY / H, 0];
      raw[axis] = sign / A;
      const length = Math.hypot(...raw);
      const expected = raw.map((v) => v / length);
      assert.ok(Math.hypot(...n.map((v, j) => v - expected[j])) < bEps, 'outward unit normal');
      const key = `${axis}:${sign}`;
      face.key ??= key;
      assert.equal(face.key, key, 'stable face orientation');
      const delta = dot(xyz, expected) - 1 / length;
      assert.ok(Math.abs(delta) <= .0225 * A + eps, 'clamped signed jitter');
      const onFace = xyz.map((v, j) => v - delta * expected[j]);
      const apex = signY * onFace[1] / H;
      const onEdge = onFace[2 - axis] / A;
      const weights = [apex, (1 - apex + onEdge) / 2, (1 - apex - onEdge) / 2];
      const min = Math.min(...weights);
      assert.ok(min >= -bEps && Math.max(...weights) <= 1 + bEps, 'projected barycentrics');
      const t = Math.max(0, Math.min(1, min / .1));
      assert.ok(Math.abs(data.edge[i] - (1 - t * t * (3 - 2 * t))) < .001, 'edge weight');
      face.count++;
      face.axial += delta;
      if (min <= .045) face.edge++;
      else weights.forEach((v, j) => { face.mean[j] += v; });
      continue;
    }
    assert.equal(data.face[i], -1);
    assert.equal(data.edge[i], 0);
    assert.ok(n.every((v) => v === 0));
    if (kind === 1) {
      assert.equal(data.lane[i], -1);
      assert.ok(Math.max(Math.abs(x), Math.abs(z)) / A + Math.abs(y) / H <= .88 + bEps, 'scaled hull containment');
      continue;
    }
    const lane = data.lane[i];
    assert.ok(lanes[lane], 'valid integer lane');
    assert.ok(Math.abs(y / H - lanesY[lane]) <= .008 + bEps);
    assert.ok(Math.abs(z / A - lanesZ[lane]) <= .03 + bEps);
    const interval = intervals.findIndex(([lo, hi]) => x / A >= lo - bEps && x / A <= hi + bEps);
    assert.ok(interval >= 0, 'no band particles in gaps');
    intervalCounts[lane][interval]++;
    lanes[lane][kind - 2]++;
  }
  assert.deepEqual(population, [4800, 640, 720, 240]);
  assert.deepEqual(lanes, Array.from({ length: 5 }, () => [144, 48]));
  const bandLength = intervals.reduce((sum, [lo, hi]) => sum + hi - lo, 0);
  for (const counts of intervalCounts) {
    counts.forEach((n, i) => assert.ok(Math.abs(n / 192 - (intervals[i][1] - intervals[i][0]) / bandLength) < .12,
      'lane samples span the length-weighted intervals'));
  }
  assert.equal(new Set(faces.slice(0, 4).map((face) => face.key)).size, 4);
  for (const [i, face] of faces.entries()) {
    assert.equal(face.count, 600);
    assert.equal(face.key, faces[(i + 4) % 8].key, 'mirrored facet');
    assert.ok(Math.abs(face.axial / face.count) < .003 * A, 'jitter centred');
    assert.ok(face.edge / face.count >= .33 && face.edge / face.count <= .47, 'excess edge density');
    assert.ok(face.mean.every((v) => Math.abs(v / (face.count - face.edge) - 1 / 3) < .05), 'facet-area coverage');
  }
  return data;
}

const positions = verifyGeometry('rez-independent');
const repeat = bipyramidParticles('rez-independent', A, H);
for (const name of attributes) assert.deepEqual(positions[name], repeat[name], `${name} deterministic`);
assert.notDeepEqual(positions.positions, verifyGeometry('rez-independent-alt').positions, 'different seeds differ');
console.log('PASS geometry: counts, plane normals, barycentrics, edges, containment, bands and seeds');

if (input.stage !== '02') {
  const { meta } = await import(src(`${candidate}/meta.ts`));
  const { look } = await import(src('look/index.ts'));
  const { checkHandle, disposables, motionSignature } = await import(src('contract.ts'));
  const { isSceneMultiply } = await import(src('look/blend.ts'));
  const { CENTRE_RADIUS_WORLD } = await import(src('layout/index.ts'));
  const { createRezBipyramid } = await import(src(`${candidate}/factory.ts`));
  assert.deepEqual([meta.id, meta.version, meta.status, meta.approvedVersion, meta.animated, meta.budget.calls],
    ['l3-rez-bipyramid', 'v1', 'in review', null, true, 1]);
  assert.equal(meta.factory, createRezBipyramid);

  const paletteKeys = ['rezBipyramidAmber', 'rezBipyramidGold', 'rezBipyramidHot'];
  const { PALETTE_GROUPS } = await import(src('look/palette.ts'));
  assert.deepEqual(PALETTE_GROUPS.at(-3), { title: 'REZ luminous bipyramid', names: paletteKeys });
  for (const theme of ['dark', 'light']) {
    for (const key of paletteKeys) {
      assert.match(look.palette[theme][key], /^#[\da-f]{6}$/i);
      assert.equal(PALETTE_GROUPS.flatMap((group) => group.names).filter((name) => name === key).length, 1);
    }
  }
  const palette = readFileSync(resolve(input.p, 'src/look/palette.ts'), 'utf8');
  const paletteLines = (text) => text.split('\n').filter((line) => /rezBipyramid/i.test(line));
  if (input.stage === '03') {
    const stripAdditions = (text) => text.split('\n').filter((line) => !/rezBipyramid/i.test(line)).join('\n');
    assert.equal(stripAdditions(palette), input.paletteBefore, 'only dedicated target palette lines may be added');
    assert.ok(paletteLines(palette).every((line) => !/(sphere|tierGold|kindTool)/.test(line)), 'target entries are independent');
  }
  if (input.stage === '04') {
    const hideValues = (text) => text.replace(/(rezBipyramid(?:Amber|Gold|Hot):\s*['"])#[\da-f]{6}/gi, '$1#VALUE');
    assert.equal(hideValues(palette), hideValues(input.paletteBefore), 'only target hex values may change');
  }
  const handle = meta.factory({ ...meta.props, theme: 'dark' }, look);
  assert.deepEqual(checkHandle(handle), []);
  assert.equal(handle.pick?.length ?? 0, 0);
  const drawables = [], mounts = [];
  handle.group.traverse((object) => {
    if (object.isPoints || object.isMesh || object.isLine || object.isSprite) drawables.push(object);
    if (object.name === 'galaxy-centre-mount') mounts.push(object);
    assert.doesNotMatch(object.name, /reticle/i);
  });
  assert.equal(mounts.length, 1);
  const [mount] = mounts;
  assert.equal(mount.children.length, 0);
  assert.equal(mount.userData.reservedRadius, CENTRE_RADIUS_WORLD);
  assert.equal(drawables.length, 1);
  const [points] = drawables;
  assert.ok(points.isPoints && points.material.isShaderMaterial);
  assert.equal(handle.group.name, 'l3-rez-bipyramid');
  assert.equal(points.name, 'rez-bipyramid:particles');
  assert.notEqual(points.parent, mount);
  handle.group.updateMatrixWorld(true);
  const translation = (object) => object.matrixWorld.elements.slice(12, 15);
  assert.ok(translation(mount).every((v) => v === 0));
  const [offsetX, offsetY, offsetZ] = translation(points);
  assert.ok(Math.abs(offsetY - .20) <= eps);
  assert.ok(points.layers.isEnabled(look.layers.base) && points.layers.isEnabled(look.layers.bloom));
  const attrs = Object.fromEntries(['position', 'aNormal', 'aScale', 'aSeed', 'aKind', 'aEdge'].map((name) => {
    const attribute = points.geometry.getAttribute(name);
    assert.equal(attribute.itemSize, name === 'position' || name === 'aNormal' ? 3 : 1, name);
    assert.equal(attribute.count, 6400, name);
    assert.ok(attribute.array.every(Number.isFinite), name);
    return [name, attribute.array.slice()];
  }));
  const defaultData = verifyGeometry('rez-bipyramid');
  for (const [attribute, key] of Object.entries({
    position: 'positions', aNormal: 'normals', aScale: 'scale', aSeed: 'seed', aKind: 'kind', aEdge: 'edge',
  })) assert.deepEqual(attrs[attribute], defaultData[key], `${attribute} uses the deterministic sampler`);
  const bounds = points.geometry.boundingSphere;
  assert.ok(bounds && Number.isFinite(bounds.radius) && bounds.radius > 0);
  for (let i = 0; i < attrs.position.length; i += 3) {
    const x = attrs.position[i], y = attrs.position[i + 1], z = attrs.position[i + 2];
    assert.ok(Math.hypot(x - bounds.center.x, y - bounds.center.y, z - bounds.center.z) <= bounds.radius + eps);
    assert.ok(Math.hypot(x + offsetX, z + offsetZ) < CENTRE_RADIUS_WORLD);
  }
  const material = points.material;
  assert.ok(material.transparent && material.depthTest && !material.depthWrite && !material.toneMapped);
  const additive = material.blending;
  assert.equal(additive, 2, 'Three AdditiveBlending');
  handle.setTheme('light');
  assert.ok(isSceneMultiply(material));
  handle.setTheme('dark');
  assert.equal(material.blending, additive);
  const update = (reduced, tier) => handle.update(1 / 30, { reduced, tier });
  const signature = () => motionSignature(handle.group);
  update(true, 'high');
  const atRest = signature();
  for (let i = 0; i < 30; i++) update(true, 'high');
  assert.equal(signature(), atRest);
  update(true, 'low');
  assert.notEqual(signature(), atRest, 'tier affects the particle batch');
  update(true, 'high');
  assert.equal(signature(), atRest);
  for (let i = 0; i < 30; i++) update(false, 'high');
  assert.notEqual(signature(), atRest);
  update(true, 'high');
  const frozen = signature();
  for (let i = 0; i < 30; i++) update(true, 'high');
  assert.equal(signature(), frozen);
  for (const [name, array] of Object.entries(attrs)) assert.deepEqual(points.geometry.getAttribute(name).array, array);
  assert.equal(handle.group.userData.probe()?.look.facts.shape, 'particle bipyramid');
  const resources = disposables(handle.group, Object.values(look.textures));
  assert.ok(resources.includes(points.geometry) && resources.includes(material));
  const events = resources.map(() => 0);
  resources.forEach((resource, i) => resource.addEventListener('dispose', () => events[i]++));
  handle.dispose();
  assert.ok(events.every((count) => count === 1));
  assert.equal(handle.group.children.length, 0);
  console.log('PASS factory: lifecycle, passes, layers, buffers, palette, frozen motion and disposal');

  if (input.stage === '05') {
    const { resolveAsset, builtAssets, REGISTRY } = await import(src('registry.ts'));
    const { composeScene } = await import(src('meta/compose.ts'));
    const { metaContext } = await import(src('meta/context.ts'));
    const { geometryFingerprint } = await import(src('fingerprint.ts'));
    const { default: mock } = await import(src('data/mock.json'), { with: { type: 'json' } });
    const record = resolveAsset(meta.id);
    assert.equal(record, resolveAsset('L3.5'));
    assert.equal(record.factory, meta.factory);
    assert.ok(!REGISTRY.includes(record), 'alternate is outside the default layout inventory');
    assert.equal(builtAssets().filter((asset) => asset === record).length, 1, 'alternate has a normal asset page');
    const snapshot = (approve) => composeScene(metaContext(mock), look, { theme: 'dark', approve }).map((part) => {
      const { record, entry, handle, mode } = part;
      const result = {
        id: record.id, slot: entry.code, code: handle.group.userData.code, mode,
        geometry: geometryFingerprint(handle.group),
      };
      handle.dispose();
      return result;
    });
    const normal = snapshot([]);
    assert.equal(normal.filter((part) => part.slot === 'L3.4').length, 1);
    assert.equal(normal.find((part) => part.slot === 'L3.4').id, 'l3-galaxy-centre');
    for (const key of ['L3.5', meta.id]) {
      const alternate = snapshot([key]);
      const selected = alternate.filter((part) => part.slot === 'L3.4');
      assert.equal(selected.length, 1);
      assert.deepEqual([selected[0].id, selected[0].code, selected[0].mode], [meta.id, 'L3.4', 'real']);
      assert.deepEqual(alternate.filter((part) => part.slot !== 'L3.4'), normal.filter((part) => part.slot !== 'L3.4'));
    }
    console.log('PASS integration: one alternate centre, default sphere, untouched neighbouring geometry');
  }
}
