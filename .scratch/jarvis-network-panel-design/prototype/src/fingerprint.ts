/**
 * The measurement seam's pure half (ticket 21, redesign spec D17 step 1): what the two test hooks
 * (window.metaPanel, window.assetPage) report about an asset's geometry, its materials and its
 * measured luminance. Pure three.js and plain arithmetic: no React, no DOM, no WebGL context and no
 * node:crypto, so Node tests it and the same string comes out in Node and in the browser.
 *
 * geometryFingerprint(root) is the redesign's proof that no geometry moved (spec AC-G2). Its rules:
 *
 *  1. Drawables. Every object under root (root included) that three.js draws: a Mesh (so an
 *     InstancedMesh, and the fat lines of three/addons/lines, which are meshes), a Points, a Line,
 *     LineLoop or LineSegments, a Sprite. Visibility does not matter: a part a tier switches off is
 *     still the asset's geometry.
 *  2. Roles. A drawable whose `userData.pass` is 'back' or 'halo' is one of the two second draws of
 *     an existing mesh's own geometry that spec D1 allows (the gem back-face pass, the fat-line halo).
 *     Every other drawable is a host. `hash` and `placement` cover hosts only; the second passes are
 *     listed in `secondPasses`.
 *  3. A part's hash is the SHA-256 (lowercase hex) of its canonical form:
 *       a mesh, points or sprite: its kind, every vertex position, its index (or none), its draw
 *         range, and for an InstancedMesh its count and its first `count` instance matrices;
 *       a line: its kind and its canonical segment list (rule 4).
 *     A float is quantised to 1e-5, Math.round(v × 1e5), and written as a 64-bit integer; a count or
 *     an index is written as a 32-bit integer.
 *     Never hashed: names, uuids, materials, colours, visibility, and every attribute but position
 *     (normals, uvs, barycentric and per-instance attributes other than the instance matrix).
 *  4. The line rule. A line hashes by its canonical segment list, six numbers a segment (start x y z,
 *     end x y z), in drawing order, so a strip and the equal list of segments hash the same, and so
 *     does the fat line that replaces a 1 px line with the same vertex data (spec D9):
 *       Line                  consecutive pairs: (v0 v1) (v1 v2) ...
 *       LineLoop              the same, plus the closing segment (last first)
 *       LineSegments          pairs: (v0 v1) (v2 v3) ...
 *       LineSegmentsGeometry  (a Line2, LineSegments2 or Wireframe: the attributes instanceStart and
 *                             instanceEnd) its segments in order, the first `instanceCount` of them
 *     The three 1 px kinds read their vertices through the index when there is one, and only inside
 *     the draw range.
 *  5. `hash` is the SHA-256 of the host part hashes, sorted, so the order of the scene graph does not
 *     matter. Splitting one object in two, or merging two, does change it.
 *  6. `placement` is a second, separate hash. A host's place is the hash of its matrix relative to
 *     root (the local matrices from root's child down to the object, multiplied; for root itself,
 *     the identity), quantised. Each host's place is hashed together with that host's own part hash,
 *     so a place belongs to the geometry it places and two parts that swap places are caught; those
 *     pairs are sorted and hashed. Root's own matrix and everything above it never enter, so a lean
 *     or a drift of what holds the asset cannot change it. A mesh that moves while its buffers stay
 *     untouched changes `placement` and not `hash`, which is how an object that legitimately follows
 *     the camera is told apart.
 *  7. `secondPasses`: each second pass with its own canonical hash. `matchesHost` says a host under
 *     the same root has that hash (instance matrices included).
 *
 * Three fields go beyond the contract of ticket 21, and a reader may ignore them: `frame`, the hash
 * of root's own local matrix (where the whole asset sits in what holds it, which `placement` leaves
 * out by rule 6); `place` on a part (its place by rule 6, so a check can name the part that moved);
 * and `inPlace` on a second pass (a host with the pass's hash also has the pass's matrix relative
 * to root, so the pass redraws the host where the host is).
 *
 * To read each matrix as the renderer draws it, the function calls updateMatrix() on the objects it
 * walks that update their own matrix, as the renderer does every frame; it changes nothing else.
 *
 * Also here, for the same hooks: materialFacts(root, bloomLayer), the material and layer settings
 * of every drawable as three.js holds them, and displayLuminance(pixels, width, height), the
 * luminance statistics of one offscreen render (how the sRGB encoding is handled is written there).
 */
