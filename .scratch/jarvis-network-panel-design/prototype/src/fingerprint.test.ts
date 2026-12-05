import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import * as THREE from 'three';
import { Line2 } from 'three/addons/lines/Line2.js';
import { LineGeometry } from 'three/addons/lines/LineGeometry.js';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js';
import { LIT_ABOVE, displayLuminance, geometryFingerprint, materialFacts, sha256Words, srgbDecode, srgbEncode } from './fingerprint.ts';

// ---------- the scenes the tests fingerprint ----------

const QUAD = [-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0];
const quadGeometry = (positions = QUAD, index = [0, 1, 2, 0, 2, 3]) => {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(index);
  return geometry;
};
/** A gem: four vertices, four faces, written out so no generator of three.js is involved. */
const gemGeometry = () => {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([0, 0.5, 0, 0.25, 0, 0.25, -0.25, 0, 0.25, 0, 0, -0.25], 3));
  geometry.setIndex([0, 1, 2, 0, 2, 3, 0, 3, 1, 1, 3, 2]);
  return geometry;
};
const GEMS = [[0, 0, 0], [1, 0, 0.25], [2, 0.5, 0.5]] as const;
const ringPoints = (n = 12, radius = 2) => Array.from({ length: n }, (_, i) => new THREE.Vector3(radius * Math.cos((i / n) * Math.PI * 2), 0, radius * Math.sin((i / n) * Math.PI * 2)));
const flat = (points: THREE.Vector3[]) => points.flatMap((p) => [p.x, p.y, p.z]);

/** An asset in small: a plate (indexed mesh), three instanced gems, a point cloud and a ring (line loop). */
function asset() {
  const root = new THREE.Group();
  root.name = 'asset';
  const plate: THREE.Mesh = new THREE.Mesh(quadGeometry(), new THREE.MeshBasicMaterial());
  plate.name = 'plate';
  plate.position.set(0, 0.5, 0);
  const gems: THREE.InstancedMesh = new THREE.InstancedMesh(gemGeometry(), new THREE.MeshBasicMaterial(), GEMS.length);
  gems.name = 'gems';
  GEMS.forEach(([x, y, z], i) => gems.setMatrixAt(i, new THREE.Matrix4().makeTranslation(x, y, z)));
  const cloud: THREE.Points = new THREE.Points(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 1, 0), new THREE.Vector3(0.5, 1, 0.5), new THREE.Vector3(-0.5, 1.25, 0.5)]), new THREE.PointsMaterial());
  cloud.name = 'cloud';
  const ring: THREE.LineLoop = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(ringPoints()), new THREE.LineBasicMaterial());
  ring.name = 'ring';
  root.add(plate, gems, cloud, ring);
  return { root, plate, gems, cloud, ring };
}
const hashOf = (root: THREE.Object3D) => geometryFingerprint(root).hash;
const placementOf = (root: THREE.Object3D) => geometryFingerprint(root).placement;

const fatStrip = (points: THREE.Vector3[]) => new Line2(new LineGeometry().setPositions(flat(points)), new LineMaterial({ linewidth: 2 }));
const fatSegments = (pairs: number[]) => new LineSegments2(new LineSegmentsGeometry().setPositions(pairs), new LineMaterial({ linewidth: 2 }));
const under = (...objects: THREE.Object3D[]) => new THREE.Group().add(...objects);

// ---------- SHA-256 ----------

/** The same message as node:crypto reads it: each word as four bytes, the most significant first. */
function nodeSha(words: number[]): string {
  const bytes = Buffer.alloc(words.length * 4);
  words.forEach((word, i) => bytes.writeUInt32BE(word >>> 0, i * 4));
  return createHash('sha256').update(bytes).digest('hex');
}