import * as THREE from 'three';

/** Names the rules above. A baseline records it; a fingerprint made under other rules is not comparable. */
export const FINGERPRINT_SCHEME = 'sha256 / positions, index, draw range, instance matrices / 1e-5 / v1';

/** A host, or one of the two second draws spec D1 allows. */
export type PassRole = 'host' | 'back' | 'halo';

export interface FingerprintPart {
  name: string;
  /** What kind of drawable: Mesh, InstancedMesh, Points, LineSegments, LineLoop, Line2 ... (see kindOf). */
  type: string;
  role: PassRole;
  hash: string;
  /** Vertex positions; for a line, two per canonical segment, so a 1 px line and its fat replacement agree. */
  vertices: number;
  /** An InstancedMesh's count; 0 for anything else. */
  instances: number;
  /** Beyond the contract: the hash of this drawable's matrix relative to root (rule 6). */
  place: string;
}

export interface SecondPass {
  name: string;
  role: PassRole;
  hash: string;
  /** A host under the same root has this canonical hash. */
  matchesHost: boolean;
  /** Beyond the contract: such a host also has this pass's matrix relative to root. */
  inPlace: boolean;
}

export interface GeometryFingerprint {
  /** The host drawables' geometry (rules 3 to 5). */
  hash: string;
  /** Where the host drawables sit relative to root: each one's matrix with the geometry it places (rule 6). */
  placement: string;
  /** Beyond the contract: root's own local matrix. */
  frame: string;
  /** Every drawable, second passes included, in traversal order. */
  parts: FingerprintPart[];
  secondPasses: SecondPass[];
}

// ---------- SHA-256 over 32-bit words ----------

const K = new Int32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

/**
 * The SHA-256 of a message given as 32-bit words, each word four bytes with the most significant
 * first (the order SHA-256 itself reads), as lowercase hex. Plain integer arithmetic, so Node and
 * every browser give the same string; the Node test holds it to node:crypto.
 */
export function sha256Words(message: ArrayLike<number>): string {
  const n = message.length;
  // the padding: one word with only its top bit set, zeros, then the length in bits as two words
  const total = Math.ceil((n + 3) / 16) * 16;
  const w = new Int32Array(64);
  const h = new Int32Array([0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19]);
  for (let block = 0; block < total; block += 16) {
    for (let i = 0; i < 16; i++) {
      const at = block + i;
      w[i] = at < n ? message[at]! : at === n ? 0x80000000 : at === total - 2 ? Math.floor(n / 134217728) : at === total - 1 ? n * 32 : 0;
    }
    for (let i = 16; i < 64; i++) {
      const x = w[i - 15]!, y = w[i - 2]!;
      const s0 = ((x >>> 7) | (x << 25)) ^ ((x >>> 18) | (x << 14)) ^ (x >>> 3);
      const s1 = ((y >>> 17) | (y << 15)) ^ ((y >>> 19) | (y << 13)) ^ (y >>> 10);
      w[i] = (w[i - 16]! + s0 + w[i - 7]! + s1) | 0;
    }
    let a = h[0]!, b = h[1]!, c = h[2]!, d = h[3]!, e = h[4]!, f = h[5]!, g = h[6]!, k = h[7]!;
    for (let i = 0; i < 64; i++) {
      const s1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
      const t1 = (k + s1 + ((e & f) ^ (~e & g)) + K[i]! + w[i]!) | 0;
      const s0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
      const t2 = (s0 + ((a & b) ^ (a & c) ^ (b & c))) | 0;
      k = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
    }
    h[0] = h[0]! + a; h[1] = h[1]! + b; h[2] = h[2]! + c; h[3] = h[3]! + d;
    h[4] = h[4]! + e; h[5] = h[5]! + f; h[6] = h[6]! + g; h[7] = h[7]! + k;
  }
  let hex = '';
  for (let i = 0; i < 8; i++) hex += (h[i]! >>> 0).toString(16).padStart(8, '0');
  return hex;
}

/** How many quanta make one unit: floats are hashed to the nearest 1e-5. */
const PER_UNIT = 1e5;
/** The high word that marks a number that is not finite. A finite coordinate below 9e10 in size has a high word within ±2^21, far from it. */
const NOT_FINITE = 0x7ff00000;

/** The words of one canonical form, written in order and then hashed. */
function wordStream() {
  let words = new Int32Array(256), n = 0;
  const room = (more: number) => {
    if (n + more <= words.length) return;
    const next = new Int32Array(Math.max(words.length * 2, n + more));
    next.set(words);
    words = next;
  };
  return {
    /** A kind, a count or an index: one 32-bit integer. */
    int(v: number) {
      room(1);
      words[n++] = v;
    },
    /** A float, quantised to 1e-5 and written as a 64-bit integer: the high word, then the low word. */
    float(v: number) {
      room(2);
      const q = Math.round(v * PER_UNIT);
      if (!Number.isFinite(q)) {
        words[n++] = NOT_FINITE;
        words[n++] = Number.isNaN(q) ? 0 : q > 0 ? 1 : 2;
        return;
      }
      words[n++] = Math.floor(q / 4294967296);
      words[n++] = q; // a typed array keeps the low 32 bits
    },
    hash: () => sha256Words(words.subarray(0, n)),
  };
}

/** One hash of many, whatever their order. */
function combine(kind: number, hashes: readonly string[]): string {
  const stream = wordStream();
  stream.int(kind);
  stream.int(hashes.length);
  for (const hex of [...hashes].sort()) for (let i = 0; i < hex.length; i += 8) stream.int(parseInt(hex.slice(i, i + 8), 16));
  return stream.hash();
}

// ---------- the canonical forms ----------

type Positions = THREE.BufferAttribute | THREE.InterleavedBufferAttribute;
type Drawable = THREE.Object3D & { geometry: THREE.BufferGeometry; material?: THREE.Material | THREE.Material[] };
type Flags = { isMesh?: boolean; isInstancedMesh?: boolean; isPoints?: boolean; isSprite?: boolean; isLine?: boolean; isLineLoop?: boolean; isLineSegments?: boolean };

/** The first word of each canonical form: what is drawn. */
const KIND = { mesh: 1, points: 2, segments: 3, sprite: 4, matrix: 8, placed: 9, geometry: 16, placement: 17 } as const;

function drawableOf(object: THREE.Object3D): Drawable | null {
  const o = object as Partial<Drawable> & Flags;
  return o.geometry?.isBufferGeometry && (o.isMesh || o.isLine || o.isPoints || o.isSprite) ? (object as Drawable) : null;
}

/** A drawable's kind: its three.js type, but 'InstancedMesh' for an instanced mesh, which three.js types 'Mesh'. */
export const kindOf = (object: THREE.Object3D): string => ((object as Flags).isInstancedMesh ? 'InstancedMesh' : object.type);

/** The role an object declares: one of the two second passes, or a host. */
export function passRole(object: THREE.Object3D): PassRole {
  const pass: unknown = object.userData?.pass;
  return pass === 'back' || pass === 'halo' ? pass : 'host';
}

/** A component of a position; a missing one (a 2D attribute's z) reads 0. */
const component = (attribute: Positions, i: number, c: number) => (c < attribute.itemSize ? attribute.getComponent(i, c) : 0);

/** A line's canonical segment list (rule 4), six numbers a segment; null for anything that is not a line. */
function segmentsOf(object: Drawable): number[] | null {
  const geometry = object.geometry;
  const out: number[] = [];
  const start = geometry.attributes.instanceStart as Positions | undefined, end = geometry.attributes.instanceEnd as Positions | undefined;
  if (start && end) {
    // a fat line (three/addons/lines): a LineSegmentsGeometry holds its segments as instances
    const count = Math.min(start.count, end.count, (geometry as THREE.InstancedBufferGeometry).instanceCount ?? Infinity);
    for (let i = 0; i < count; i++) for (const each of [start, end]) for (let c = 0; c < 3; c++) out.push(component(each, i, c));
    return out;
  }
  const line = object as Drawable & Flags;
  if (!line.isLine) return null;
  const position = geometry.attributes.position as Positions | undefined;
  if (!position) return out;
  const index = geometry.index;
  const first = Math.max(0, geometry.drawRange.start);
  const last = Math.min(index ? index.count : position.count, first + geometry.drawRange.count);
  const vertex = (k: number) => (index ? index.getX(k) : k);
  const segment = (a: number, b: number) => {
    for (const v of [a, b]) for (let c = 0; c < 3; c++) out.push(component(position, v, c));
  };
  if (line.isLineSegments) for (let k = first; k + 1 < last; k += 2) segment(vertex(k), vertex(k + 1));
  else {
    for (let k = first; k + 1 < last; k++) segment(vertex(k), vertex(k + 1));
    if (line.isLineLoop && last - first >= 2) segment(vertex(last - 1), vertex(first));
  }
  return out;
}