test('sha256Words is SHA-256: the empty message, and every padding case against node:crypto', () => {
  assert.equal(sha256Words([]), 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');
  let seed = 12345;
  const next = () => (seed = (Math.imul(seed, 1664525) + 1013904223) | 0);
  for (const length of [1, 2, 12, 13, 14, 15, 16, 17, 29, 30, 31, 32, 33, 64, 1000]) {
    const words = Array.from({ length }, next);
    assert.equal(sha256Words(words), nodeSha(words), `${length} words`);
    assert.equal(sha256Words(Int32Array.from(words)), nodeSha(words), `${length} words in a typed array`);
  }
});

// ---------- what changes the hash ----------

test('the fingerprint of the same scene built twice is the same, and lists every drawable', () => {
  const a = geometryFingerprint(asset().root), b = geometryFingerprint(asset().root);
  assert.deepEqual(a, b);
  assert.match(a.hash, /^[0-9a-f]{64}$/);
  assert.match(a.placement, /^[0-9a-f]{64}$/);
  assert.notEqual(a.hash, a.placement);
  assert.deepEqual(a.parts.map(({ name, type, role, vertices, instances }) => ({ name, type, role, vertices, instances })), [
    { name: 'plate', type: 'Mesh', role: 'host', vertices: 4, instances: 0 },
    { name: 'gems', type: 'InstancedMesh', role: 'host', vertices: 4, instances: 3 },
    { name: 'cloud', type: 'Points', role: 'host', vertices: 3, instances: 0 },
    { name: 'ring', type: 'LineLoop', role: 'host', vertices: 24, instances: 0 },
  ]);
  assert.deepEqual(a.secondPasses, []);
});

test('the hash changes when one vertex moves by 1e-3, and not when it moves by less than the quantum', () => {
  const before = hashOf(asset().root);
  for (const part of ['plate', 'gems', 'cloud', 'ring'] as const) {
    const moved = asset();
    const position = moved[part].geometry.attributes.position!;
    position.setY(1, position.getY(1) + 1e-3);
    assert.notEqual(hashOf(moved.root), before, `${part}: a vertex moved by 1e-3`);
    const still = asset();
    const same = still[part].geometry.attributes.position!;
    same.setZ(0, same.getZ(0) + 1e-7);
    assert.equal(hashOf(still.root), before, `${part}: a vertex moved by 1e-7`);
  }
});

test('the hash changes when an index changes, and when the draw range does', () => {
  const before = hashOf(asset().root);
  const reindexed = asset();
  reindexed.plate.geometry.setIndex([0, 1, 2, 0, 2, 1]);
  assert.notEqual(hashOf(reindexed.root), before, 'one index');
  const unindexed = asset();
  unindexed.plate.geometry.setIndex(null);
  assert.notEqual(hashOf(unindexed.root), before, 'no index');
  const ranged = asset();
  ranged.plate.geometry.setDrawRange(0, 3);
  assert.notEqual(hashOf(ranged.root), before, 'a draw range');
});

test('the hash changes when one instance matrix moves, and when the instance count changes', () => {
  const before = hashOf(asset().root);
  const moved = asset();
  moved.gems.setMatrixAt(1, new THREE.Matrix4().makeTranslation(1, 0.001, 0.25));
  assert.notEqual(hashOf(moved.root), before, 'an instance moved by 1e-3');
  const turned = asset();
  turned.gems.setMatrixAt(2, new THREE.Matrix4().makeRotationY(0.01).setPosition(2, 0.5, 0.5));
  assert.notEqual(hashOf(turned.root), before, 'an instance turned');
  const fewer = asset();
  fewer.gems.count = 2;
  assert.notEqual(hashOf(fewer.root), before, 'one instance fewer');
  // the matrices past the count are not drawn, so they are not hashed
  const spare = asset();
  spare.gems.count = 2;
  spare.gems.setMatrixAt(2, new THREE.Matrix4().makeTranslation(9, 9, 9));
  assert.equal(hashOf(spare.root), hashOf(fewer.root));
});

test('the hash changes when a drawable is added, removed or drawn as another kind', () => {
  const before = hashOf(asset().root);
  const more = asset();
  more.root.add(new THREE.Mesh(quadGeometry(), new THREE.MeshBasicMaterial()));
  assert.notEqual(hashOf(more.root), before, 'a second plate');
  const less = asset();
  less.root.remove(less.cloud);
  assert.notEqual(hashOf(less.root), before, 'no cloud');
  const other = asset();
  other.root.remove(other.cloud);
  other.root.add(new THREE.Mesh(other.cloud.geometry, new THREE.MeshBasicMaterial()));
  assert.notEqual(hashOf(other.root), before, 'the cloud drawn as a mesh');
});

// ---------- what does not ----------

test('the hash does not change with materials, colours, names, visibility, layers or the order of the scene graph', () => {
  const before = geometryFingerprint(asset().root);
  const a = asset();
  a.plate.material = new THREE.ShaderMaterial({ transparent: true, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false });
  (a.gems.material as THREE.MeshBasicMaterial).color.setRGB(0.9, 0.2, 0.4);
  (a.gems.material as THREE.MeshBasicMaterial).opacity = 0.3;
  a.gems.setColorAt(0, new THREE.Color(0.1, 0.8, 0.9));
  a.ring.material = new THREE.LineDashedMaterial();
  a.root.name = 'renamed';
  a.plate.name = 'tablet';
  a.cloud.visible = false;
  a.gems.renderOrder = 7;
  a.plate.layers.enable(11);
  // attributes other than position are not geometry in this sense
  a.plate.geometry.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
  a.gems.geometry.setAttribute('aSeed', new THREE.InstancedBufferAttribute(new Float32Array([0.1, 0.2, 0.3]), 1));
  a.root.remove(a.plate);
  a.root.add(a.plate); // now the last child
  const after = geometryFingerprint(a.root);
  assert.equal(after.hash, before.hash);
  assert.equal(after.placement, before.placement);
  assert.equal(after.frame, before.frame);
});

test("the hash does not change when a 'back' pass sharing the geometry is added; the pass is listed", () => {
  const before = geometryFingerprint(asset().root);
  const a = asset();
  const back = new THREE.InstancedMesh(a.gems.geometry, new THREE.MeshBasicMaterial({ side: THREE.BackSide }), GEMS.length);
  back.name = 'gems:back';
  back.userData.pass = 'back';
  back.instanceMatrix = a.gems.instanceMatrix;
  a.root.add(back);
  const after = geometryFingerprint(a.root);
  assert.equal(after.hash, before.hash);
  assert.equal(after.placement, before.placement);
  const gems = after.parts.find((part) => part.name === 'gems')!;
  assert.deepEqual(after.secondPasses, [{ name: 'gems:back', role: 'back', hash: gems.hash, matchesHost: true, inPlace: true }]);
  assert.deepEqual(after.parts.at(-1), { name: 'gems:back', type: 'InstancedMesh', role: 'back', hash: gems.hash, vertices: 4, instances: 3, place: gems.place });
});

test('a second pass that is not its host says so: other geometry, other instances, or another place', () => {
  const before = geometryFingerprint(asset().root);
  const pass = (change: (back: THREE.InstancedMesh, a: ReturnType<typeof asset>) => void) => {
    const a = asset();
    const back = new THREE.InstancedMesh(a.gems.geometry, new THREE.MeshBasicMaterial({ side: THREE.BackSide }), GEMS.length);
    back.userData.pass = 'back';
    GEMS.forEach(([x, y, z], i) => back.setMatrixAt(i, new THREE.Matrix4().makeTranslation(x, y, z)));
    change(back, a);
    a.root.add(back);
    const print = geometryFingerprint(a.root);
    assert.equal(print.hash, before.hash, 'a second pass never enters the hash');
    assert.equal(print.placement, before.placement, 'nor the placement');
    return print.secondPasses[0]!;
  };
  assert.deepEqual(pass(() => {}), { ...pass(() => {}), matchesHost: true, inPlace: true }, 'equal matrices in its own buffer still match');
  assert.equal(pass((back) => { back.geometry = quadGeometry(); }).matchesHost, false, 'another geometry');
  assert.equal(pass((back) => { back.setMatrixAt(0, new THREE.Matrix4().makeScale(1.05, 1.05, 1.05)); }).matchesHost, false, 'an instance grown');
  assert.equal(pass((back) => { back.count = 2; }).matchesHost, false, 'fewer instances');
  const lifted = pass((back) => { back.position.y = 0.1; });
  assert.deepEqual([lifted.matchesHost, lifted.inPlace], [true, false], 'the same geometry, moved');
});

test("only 'back' and 'halo' are second passes: any other drawable is a host and enters the hash", () => {
  const before = hashOf(asset().root);
  const a = asset();
  const extra = new THREE.Mesh(a.plate.geometry, new THREE.MeshBasicMaterial());
  extra.userData.pass = 'glow';
  a.root.add(extra);
  const after = geometryFingerprint(a.root);
  assert.notEqual(after.hash, before);
  assert.deepEqual(after.secondPasses, []);
  assert.equal(after.parts.at(-1)!.role, 'host');
});

// ---------- the line rule ----------

test('a strip and the equal list of segments hash the same; a loop adds its closing segment', () => {
  const points = ringPoints(7);
  const strip = new THREE.Line(new THREE.BufferGeometry().setFromPoints(points), new THREE.LineBasicMaterial());
  const pairs = points.slice(0, -1).flatMap((p, i) => [p, points[i + 1]!]);
  const segments = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pairs), new THREE.LineBasicMaterial());
  assert.equal(hashOf(under(strip)), hashOf(under(segments)));
  const indexed = new THREE.BufferGeometry().setFromPoints(points);
  indexed.setIndex(points.slice(0, -1).flatMap((_, i) => [i, i + 1]));
  assert.equal(hashOf(under(new THREE.LineSegments(indexed, new THREE.LineBasicMaterial()))), hashOf(under(strip)), 'segments through an index');
  const loop = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(points), new THREE.LineBasicMaterial());
  assert.notEqual(hashOf(under(loop)), hashOf(under(strip)), 'the closing segment');
  const closed = new THREE.Line(new THREE.BufferGeometry().setFromPoints([...points, points[0]!]), new THREE.LineBasicMaterial());
  assert.equal(hashOf(under(loop)), hashOf(under(closed)));
  // a draw range draws fewer segments
  const part = new THREE.Line(new THREE.BufferGeometry().setFromPoints(points), new THREE.LineBasicMaterial());
  part.geometry.setDrawRange(0, 4);
  const short = new THREE.Line(new THREE.BufferGeometry().setFromPoints(points.slice(0, 4)), new THREE.LineBasicMaterial());
  assert.equal(hashOf(under(part)), hashOf(under(short)));
});