/** A drawable's canonical hash (rules 3 and 4), with what the parts list says of it. */
function canonical(object: Drawable): { hash: string; vertices: number; instances: number } {
  const stream = wordStream();
  const segments = segmentsOf(object);
  if (segments) {
    stream.int(KIND.segments);
    stream.int(segments.length / 6);
    for (const v of segments) stream.float(v);
    return { hash: stream.hash(), vertices: segments.length / 3, instances: 0 };
  }
  const geometry = object.geometry, flags = object as Drawable & Flags;
  stream.int(flags.isPoints ? KIND.points : flags.isSprite ? KIND.sprite : KIND.mesh);
  const position = geometry.attributes.position as Positions | undefined;
  const vertices = position?.count ?? 0;
  stream.int(vertices);
  if (position) for (let i = 0; i < vertices; i++) for (let c = 0; c < 3; c++) stream.float(component(position, i, c));
  const index = geometry.index;
  stream.int(index ? index.count : -1);
  if (index) for (let i = 0; i < index.count; i++) stream.int(index.getX(i));
  stream.int(geometry.drawRange.start);
  stream.int(Number.isFinite(geometry.drawRange.count) ? geometry.drawRange.count : -1);
  const instanced = flags.isInstancedMesh ? (object as unknown as THREE.InstancedMesh) : null;
  stream.int(instanced ? instanced.count : -1);
  if (instanced) for (let i = 0; i < instanced.count; i++) for (let c = 0; c < 16; c++) stream.float(instanced.instanceMatrix.getComponent(i, c));
  return { hash: stream.hash(), vertices, instances: instanced ? instanced.count : 0 };
}

/** An object's own local matrix, as the renderer would compose it now. */
function localMatrix(object: THREE.Object3D): THREE.Matrix4 {
  if (object.matrixAutoUpdate) object.updateMatrix();
  return object.matrix;
}

function matrixHash(matrix: THREE.Matrix4): string {
  const stream = wordStream();
  stream.int(KIND.matrix);
  for (const element of matrix.elements) stream.float(element);
  return stream.hash();
}

/** The hash of an object's matrix relative to root (rule 6). */
function placeOf(object: THREE.Object3D, root: THREE.Object3D): string {
  const matrix = new THREE.Matrix4();
  for (let o: THREE.Object3D | null = object; o && o !== root; o = o.parent) matrix.premultiply(localMatrix(o));
  return matrixHash(matrix);
}

/** A part's geometry at its place: the two hashes as one (rule 6). */
function placedHash(hash: string, place: string): string {
  const stream = wordStream();
  stream.int(KIND.placed);
  for (const hex of [hash, place]) for (let i = 0; i < hex.length; i += 8) stream.int(parseInt(hex.slice(i, i + 8), 16));
  return stream.hash();
}

/** The geometry fingerprint of everything under root: see the rules at the top of this file. */
export function geometryFingerprint(root: THREE.Object3D): GeometryFingerprint {
  const parts: FingerprintPart[] = [];
  const hosts: { hash: string; place: string }[] = [];
  const passes: { name: string; role: PassRole; hash: string; place: string }[] = [];
  root.traverse((object) => {
    const drawable = drawableOf(object);
    if (!drawable) return;
    const { hash, vertices, instances } = canonical(drawable);
    const role = passRole(object), place = placeOf(object, root);
    parts.push({ name: object.name, type: kindOf(object), role, hash, vertices, instances, place });
    if (role === 'host') hosts.push({ hash, place });
    else passes.push({ name: object.name, role, hash, place });
  });
  const hostHashes = new Set(hosts.map((host) => host.hash));
  const hostPlaces = new Set(hosts.map((host) => `${host.hash}@${host.place}`));
  return {
    hash: combine(KIND.geometry, hosts.map((host) => host.hash)),
    placement: combine(KIND.placement, hosts.map((host) => placedHash(host.hash, host.place))),
    frame: matrixHash(localMatrix(root)),
    parts,
    secondPasses: passes.map(({ name, role, hash, place }) => ({ name, role, hash, matchesHost: hostHashes.has(hash), inPlace: hostPlaces.has(`${hash}@${place}`) })),
  };
}