test('the hash does not change when a Line, a LineLoop or a LineSegments is replaced by the equal fat line', () => {
  const points = ringPoints(9);
  const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(points), new THREE.LineBasicMaterial());
  const fatLine = fatStrip(points);
  assert.equal(fatLine.type, 'Line2');
  assert.deepEqual(geometryFingerprint(under(fatLine)).hash, geometryFingerprint(under(line)).hash, 'Line to Line2');
  assert.equal(geometryFingerprint(under(fatLine)).parts[0]!.vertices, geometryFingerprint(under(line)).parts[0]!.vertices);

  const loop = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(points), new THREE.LineBasicMaterial());
  const fatLoop = fatStrip([...points, points[0]!]);
  assert.equal(hashOf(under(fatLoop)), hashOf(under(loop)), 'LineLoop to a closed Line2');
  const loopPairs = points.flatMap((p, i) => [p, points[(i + 1) % points.length]!]);
  const fatLoopSegments = fatSegments(flat(loopPairs));
  assert.equal(fatLoopSegments.type, 'LineSegments2');
  assert.equal(hashOf(under(fatLoopSegments)), hashOf(under(loop)), 'LineLoop to LineSegments2');

  const pairs = [points[0]!, points[3]!, points[1]!, points[5]!, points[2]!, points[8]!];
  const segments = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pairs), new THREE.LineBasicMaterial());
  assert.equal(hashOf(under(fatSegments(flat(pairs)))), hashOf(under(segments)), 'LineSegments to LineSegments2');

  // and in a whole asset: the ring as a fat line, with a halo over it
  const before = geometryFingerprint(asset().root);
  const a = asset();
  a.root.remove(a.ring);
  const fatRing = fatStrip([...ringPoints(), ringPoints()[0]!]);
  fatRing.name = 'ring';
  const halo = new Line2(fatRing.geometry, new LineMaterial({ linewidth: 6, transparent: true, opacity: 0.25 }));
  halo.name = 'ring:halo';
  halo.userData.pass = 'halo';
  a.root.add(fatRing, halo);
  const after = geometryFingerprint(a.root);
  assert.equal(after.hash, before.hash);
  assert.equal(after.placement, before.placement);
  assert.deepEqual(after.secondPasses.map(({ name, role, matchesHost, inPlace }) => ({ name, role, matchesHost, inPlace })), [{ name: 'ring:halo', role: 'halo', matchesHost: true, inPlace: true }]);
});