// ---------- materials, as three.js holds them ----------

/** One drawable's material and layer settings, read from the real three.js objects (one entry per material of a multi-material object). */
export interface MaterialFacts {
  /** The object's name. */
  name: string;
  /** The object's kind, as a fingerprint part names it (kindOf). */
  type: string;
  /** Beyond the contract: the material's three.js type (ShaderMaterial, LineBasicMaterial, LineMaterial ...). */
  material: string;
  role: PassRole;
  /** Drawn now: the object and every ancestor visible, and the material visible. */
  visible: boolean;
  side: 'front' | 'back' | 'double';
  /** 'normal', 'additive', 'none', 'subtractive', 'multiply' or 'custom'. */
  blending: string;
  transparent: boolean;
  /** The material's own opacity; a shader's alpha lives in its uniforms. */
  opacity: number;
  depthTest: boolean;
  depthWrite: boolean;
  renderOrder: number;
  /** The object is on the bloom layer, so the bloom source pass draws it. */
  onBloomLayer: boolean;
  /** The object draws only a part of itself into the bloom source (`userData.bloomSource`). */
  hasBloomSource: boolean;
  /** Lines only: the material's line width. A fat line's is in CSS pixels; a 1 px line draws 1 px whatever it says. */
  linewidth?: number;
}

const SIDE: Record<number, MaterialFacts['side']> = { [THREE.FrontSide]: 'front', [THREE.BackSide]: 'back', [THREE.DoubleSide]: 'double' };
const BLENDING: Record<number, string> = {
  [THREE.NoBlending]: 'none', [THREE.NormalBlending]: 'normal', [THREE.AdditiveBlending]: 'additive',
  [THREE.SubtractiveBlending]: 'subtractive', [THREE.MultiplyBlending]: 'multiply', [THREE.CustomBlending]: 'custom',
};

/** Every drawable under root with its material and layer settings, in traversal order. */
export function materialFacts(root: THREE.Object3D, bloomLayer: number): MaterialFacts[] {
  const out: MaterialFacts[] = [];
  root.traverse((object) => {
    const drawable = drawableOf(object);
    if (!drawable) return;
    let shown = true;
    for (let o: THREE.Object3D | null = object; o; o = o.parent) shown &&= o.visible;
    const isLine = !!(drawable as Flags).isLine || !!(drawable.geometry.attributes.instanceStart && drawable.geometry.attributes.instanceEnd);
    for (const material of [drawable.material ?? []].flat()) {
      const linewidth = (material as { linewidth?: unknown }).linewidth;
      out.push({
        name: object.name,
        type: kindOf(object),
        material: material.type,
        role: passRole(object),
        visible: shown && material.visible,
        side: SIDE[material.side] ?? 'front',
        blending: BLENDING[material.blending] ?? String(material.blending),
        transparent: material.transparent,
        opacity: material.opacity,
        depthTest: material.depthTest,
        depthWrite: material.depthWrite,
        renderOrder: object.renderOrder,
        onBloomLayer: object.layers.isEnabled(bloomLayer),
        hasBloomSource: typeof object.userData?.bloomSource === 'function',
        ...(isLine && typeof linewidth === 'number' ? { linewidth } : {}),
      });
    }
  });
  return out;
}

// ---------- luminance, as displayed ----------

export interface LuminanceStats {
  /** The brightest pixel. */
  max: number;
  /** The 99th percentile of the lit pixels (0 when none is lit): a peak that one stray pixel does not set. */
  p99: number;
  /** The mean of the lit pixels (0 when none is lit). */
  mean: number;
  /** The share of all pixels that are lit: luminance above 1/255. */
  coverage: number;
  width: number;
  height: number;
}