test('a fat line that is not the equal line hashes differently', () => {
  const points = ringPoints(9);
  const loop = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(points), new THREE.LineBasicMaterial());
  assert.notEqual(hashOf(under(fatStrip(points))), hashOf(under(loop)), 'the loop left open');
  const nudged = points.map((p, i) => (i === 4 ? p.clone().setY(1e-3) : p));
  assert.notEqual(hashOf(under(fatStrip([...nudged, nudged[0]!]))), hashOf(under(loop)), 'one point moved by 1e-3');
  // a fat line draws only its first instanceCount segments
  const cut = fatStrip([...points, points[0]!]);
  cut.geometry.instanceCount = 4;
  assert.equal(hashOf(under(cut)), hashOf(under(fatStrip(points.slice(0, 5)))));
});

// ---------- placement ----------

test('placement changes when a mesh is moved, and the hash does not', () => {
  const before = geometryFingerprint(asset().root);
  const moved = asset();
  moved.plate.position.x += 0.001;
  const after = geometryFingerprint(moved.root);
  assert.notEqual(after.placement, before.placement);
  assert.equal(after.hash, before.hash);
  for (const change of [(a: ReturnType<typeof asset>) => a.gems.rotateY(0.01), (a: ReturnType<typeof asset>) => a.ring.scale.setScalar(1.01), (a: ReturnType<typeof asset>) => { a.cloud.matrixAutoUpdate = false; a.cloud.matrix.makeTranslation(0, 0.1, 0); }]) {
    const a = asset();
    change(a);
    assert.notEqual(placementOf(a.root), before.placement);
    assert.equal(hashOf(a.root), before.hash);
  }
});

test('each part names its place, and a place belongs to the geometry it places: two parts that swap places are caught', () => {
  const before = geometryFingerprint(asset().root);
  const place = (print: ReturnType<typeof geometryFingerprint>, name: string) => print.parts.find((part) => part.name === name)!.place;
  assert.match(place(before, 'plate'), /^[0-9a-f]{64}$/);
  assert.equal(place(before, 'gems'), place(before, 'cloud'), 'two parts at the identity share a place');
  assert.notEqual(place(before, 'plate'), place(before, 'gems'));
  const moved = asset();
  moved.gems.position.z = 0.25;
  const after = geometryFingerprint(moved.root);
  assert.deepEqual(['plate', 'gems', 'cloud', 'ring'].filter((name) => place(after, name) !== place(before, name)), ['gems'], 'the part that moved is the one whose place changed');
  // the plate and the gems change places: the same two matrices, the same two geometries, each now with the other
  const swapped = asset();
  swapped.plate.position.set(0, 0, 0);
  swapped.gems.position.set(0, 0.5, 0);
  const print = geometryFingerprint(swapped.root);
  assert.equal(print.hash, before.hash);
  assert.deepEqual([place(print, 'plate'), place(print, 'gems')], [place(before, 'gems'), place(before, 'plate')]);
  assert.notEqual(print.placement, before.placement);
});

test('placement is read relative to root: a group between moves it, root and what holds root do not', () => {
  const before = geometryFingerprint(asset().root);
  const nested = asset();
  const turn = new THREE.Group();
  nested.root.add(turn);
  turn.add(nested.plate);
  assert.equal(placementOf(nested.root), before.placement, 'a group that does not move anything');
  turn.rotation.y = 0.2;
  assert.notEqual(placementOf(nested.root), before.placement, 'a turned group between root and the mesh');

  const held = asset();
  const world = new THREE.Group();
  world.add(held.root);
  world.rotation.set(0.03, 1.2, -0.02);
  world.position.set(4, 5, 6);
  world.updateMatrixWorld(true);
  assert.deepEqual(geometryFingerprint(held.root), before, 'what holds root leans and drifts');
  held.root.position.y = 0.25;
  const lifted = geometryFingerprint(held.root);
  assert.equal(lifted.placement, before.placement, 'root itself moved');
  assert.equal(lifted.hash, before.hash);
  assert.notEqual(lifted.frame, before.frame, "root's own matrix is the frame");
});

test('the fingerprint reads the scene and leaves it as it was', () => {
  const a = asset();
  a.plate.rotation.y = 0.3;
  const world = new THREE.Group().add(a.root);
  world.updateMatrixWorld(true);
  const snapshot = () => JSON.stringify([a.root, a.plate, a.gems, a.cloud, a.ring].map((o) => [o.position.toArray(), o.quaternion.toArray(), o.scale.toArray(), o.matrix.toArray(), o.matrixWorld.toArray(), o.visible]));
  const was = snapshot();
  geometryFingerprint(a.root);
  assert.equal(snapshot(), was);
});

// ---------- materials ----------