/** A pixel counts as lit above this luminance. */
export const LIT_ABOVE = 1 / 255;
/** Rec. 709 luminance weights, over linear RGB with the sRGB primaries. */
const REC709 = [0.2126, 0.7152, 0.0722] as const;

/** The sRGB encoding as three.js's output shader computes it (colorspace_fragment): linear light, 0 to 1, to the stored value, 0 to 1. */
export const srgbEncode = (v: number) => (v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 0.41666) - 0.055);
/** The sRGB decoding a display applies (IEC 61966-2-1): the stored value, 0 to 1, to linear light, 0 to 1. */
export const srgbDecode = (v: number) => (v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4));

let shownByte: Uint8Array | null = null;
const lightOfByte = Float64Array.from({ length: 256 }, (_, byte) => srgbDecode(byte / 255));

/** For every half-float code, the 8-bit value the canvas ends up holding for that linear value. */
function bytesShown(): Uint8Array {
  if (shownByte) return shownByte;
  shownByte = new Uint8Array(65536);
  for (let code = 0; code < 65536; code++) {
    const linear = THREE.DataUtils.fromHalfFloat(code);
    // the canvas keeps 0 to 1: a negative or NaN value shows black, anything above 1 shows full
    const kept = linear > 0 ? Math.min(linear, 1) : 0;
    shownByte[code] = Math.round(srgbEncode(kept) * 255);
  }
  return shownByte;
}

/**
 * The luminance of one offscreen render as the display shows it, composited over black.
 *
 * `pixels` is RGBA, four values a pixel, drawn into a buffer cleared to transparent black. Blending
 * leaves the colour in such a buffer multiplied by its alpha, and over black the colour seen is that
 * RGB itself, so alpha is never read. The panel reaches the display in one of two ways, and the type
 * of `pixels` says which one the render followed. How the sRGB encoding is handled, per channel:
 *
 *   Uint16Array, half floats in linear light: what the effect composer holds before its effects (the
 *   high tier). The scene is drawn, and blended, in the linear working space (linear sRGB primaries),
 *   and the composer's last pass encodes it for the canvas. So
 *     1. the linear value is clamped to 0 to 1, as the canvas clamps it;
 *     2. it is encoded with the sRGB curve three.js's output shader applies, and rounded to the 8-bit
 *        value the canvas stores: this is the display-referred value, the one a screenshot would hold;
 *     3. that byte is decoded with the display's sRGB curve back to linear light.
 *
 *   Uint8Array, bytes already sRGB-encoded: what the canvas holds when the scene is drawn straight
 *   to it (the low tier, or no approved effect). There each material's shader encodes its own output
 *   and the canvas blends the encoded values, so the bytes are the display-referred values as they
 *   stand, and only step 3 applies.
 *
 * A pixel's luminance is then 0.2126 R + 0.7152 G + 0.0722 B (Rec. 709) over those linear values:
 * relative luminance, 0 for black to 1 for the display's white. So every number is the luminance of
 * the colour as displayed, and none is an encoded value or an unclamped scene value.
 *
 * max is over all pixels; p99 and mean are over the lit pixels (luminance above 1/255), so a small
 * mark is not averaged with the empty frame round it; coverage is the lit share of all pixels.
 */
export function displayLuminance(pixels: Uint16Array | Uint8Array, width: number, height: number): LuminanceStats {
  const toByte = pixels instanceof Uint16Array ? bytesShown() : null;
  const light = (value: number) => lightOfByte[toByte ? toByte[value]! : value]!;
  const count = width * height;
  const lit = new Float64Array(count);
  let max = 0, sum = 0, n = 0;
  for (let i = 0, at = 0; i < count; i++, at += 4) {
    const y = REC709[0] * light(pixels[at]!) + REC709[1] * light(pixels[at + 1]!) + REC709[2] * light(pixels[at + 2]!);
    if (y > max) max = y;
    if (y > LIT_ABOVE) {
      lit[n++] = y;
      sum += y;
    }
  }
  const sorted = lit.subarray(0, n).sort();
  return {
    max,
    p99: n ? sorted[Math.min(n - 1, Math.floor(0.99 * n))]! : 0,
    mean: n ? sum / n : 0,
    coverage: count ? n / count : 0,
    width,
    height,
  };
}