test('materialFacts reads side, blending, depth, order, layers and line width from the real materials', () => {
  const a = asset();
  a.plate.material = new THREE.ShaderMaterial({ transparent: true, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false });
  a.plate.renderOrder = 3;
  a.plate.layers.enable(11);
  a.plate.userData.bloomSource = () => {};
  (a.gems.material as THREE.MeshBasicMaterial).opacity = 0.5;
  a.cloud.visible = false;
  const back = new THREE.InstancedMesh(a.gems.geometry, new THREE.MeshBasicMaterial({ side: THREE.BackSide }), 3);
  back.name = 'gems:back';
  back.userData.pass = 'back';
  const fat = fatStrip(ringPoints(5));
  fat.name = 'fat';
  a.root.add(back, fat);
  const facts = Object.fromEntries(materialFacts(a.root, 11).map((each) => [each.name, each]));
  assert.deepEqual(facts.plate, { name: 'plate', type: 'Mesh', material: 'ShaderMaterial', role: 'host', visible: true, side: 'double', blending: 'additive', transparent: true, opacity: 1, depthTest: false, depthWrite: false, renderOrder: 3, onBloomLayer: true, hasBloomSource: true });
  assert.deepEqual(facts.gems, { name: 'gems', type: 'InstancedMesh', material: 'MeshBasicMaterial', role: 'host', visible: true, side: 'front', blending: 'normal', transparent: false, opacity: 0.5, depthTest: true, depthWrite: true, renderOrder: 0, onBloomLayer: false, hasBloomSource: false });
  assert.equal(facts.cloud!.visible, false);
  assert.deepEqual([facts['gems:back']!.role, facts['gems:back']!.side], ['back', 'back']);
  assert.equal(facts.ring!.linewidth, 1);
  assert.equal(facts.fat!.linewidth, 2);
  assert.equal(facts.fat!.type, 'Line2');
  assert.deepEqual([facts.ring!.material, facts.fat!.material], ['LineBasicMaterial', 'LineMaterial']);
  assert.equal('linewidth' in facts.plate!, false, 'a mesh has no line width');
});

test('materialFacts: a hidden ancestor hides, a hidden material hides, and each material of a group gets an entry', () => {
  const a = asset();
  const shelf = new THREE.Group();
  shelf.visible = false;
  a.root.add(shelf);
  shelf.add(a.plate);
  (a.gems.material as THREE.Material).visible = false;
  a.cloud.material = [new THREE.PointsMaterial(), new THREE.PointsMaterial({ transparent: true })];
  const facts = materialFacts(a.root, 11);
  assert.equal(facts.find((each) => each.name === 'plate')!.visible, false);
  assert.equal(facts.find((each) => each.name === 'gems')!.visible, false);
  assert.deepEqual(facts.filter((each) => each.name === 'cloud').map((each) => each.transparent), [false, true]);
});

// ---------- luminance ----------

const half = THREE.DataUtils.toHalfFloat;
/** A frame of RGBA half floats, premultiplied, from [r, g, b, a] pixels in linear light. */
const frameOf = (pixels: number[][]) => Uint16Array.from(pixels.flatMap((pixel) => pixel.map((v) => half(v))));
const BLACK = [0, 0, 0, 0];

test('the sRGB curves are inverse to each other within the 8 bits a canvas stores', () => {
  for (let byte = 0; byte < 256; byte++) assert.equal(Math.round(srgbEncode(srgbDecode(byte / 255)) * 255), byte);
  assert.equal(srgbEncode(0), 0);
  assert.ok(Math.abs(srgbEncode(1) - 1) < 1e-4);
});

test('displayLuminance: an empty frame is black, with nothing lit', () => {
  assert.deepEqual(displayLuminance(frameOf(Array.from({ length: 12 }, () => BLACK)), 4, 3), { max: 0, p99: 0, mean: 0, coverage: 0, width: 4, height: 3 });
});

test('displayLuminance weighs linear RGB by Rec. 709, and white is 1', () => {
  const of = (pixel: number[]) => displayLuminance(frameOf([pixel, BLACK, BLACK, BLACK]), 2, 2);
  assert.equal(of([1, 1, 1, 1]).max, 1);
  assert.ok(Math.abs(of([1, 0, 0, 1]).max - 0.2126) < 1e-12);
  assert.ok(Math.abs(of([0, 1, 0, 1]).max - 0.7152) < 1e-12);
  assert.ok(Math.abs(of([0, 0, 1, 1]).max - 0.0722) < 1e-12);
  assert.equal(of([1, 1, 1, 1]).coverage, 0.25);
  assert.equal(of([1, 1, 1, 1]).mean, 1, 'the mean is over the lit pixels');
});

test('displayLuminance is display-referred: clamped to the canvas range, stored in 8 bits of sRGB, read back as light', () => {
  const of = (pixel: number[]) => displayLuminance(frameOf([pixel]), 1, 1).max;
  assert.equal(of([4, 4, 4, 1]), 1, 'above 1 shows as 1');
  assert.equal(of([-2, -2, -2, 1]), 0, 'below 0 shows as 0');
  assert.equal(displayLuminance(Uint16Array.of(0x7e00, 0x7e00, 0x7e00, 0x3c00), 1, 1).max, 0, 'not a number shows as 0');
  assert.equal(displayLuminance(Uint16Array.of(0x7c00, 0x7c00, 0x7c00, 0x3c00), 1, 1).max, 1, 'infinity shows as 1');
  // mid grey in linear light is stored as the byte 188, and that byte is 0.5029 of white
  assert.equal(Math.round(srgbEncode(0.5) * 255), 188);
  assert.equal(of([0.5, 0.5, 0.5, 1]), srgbDecode(188 / 255));
  assert.ok(Math.abs(of([0.5, 0.5, 0.5, 1]) - 0.5) < 0.004);
  // alpha is not read: over black, the premultiplied colour is the colour seen
  assert.equal(of([0.5, 0.5, 0.5, 0.25]), of([0.5, 0.5, 0.5, 1]));
});

test('displayLuminance reads bytes as the canvas holds them: already sRGB-encoded, so only decoded', () => {
  const of = (pixel: number[]) => displayLuminance(Uint8Array.from(pixel), 1, 1).max;
  assert.equal(of([255, 255, 255, 255]), 1);
  assert.equal(of([0, 0, 0, 0]), 0);
  assert.equal(of([188, 188, 188, 255]), srgbDecode(188 / 255));
  assert.ok(Math.abs(of([255, 0, 0, 255]) - 0.2126) < 1e-12);
  // the same grey reaches the display either way: mid grey in linear light is the byte 188
  assert.equal(of([188, 188, 188, 255]), displayLuminance(frameOf([[0.5, 0.5, 0.5, 1]]), 1, 1).max);
  // a translucent mark is where the two ways part: linear light blends to 0.5 x 0.4 of white, while the
  // canvas scales the encoded byte, 188 x 0.4 = 75, which the display shows as 0.07 of white
  const linear = displayLuminance(frameOf([[0.5 * 0.4, 0.5 * 0.4, 0.5 * 0.4, 0.4]]), 1, 1).max;
  const encoded = of([75, 75, 75, 102]);
  assert.ok(Math.abs(linear - 0.2) < 0.004, `linear ${linear}`);
  assert.ok(Math.abs(encoded - 0.0704) < 0.001, `encoded ${encoded}`);
  const stats = displayLuminance(Uint8Array.from([255, 255, 255, 255, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]), 2, 2);
  assert.deepEqual(stats, { max: 1, p99: 1, mean: 1, coverage: 0.25, width: 2, height: 2 });
});

test('displayLuminance: coverage counts the pixels above 1/255, and p99 is not set by one stray pixel', () => {
  // 0.003 of white is stored as the byte 10, 0.00304 of white: under 1/255; 0.005 is the byte 16, 0.00518: over it
  const dim = displayLuminance(frameOf([[0.003, 0.003, 0.003, 1], [0.005, 0.005, 0.005, 1], BLACK, BLACK]), 2, 2);
  assert.equal(dim.coverage, 0.25);
  assert.ok(dim.max > LIT_ABOVE && dim.max < 0.006);
  assert.equal(dim.mean, dim.max);
  const frame = Array.from({ length: 400 }, (_, i) => (i < 199 ? [0.2, 0.2, 0.2, 1] : i === 199 ? [1, 1, 1, 1] : BLACK));
  const stats = displayLuminance(frameOf(frame), 20, 20);
  assert.equal(stats.coverage, 0.5);
  assert.equal(stats.max, 1);
  assert.ok(Math.abs(stats.p99 - 0.2) < 0.004, `p99 ${stats.p99}`);
  assert.ok(stats.mean > stats.p99 && stats.mean < 0.21);
});
