/**
 * Grey stand-ins: what the meta prototype draws for a 3D asset that is not approved. Each one is an
 * AssetHandle (src/contract.ts), placed by the layout maths, in a form just detailed enough to show
 * where the asset sits and which state it is in, and never in an unapproved look. Every stand-in's
 * group carries `userData.standIn = true` and `userData.tag = { text: '<code> stand-in', anchor }`,
 * which the page turns into a small grey tag.
 *
 * Pure three.js, no DOM. Colours only through the shared look (the `metaStandIn*` keys).
 *
 * Pick targets follow the convention a real factory should follow too: an object's id is in
 * `userData.id`, or, for an InstancedMesh, `userData.ids[instanceId]`.
 *
 * The live legend (ticket 16, legend-match.ts): the network stand-ins (plates, sigils, cartouches,
 * stars, needs, notes and the status overlays) draw a hovered entry's matches lit and larger, recede
 * the rest, and shrink what an isolated entry leaves out; each reports it through `userData.probe()`.
 */
import * as THREE from 'three';
import type { AssetHandle, AssetState, SharedLook, Theme } from '../contract.ts';
import { CENTRE_RADIUS_WORLD, hash, polar, RADII, S, type Vec3 } from '../layout/index.ts';
import { createMountPoint } from '../assets/l3-galaxy-centre/factory.ts';
import { legendLook, type LegendLook, type LegendReport } from '../legend-match.ts';
import type { MetaContext, Nodes } from './context.ts';
import { ignition, plateSettle } from '../effects/l9-reveal-sequence/timeline.ts';

/** The per-frame state the meta prototype passes: the contract's, plus the reveal's progress. */
export interface MetaState extends AssetState {
  /** The reveal (L9.3): 0 at load, 1 at rest. Absent means 1. */
  reveal?: number;
  /** True while the extended L9.3 reveal drives `reveal` (void, plates, stars from the centre outward). */
  revealSequence?: boolean;
}

export type StandIn = (ctx: MetaContext, look: SharedLook, theme: Theme, code: string) => AssetHandle;

const PLATE = 0.16;
const HIDDEN = new THREE.Matrix4().makeScale(0, 0, 0);

/** Owns what a stand-in makes: geometries, materials coloured by palette name, lights. */
class Kit {
  readonly group = new THREE.Group();
  private geos: THREE.BufferGeometry[] = [];
  private mats: { m: THREE.Material & { color: THREE.Color }; name: string }[] = [];
  private lights: { l: THREE.Light & { groundColor?: THREE.Color }; name: string; ground?: string }[] = [];
  private look: SharedLook;
  private theme: Theme;
  constructor(look: SharedLook, theme: Theme, code: string, anchor: Vec3) {
    this.look = look;
    this.theme = theme;
    this.group.name = `stand-in ${code}`;
    this.group.userData = { standIn: true, code, tag: { text: `${code} stand-in`, anchor } };
  }
  geo<G extends THREE.BufferGeometry>(g: G): G { this.geos.push(g); return g; }
  mat<M extends THREE.Material & { color: THREE.Color }>(m: M, name: string): M {
    m.color.copy(this.look.colour(this.theme, name));
    this.mats.push({ m, name });
    return m;
  }
  basic(name: string, opacity = 1, extra: THREE.MeshBasicMaterialParameters = {}) {
    return this.mat(new THREE.MeshBasicMaterial({ transparent: opacity < 1, opacity, depthWrite: opacity >= 1, ...extra }), name);
  }
  line(name: string, opacity = 1) {
    return this.mat(new THREE.LineBasicMaterial({ transparent: opacity < 1, opacity, depthWrite: false }), name);
  }
  light<L extends THREE.Light & { groundColor?: THREE.Color }>(l: L, name: string, ground?: string): L {
    this.lights.push({ l, name, ground });
    this.paintLight(l, name, ground);
    return l;
  }
  colour(name: string) { return this.look.colour(this.theme, name); }
  private paintLight(l: THREE.Light & { groundColor?: THREE.Color }, name: string, ground?: string) {
    l.color.copy(this.look.colour(this.theme, name));
    if (ground && l.groundColor) l.groundColor.copy(this.look.colour(this.theme, ground));
  }
  setTheme(theme: Theme) {
    this.theme = theme;
    this.mats.forEach(({ m, name }) => m.color.copy(this.look.colour(theme, name)));
    this.lights.forEach(({ l, name, ground }) => this.paintLight(l, name, ground));
  }
  dispose() {
    this.group.clear();
    this.geos.forEach((g) => g.dispose());
    this.mats.forEach(({ m }) => m.dispose());
    this.lights.forEach(({ l }) => l.dispose());
  }
  handle(update: (dt: number, state: MetaState) => void = () => {}, pick?: THREE.Object3D[], onTheme?: () => void): AssetHandle {
    return {
      group: this.group,
      update: (dt: number, state: AssetState) => update(dt, state as MetaState),
      setTheme: (theme: Theme) => { this.setTheme(theme); onTheme?.(); },
      ...(pick ? { pick } : {}),
      dispose: () => this.dispose(),
    };
  }
}

// ---------- geometry helpers ----------

/** A flat circle of radius r (layout units) at height y, as line points. */
function circle(r: number, y: number, n = 160): THREE.Vector3[] {
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= n; i++) pts.push(new THREE.Vector3(...polar((i / n) * Math.PI * 2, r, y)));
  return pts;
}

/** A flat annular sector, as a shape in the (x, -z) plane, ready to be rotated onto y. */
function annulus(r0: number, r1: number, a0: number, a1: number): THREE.Shape {
  const s = new THREE.Shape(), n = Math.max(6, Math.ceil((a1 - a0) / 0.03));
  const pt = (r: number, a: number): [number, number] => [r * S * Math.sin(a), r * S * Math.cos(a)];
  s.moveTo(...pt(r1, a0));
  for (let i = 1; i <= n; i++) s.lineTo(...pt(r1, a0 + ((a1 - a0) * i) / n));
  for (let i = n; i >= 0; i--) s.lineTo(...pt(r0, a0 + ((a1 - a0) * i) / n));
  s.closePath();
  return s;
}

/** Points of an arc rising between two world points, kept outside the reserved centre. */
export function arcPoints(a: Vec3, b: Vec3, steps = 14): THREE.Vector3[] {
  const pa = new THREE.Vector3(...a), pb = new THREE.Vector3(...b);
  const d = pa.distanceTo(pb), mid = pa.clone().add(pb).multiplyScalar(0.5);
  mid.y += 0.12 + d * 0.22;
  const keep = CENTRE_RADIUS_WORLD + 0.05;
  return new THREE.QuadraticBezierCurve3(pa, mid, pb).getPoints(steps).map((p) => {
    const planar = Math.hypot(p.x, p.z);
    if (planar >= keep) return p;
    if (planar < 1e-6) return new THREE.Vector3(keep, p.y, 0);
    return new THREE.Vector3((p.x / planar) * keep, p.y, (p.z / planar) * keep);
  });
}

function segments(list: THREE.Vector3[][]): number[] {
  const out: number[] = [];
  for (const pts of list) for (let i = 0; i < pts.length - 1; i++) out.push(pts[i]!.x, pts[i]!.y, pts[i]!.z, pts[i + 1]!.x, pts[i + 1]!.y, pts[i + 1]!.z);
  return out;
}

function setPositions(obj: THREE.LineSegments | THREE.Line, arr: number[]) {
  obj.geometry.setAttribute('position', new THREE.Float32BufferAttribute(arr, 3));
  obj.geometry.computeBoundingSphere();
}

/** A flat geometry lying on the plane (rotated from the xy plane onto xz). */
const flat = <G extends THREE.BufferGeometry>(g: G): G => { g.rotateX(-Math.PI / 2); return g; };

/** Two thin bars crossed at 45°: the retired stand-in. */
function crossGeometry(size: number): THREE.BufferGeometry {
  const a = new THREE.BoxGeometry(size, 0.006, 0.008).rotateY(Math.PI / 4);
  const b = new THREE.BoxGeometry(size, 0.006, 0.008).rotateY(-Math.PI / 4);
  const pos = [...a.attributes.position!.array, ...b.attributes.position!.array];
  const off = a.attributes.position!.count;
  const index = [...a.index!.array, ...[...b.index!.array].map((i) => i + off)];
  a.dispose(); b.dispose();
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(index);
  return g;
}

/** Seeded points on a sphere shell or in a slab: deterministic, so two loads agree. */
function seeded(n: number, place: (u: number, v: number, w: number) => Vec3): number[] {
  const out: number[] = [];
  for (let i = 0; i < n; i++) out.push(...place(hash(`u${i}`), hash(`v${i}`), hash(`w${i}`)));
  return out;
}

// ---------- the reveal (L9.3, carried over from the Jarvis prototype) ----------

/** How far a node has ignited: the original's angular sweep, or from the centre outward under the extended L9.3 reveal. */
function ignite(e: { a: number; r: number }, kind: 'tool' | 'need' | 'note', state: MetaState): number {
  return ignition({ reduced: false, reveal: revealOf(state), revealSequence: state.revealSequence }, e.a, e.r, kind === 'tool' ? 0.1 : 0.16);
}

// ---------- instanced markers at the data positions ----------

interface Marker { id: string; at: Vec3; scale: number; colour: string; turn?: number; legend?: LegendLook }

/** How a marker reads under the live legend: lit and larger, receded, or shrunk away. */
const LEGEND_MARK = { lit: { scale: 1.3, colour: 'metaStandInLit' }, 1: { scale: 0.75, colour: 'metaStandInDim' }, 2: { scale: 0.4, colour: 'metaStandInDim' } } as const;

/** The legend reading of a set of stand-in marks, as a probe reports it. */
function legendReport(list: { id: string; legend?: LegendLook }[]): LegendReport {
  const out: LegendReport = { lit: [], receded: [], isolated: [] };
  const seen = new Set<string>();
  for (const x of list) {
    if (!x.legend || seen.has(x.id)) continue;
    seen.add(x.id);
    if (x.legend.lit) out.lit.push(x.id);
    else if (x.legend.level === 1) out.receded.push(x.id);
    else if (x.legend.level === 2) out.isolated.push(x.id);
  }
  return out;
}
/** A network element as the legend sees it, from the meta context and the frame's nodes. */
const subjectOf = (ctx: MetaContext, nodes: Nodes, id: string, code: string) => ({ id, kind: ctx.kindOf(id), code, node: nodes[id] });

/** An InstancedMesh re-placed whenever the scene state changes: one instance per marker. */
function markers(kit: Kit, geometry: THREE.BufferGeometry, capacity: number, name: string, opacity = 1) {
  // white base: each instance's own grey (setColorAt) shows as it is
  const material = kit.basic('metaStandInLight', opacity, { side: THREE.DoubleSide });
  const mesh = new THREE.InstancedMesh(kit.geo(geometry), material, Math.max(1, capacity));
  mesh.name = name;
  mesh.count = 0;
  mesh.frustumCulled = false;
  mesh.userData.ids = [] as string[];
  kit.group.add(mesh);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  let last: Marker[] = [];
  const place = (list: Marker[]) => {
    last = list;
    mesh.count = list.length;
    mesh.userData.ids = list.map((x) => x.id);
    list.forEach((x, i) => {
      const lg = x.legend?.lit ? LEGEND_MARK.lit : x.legend?.level ? LEGEND_MARK[x.legend.level] : null;
      const scale = x.scale * (lg?.scale ?? 1);
      q.setFromAxisAngle(up, x.turn ?? 0);
      m.compose(p.set(...x.at), q, s.setScalar(scale));
      mesh.setMatrixAt(i, scale === 0 ? HIDDEN : m);
      mesh.setColorAt(i, kit.colour(lg?.colour ?? x.colour));
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
  };
  return { mesh, place, repaint: () => place(last), legend: () => legendReport(last) };
}

/** Calls `apply` only when the parts of the state it depends on change. */
function onChange(apply: (state: MetaState) => void, keys: (state: MetaState) => unknown[]) {
  let prev: unknown[] | null = null;
  return (_dt: number, state: MetaState) => {
    const next = keys(state);
    if (prev && next.length === prev.length && next.every((v, i) => v === prev![i])) return;
    prev = next;
    apply(state);
  };
}

const nodesOf = (state: MetaState): Nodes => (state.nodes ?? {}) as Nodes;
const revealOf = (state: MetaState) => state.reveal ?? 1;

// ---------- the stand-ins, by layer ----------

// L0: background, drawn behind the disc and not leaning with it.
const voidBackdrop: StandIn = (ctx, look, theme, code) => {
  const kit = new Kit(look, theme, code, [-5.2, 3.2, -7]);
  const sphere = new THREE.Mesh(kit.geo(new THREE.SphereGeometry(80, 24, 12)), kit.basic('metaStandInVoid', 0.16, { wireframe: true, side: THREE.BackSide }));
  sphere.name = 'void-backdrop stand-in';
  sphere.renderOrder = -1000;
  kit.group.add(sphere);
  return kit.handle();
};

const farStarfield: StandIn = (ctx, look, theme, code) => {
  const kit = new Kit(look, theme, code, [5.6, 3.6, -8]);
  const g = kit.geo(new THREE.BufferGeometry());
  g.setAttribute('position', new THREE.Float32BufferAttribute(seeded(400, (u, v) => {
    const th = u * Math.PI * 2, ph = Math.acos(2 * v - 1);
    return [60 * Math.sin(ph) * Math.cos(th), 60 * Math.cos(ph), 60 * Math.sin(ph) * Math.sin(th)];
  }), 3));
  const pts = new THREE.Points(g, kit.mat(new THREE.PointsMaterial({ size: 2, sizeAttenuation: false, transparent: true, opacity: 0.6, depthWrite: false }), 'metaStandInLine'));
  kit.group.add(pts);
  return kit.handle();
};

const nebulaVeils: StandIn = (ctx, look, theme, code) => {
  const kit = new Kit(look, theme, code, [-7, 4.5, -14]);
  for (const at of [[-9, 4, -20], [11, 2.5, -22]] as Vec3[]) {
    const veil = new THREE.Mesh(kit.geo(new THREE.PlaneGeometry(12, 6)), kit.basic('metaStandInVoid', 0.08, { side: THREE.DoubleSide }));
    veil.position.set(...at);
    veil.lookAt(0, 0, 0);
    kit.group.add(veil);
  }
  return kit.handle();
};

const shootingStar: StandIn = (ctx, look, theme, code) => {
  const kit = new Kit(look, theme, code, [9, 6, -24]);
  const line = new THREE.Line(kit.geo(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(6, 7, -25), new THREE.Vector3(11, 5.5, -25)])), kit.line('metaStandInLine', 0.7));
  kit.group.add(line);
  return kit.handle();
};

// L1: atmosphere.
const discDust: StandIn = (ctx, look, theme, code) => {
  const kit = new Kit(look, theme, code, polar(2.2, 300, 0.05));
  const g = kit.geo(new THREE.BufferGeometry());
  g.setAttribute('position', new THREE.Float32BufferAttribute(seeded(600, (u, v, w) => polar(u * Math.PI * 2, 90 + 350 * Math.sqrt(v), (w - 0.5) * 0.06)), 3));
  kit.group.add(new THREE.Points(g, kit.mat(new THREE.PointsMaterial({ size: 1.5, sizeAttenuation: false, transparent: true, opacity: 0.35, depthWrite: false }), 'metaStandInLine')));
  return kit.handle();
};

const galaxyFog: StandIn = (ctx, look, theme, code) => {
  const kit = new Kit(look, theme, code, polar(3.4, 380, 0.3));
  const material = kit.line('metaStandInLine', 0.22);
  for (const r of [150, 380]) kit.group.add(new THREE.Line(kit.geo(new THREE.BufferGeometry().setFromPoints(circle(r, 0.3))), material));
  return kit.handle();
};

const ambientGlow: StandIn = (ctx, look, theme, code) => {
  const marker = polar(-0.9, 560, 0.9);
  const kit = new Kit(look, theme, code, marker);
  kit.group.add(kit.light(new THREE.HemisphereLight(0, 0, 1.1), 'metaStandInLight', 'metaStandInGround'));
  const key = kit.light(new THREE.DirectionalLight(0, 0.7), 'metaStandInLight');
  key.position.set(-6, 9, -4);
  kit.group.add(key);
  const lamp = new THREE.Mesh(kit.geo(new THREE.OctahedronGeometry(0.12)), kit.basic('metaStandInLine', 1, { wireframe: true }));
  lamp.position.set(...marker);
  kit.group.add(lamp);
  return kit.handle();
};

const rimGlow: StandIn = (ctx, look, theme, code) => {
  const kit = new Kit(look, theme, code, polar(0.4, 450, 0));
  const ring = new THREE.Mesh(kit.geo(flat(new THREE.RingGeometry(4.46, 4.52, 160))), kit.basic('metaStandInLine', 0.35, { side: THREE.DoubleSide }));
  kit.group.add(ring);
  return kit.handle();
};

// L2: ground.
const tierPlate: StandIn = (ctx, look, theme, code) => {
  const kit = new Kit(look, theme, code, polar(ctx.wedges[1]!.mid, 330, 0));
  const side = kit.mat(new THREE.MeshStandardMaterial({ roughness: 0.6 }), 'metaStandInDim');
  const plates = ctx.wedges.map((w, i) => {
    const geo = kit.geo(new THREE.ExtrudeGeometry(annulus(RADII.plateInner, RADII.plateOuter, w.a0, w.a1), { depth: PLATE, bevelEnabled: false, curveSegments: 1 }));
    geo.rotateX(-Math.PI / 2);
    geo.translate(0, -PLATE, 0);
    const base = i % 2 ? 'metaStandIn' : 'metaStandInDim';
    const top = kit.mat(new THREE.MeshStandardMaterial({ roughness: 0.7 }), base);
    const mesh = new THREE.Mesh(geo, [top, side]);
    mesh.name = `plate ${w.id}`;
    mesh.userData = { id: w.id, anchor: polar(w.mid, RADII.tierAnchor, 0) };
    const edge = new THREE.Line(kit.geo(new THREE.BufferGeometry().setFromPoints([
      ...Array.from({ length: 33 }, (_, k) => new THREE.Vector3(...polar(w.a0 + ((w.a1 - w.a0) * k) / 32, RADII.plateOuter, 0.003))),
      ...Array.from({ length: 33 }, (_, k) => new THREE.Vector3(...polar(w.a1 - ((w.a1 - w.a0) * k) / 32, RADII.plateInner + 0.5, 0.003))),
      new THREE.Vector3(...polar(w.a0, RADII.plateOuter, 0.003)),
    ])), kit.line('metaStandInLit', 0.9));
    edge.visible = false;
    const group = new THREE.Group();
    group.name = `wedge ${w.id}`;
    group.add(mesh, edge);
    kit.group.add(group);
    return { w, i, base, top, edge, group, mesh };
  });
  let key = '';
  let read: { id: string; legend: LegendLook }[] = [];
  kit.group.userData.probe = () => ({ legend: legendReport(read) });
  const paint = (state: MetaState) => {
    read = [];
    plates.forEach((p) => {
      const legend = legendLook(state, { id: p.w.id, kind: p.w.notes ? null : 'tier', code });
      read.push({ id: p.w.id, legend });
      const on = state.focus === p.w.id, hover = state.hover === p.w.id || legend.lit;
      p.top.color.copy(kit.colour(p.base));
      if (on) p.top.color.copy(kit.colour('metaStandInLit'));
      else if (hover) p.top.color.lerp(kit.colour('metaStandInLit'), 0.5);
      else if (legend.level) p.top.color.multiplyScalar(legend.level === 2 ? 0.3 : 0.6);
      p.edge.visible = on;
      p.group.position.y = -0.5 * (1 - plateSettle({ reduced: false, reveal: revealOf(state), revealSequence: state.revealSequence }, p.i));
    });
  };
  let last: MetaState | null = null;
  return kit.handle((dt, state) => {
    const next = `${state.focus}|${state.hover}|${state.isolate}|${revealOf(state)}`;
    last = state;
    if (next !== key) { key = next; paint(state); }
  }, plates.filter((p) => !p.w.notes).map((p) => p.mesh), () => last && paint(last));
};

const meanderBorder: StandIn = (ctx, look, theme, code) => {
  const kit = new Kit(look, theme, code, polar(ctx.wedges[3]!.a0, 400, 0));
  const arr: number[] = [];
  for (const w of ctx.wedges) for (const a of [w.a0, w.a1]) arr.push(...polar(a, RADII.plateInner + 0.5, 0.004), ...polar(a, RADII.plateOuter, 0.004));
  const lines = new THREE.LineSegments(kit.geo(new THREE.BufferGeometry()), kit.line('metaStandInLine', 0.6));
  setPositions(lines, arr);
  kit.group.add(lines);
  return kit.handle();
};

const sigilRingStandIn: StandIn = (ctx, look, theme, code) => {
  const kit = new Kit(look, theme, code, ctx.sigils[2]!.zodiacAt.world);
  kit.group.add(new THREE.Line(kit.geo(new THREE.BufferGeometry().setFromPoints(circle(RADII.sigilRing, 0.002))), kit.line('metaStandInLine', 0.5)));
  const marks = markers(kit, new THREE.BoxGeometry(0.11, 0.004, 0.11), ctx.sigils.length * 2, 'sigils');
  const apply = (state: MetaState) => marks.place(ctx.sigils.flatMap((s) => {
    const lit = state.focus === s.tier || state.hover === s.tier ? 'metaStandInLit' : 'metaStandIn';
    const legend = legendLook(state, { id: s.tier, kind: 'tier', code });
    return [
      { id: s.tier, at: s.numeralAt.world, scale: 1, colour: lit, turn: -s.numeralAt.a, legend },
      { id: s.tier, at: s.zodiacAt.world, scale: 1, colour: lit, turn: -s.zodiacAt.a + Math.PI / 4, legend },
    ];
  }));
  kit.group.userData.probe = () => ({ legend: marks.legend() });
  return kit.handle(onChange(apply, (s) => [s.focus, s.hover, s.isolate]), [marks.mesh], marks.repaint);
};

// L3: rings and the centre.
const authorityRings: StandIn = (ctx, look, theme, code) => {
  const kit = new Kit(look, theme, code, polar(1.2, RADII.guideRings[1], 0));
  const material = kit.line('metaStandInLine', 0.45);
  for (const r of RADII.guideRings) kit.group.add(new THREE.Line(kit.geo(new THREE.BufferGeometry().setFromPoints(circle(r, 0.002))), material));
  return kit.handle();
};

const orbitHalos: StandIn = (ctx, look, theme, code) => {
  const kit = new Kit(look, theme, code, polar(0.9, RADII.halos[1], -0.06));
  const pts: THREE.Vector3[] = [];
  ([[RADII.halos[0], 360, 0], [RADII.halos[1], 150, -0.06]] as const).forEach(([r, n, y]) => { for (let i = 0; i < n; i++) pts.push(new THREE.Vector3(...polar((i / n) * Math.PI * 2, r, y))); });
  kit.group.add(new THREE.Points(kit.geo(new THREE.BufferGeometry().setFromPoints(pts)), kit.mat(new THREE.PointsMaterial({ size: 2, sizeAttenuation: false, transparent: true, opacity: 0.6, depthWrite: false }), 'metaStandInLine')));
  return kit.handle();
};

const centreBoundary: StandIn = (ctx, look, theme, code) => {
  const kit = new Kit(look, theme, code, polar(-2.4, 110, 0));
  kit.group.add(new THREE.Line(kit.geo(new THREE.BufferGeometry().setFromPoints(circle(RADII.plateInner + 0.5, 0.002, 96))), kit.line('metaStandInLine', 0.8)));
  return kit.handle();
};

/** L3.4: no geometry at all, only the empty, named mount point with its reserved radius. */
const galaxyCentre: StandIn = (ctx, look, theme, code) => {
  const kit = new Kit(look, theme, code, polar(2.4, 110, 0));
  kit.group.add(createMountPoint()); // the L3.4 asset's own mount point

  return kit.handle();
};

// L4: constellations at the rim.
const clusterCartouche: StandIn = (ctx, look, theme, code) => {
  const kit = new Kit(look, theme, code, ctx.cartouches[5]!.world);
  const tiles = markers(kit, new THREE.BoxGeometry(1, 0.004, 1), ctx.cartouches.length, 'cartouches');
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  const apply = (state: MetaState) => {
    const nodes = nodesOf(state);
    const looks = ctx.cartouches.map((c) => legendLook(state, subjectOf(ctx, nodes, c.id, code)));
    tiles.place(ctx.cartouches.map((c, i) => ({
      id: c.id, at: c.world, scale: 1, turn: -c.a, legend: looks[i],
      colour: state.focus === c.id || state.hover === c.id ? 'metaStandInLit' : nodes[c.id]?.status === 1 ? 'metaStandIn' : 'metaStandInDim',
    })));
    // the tiles are not square: stretch each to its slot (a legend reading scales the stretch)
    ctx.cartouches.forEach((c, i) => {
      const l = looks[i]!, k = l.lit ? LEGEND_MARK.lit.scale : l.level ? LEGEND_MARK[l.level].scale : 1;
      m.compose(new THREE.Vector3(...c.world), q.setFromAxisAngle(up, -c.a), new THREE.Vector3((c.a1 - c.a0) * c.r * S * k, 1, (c.r1 - c.r0) * S * k));
      tiles.mesh.setMatrixAt(i, m);
    });
    tiles.mesh.instanceMatrix.needsUpdate = true;
    tiles.mesh.computeBoundingSphere();
  };
  let last: MetaState | null = null;
  const update = onChange(apply, (s) => [s.nodes, s.focus, s.hover, s.isolate]);
  kit.group.userData.probe = () => ({ legend: tiles.legend() });
  return kit.handle((dt, s) => { last = s; update(dt, s); }, [tiles.mesh], () => last && apply(last));
};

const constellationArc: StandIn = (ctx, look, theme, code) => {
  const kit = new Kit(look, theme, code, polar(ctx.layout.arcs[20]!.a0, 392, 0));
  const lines = new THREE.LineSegments(kit.geo(new THREE.BufferGeometry()), kit.line('metaStandInLine', 0.3));
  setPositions(lines, segments(ctx.layout.arcs.map((arc) => Array.from({ length: 9 }, (_, k) => new THREE.Vector3(...polar(arc.a0 + 0.004 + ((arc.a1 - arc.a0 - 0.008) * k) / 8, 392, 0.003))))));
  kit.group.add(lines);
  return kit.handle();
};

// L5: kinds.
const toolStar: StandIn = (ctx, look, theme, code) => {
  const kit = new Kit(look, theme, code, ctx.worldOf(ctx.data.tools[40]!.id, ctx.sceneNodes('day1', 'dim', ''))!);
  const stars = markers(kit, new THREE.OctahedronGeometry(0.035), ctx.data.tools.length, 'tool stars');
  const apply = (state: MetaState) => {
    const nodes = nodesOf(state);
    stars.place(ctx.elements(nodes).filter((e) => e.kind === 'tool').map((e) => {
      const n = nodes[e.id], on = state.focus === e.id || state.hover === e.id;
      const size = (n?.status === 1 ? 1 : 0.65) * (on ? 1.5 : 1) * ignite(e, 'tool', state);
      const legend = n?.hidden ? undefined : legendLook(state, subjectOf(ctx, nodes, e.id, code));
      return { id: e.id, at: e.world, scale: n?.hidden ? 0 : size, legend, colour: on || n?.status === 1 ? 'metaStandInLit' : n?.status === 2 ? 'metaStandIn' : 'metaStandInDim' };
    }));
  };
  kit.group.userData.probe = () => ({ legend: stars.legend() });
  return kit.handle(onChange(apply, (s) => [s.nodes, s.focus, s.hover, s.isolate, revealOf(s)]), [stars.mesh], stars.repaint);
};

const needGlyph: StandIn = (ctx, look, theme, code) => {
  const kit = new Kit(look, theme, code, ctx.worldOf(ctx.data.needs[3]!.id, ctx.sceneNodes('day1', 'dim', ''))!);
  const geometry = new THREE.OctahedronGeometry(0.06);
  geometry.scale(1, 0.4, 1);
  const needs = markers(kit, geometry, ctx.data.needs.length, 'need glyphs');
  const apply = (state: MetaState) => {
    const nodes = nodesOf(state);
    needs.place(ctx.elements(nodes).filter((e) => e.kind === 'need').map((e) => {
      const on = state.focus === e.id || state.hover === e.id;
      return { id: e.id, at: e.world, scale: (on ? 1.4 : 1) * ignite(e, 'need', state), legend: legendLook(state, subjectOf(ctx, nodes, e.id, code)), colour: on || nodes[e.id]?.status === 1 ? 'metaStandInLit' : 'metaStandIn' };
    }));
  };
  kit.group.userData.probe = () => ({ legend: needs.legend() });
  return kit.handle(onChange(apply, (s) => [s.nodes, s.focus, s.hover, s.isolate, revealOf(s)]), [needs.mesh], needs.repaint);
};

/** L5.3 and L5.4 are legend icons that share the scene's L4.1 and L2.1: an empty, tagged group. */
const sharedIcon = (sharedWith: string, anchor: (ctx: MetaContext) => Vec3): StandIn => (ctx, look, theme, code) => {
  const kit = new Kit(look, theme, code, anchor(ctx));
  kit.group.userData.sharedWith = sharedWith;
  return kit.handle();
};

const freeNote: StandIn = (ctx, look, theme, code) => {
  const notesWedge = ctx.wedges.find((w) => w.notes)!;
  const kit = new Kit(look, theme, code, polar(notesWedge.mid, 300, 0));
  const notes = markers(kit, new THREE.TetrahedronGeometry(0.045), ctx.notes.length, 'free notes');
  const apply = (state: MetaState) => {
    const nodes = nodesOf(state);
    notes.place(ctx.elements(nodes).filter((e) => e.kind === 'note').map((e) => ({ id: e.id, at: e.world, scale: ignite(e, 'note', state), legend: legendLook(state, subjectOf(ctx, nodes, e.id, code)), colour: 'metaStandIn' })));
  };
  kit.group.userData.probe = () => ({ legend: notes.legend() });
  return kit.handle(onChange(apply, (s) => [s.nodes, s.hover, s.isolate, revealOf(s)]), [notes.mesh], notes.repaint);
};

// L6: status overlays, each its own instanced marker at the star it marks.
type Pred = (n: { status: number; live: number; hidden?: boolean }) => boolean;
const overlay = (geometry: () => THREE.BufferGeometry, pred: Pred, opts: { y?: (base: number) => number; colour?: string; turn?: number; opacity?: number; standing?: true } = {}): StandIn => (ctx, look, theme, code) => {
  const nodes0 = ctx.sceneNodes('mock', 'dim', '');
  // ticket 11: a liveness (opts.standing) is drawn only on standing tools, never on a triggered one
  const standingIds = new Set(ctx.data.tools.filter((t) => t.presence === 'standing').map((t) => t.id));
  const standing = (id: string) => !opts.standing || standingIds.has(id);
  const sample = ctx.data.tools.find((t) => standing(t.id) && pred(nodes0[t.id]!)) ?? ctx.data.tools[0]!;
  const kit = new Kit(look, theme, code, ctx.worldOf(sample.id, nodes0)!);
  const marks = markers(kit, geometry(), ctx.data.tools.length, `${code} markers`, opts.opacity ?? 1);
  const apply = (state: MetaState) => {
    const nodes = nodesOf(state);
    read = [];
    marks.place(ctx.elements(nodes).filter((e) => e.kind === 'tool' && standing(e.id) && nodes[e.id] && !nodes[e.id]!.hidden && pred(nodes[e.id]!)).flatMap((e) => {
      const legend = legendLook(state, subjectOf(ctx, nodes, e.id, code));
      read.push({ id: e.id, legend });
      if (legend.level === 2) return []; // isolated away: the mark goes with its faded star
      return [{ id: e.id, at: [e.world[0], opts.y ? opts.y(e.world[1]) : e.world[1], e.world[2]] as Vec3, scale: ignite(e, 'tool', state), colour: opts.colour ?? 'metaStandIn', turn: opts.turn ?? 0 }];
    }));
  };
  let read: { id: string; legend: LegendLook }[] = [];
  kit.group.userData.probe = () => ({ legend: legendReport(read) });
  return kit.handle(onChange(apply, (s) => [s.nodes, s.hover, s.isolate, revealOf(s)]), undefined, marks.repaint);
};

const raised: StandIn = (ctx, look, theme, code) => {
  const nodes0 = ctx.sceneNodes('mock', 'dim', '');
  const sample = ctx.data.tools.find((t) => nodes0[t.id]!.status === 1) ?? ctx.data.tools[0]!;
  const kit = new Kit(look, theme, code, ctx.worldOf(sample.id, nodes0)!);
  const stems = new THREE.LineSegments(kit.geo(new THREE.BufferGeometry()), kit.line('metaStandInLine', 0.6));
  kit.group.add(stems);
  let read: { id: string; legend: LegendLook }[] = [];
  kit.group.userData.probe = () => ({ legend: legendReport(read) });
  const apply = (state: MetaState) => {
    const nodes = nodesOf(state);
    const arr: number[] = [];
    read = [];
    ctx.elements(nodes).forEach((e) => {
      if (e.kind !== 'tool' || nodes[e.id]?.status !== 1 || nodes[e.id]!.hidden) return;
      const legend = legendLook(state, subjectOf(ctx, nodes, e.id, code));
      read.push({ id: e.id, legend });
      if (legend.level !== 2) arr.push(e.world[0], 0.004, e.world[2], e.world[0], e.world[1] - 0.03, e.world[2]); // isolated away: no stem
    });
    setPositions(stems, arr);
    stems.visible = revealOf(state) >= 0.5;
  };
  return kit.handle(onChange(apply, (s) => [s.nodes, s.hover, s.isolate, revealOf(s) >= 0.5]));
};

// L7: cross-references.
const lineSet = (kit: Kit, colour: string, opacity: number) => {
  const lines = new THREE.LineSegments(kit.geo(new THREE.BufferGeometry()), kit.line(colour, opacity));
  lines.frustumCulled = false;
  kit.group.add(lines);
  return lines;
};
const arcsOf = (ctx: MetaContext, nodes: Nodes, pairs: [string, string][]) =>
  segments(pairs.flatMap(([a, b]) => { const pa = ctx.worldOf(a, nodes), pb = ctx.worldOf(b, nodes); return pa && pb ? [arcPoints(pa, pb)] : []; }));

const serveArcs: StandIn = (ctx, look, theme, code) => {
  const nodes0 = ctx.sceneNodes('mock', 'dim', '');
  const first = ctx.serveEdges(nodes0)[0];
  const kit = new Kit(look, theme, code, first ? arcPoints(ctx.worldOf(first[0], nodes0)!, ctx.worldOf(first[1], nodes0)!)[7]!.toArray() as Vec3 : polar(0, 200, 0.3));
  const lines = lineSet(kit, 'metaStandInLine', 0.35);
  const apply = (state: MetaState) => {
    const nodes = nodesOf(state);
    setPositions(lines, arcsOf(ctx, nodes, ctx.serveEdges(nodes)));
    (lines.material as THREE.LineBasicMaterial).opacity = state.focus ? 0.12 : 0.35;
  };
  return kit.handle(onChange(apply, (s) => [s.nodes, !!s.focus]));
};

const focusBeams: StandIn = (ctx, look, theme, code) => {
  const kit = new Kit(look, theme, code, polar(-1.6, 250, 0.4));
  const one = lineSet(kit, 'metaStandInLit', 0.9), near = lineSet(kit, 'metaStandInLine', 0.4);
  one.name = 'one-hop beams';
  near.name = 'two-hop beams';
  const apply = (state: MetaState) => {
    const nodes = nodesOf(state), hood = ctx.neighbourhood(state.focus ?? '');
    setPositions(one, arcsOf(ctx, nodes, hood.one));
    setPositions(near, arcsOf(ctx, nodes, hood.near));
  };
  return kit.handle(onChange(apply, (s) => [s.nodes, s.focus]));
};

const constellationRibbons: StandIn = (ctx, look, theme, code) => {
  const clusterOf = (id: string) => ctx.data.tools.find((t) => t.id === id)?.cluster ?? ctx.data.needs.find((n) => n.id === id)?.cluster ?? (ctx.kindOf(id) === 'cluster' ? id : null);
  const count = new Map<string, number>();
  ctx.data.edges.forEach((e) => {
    const a = clusterOf(e.s), b = clusterOf(e.t);
    if (a && b && a !== b) { const k = [a, b].sort().join('|'); count.set(k, (count.get(k) ?? 0) + 1); }
  });
  const pairs = [...count.entries()].sort((x, y) => y[1] - x[1] || x[0].localeCompare(y[0])).slice(0, 24).map(([k]) => k.split('|') as [string, string]);
  const nodes0 = ctx.sceneNodes('day1', 'dim', '');
  const kit = new Kit(look, theme, code, pairs[0] ? arcPoints(ctx.worldOf(pairs[0][0], nodes0)!, ctx.worldOf(pairs[0][1], nodes0)!)[7]!.toArray() as Vec3 : polar(0, 300, 0.5));
  const lines = lineSet(kit, 'metaStandInLine', 0.18);
  setPositions(lines, arcsOf(ctx, nodes0, pairs));
  return kit.handle();
};

// L8: interaction overlays.
const pointer = (geometry: () => THREE.BufferGeometry, which: 'hover' | 'focus', colour: string, anchor: Vec3): StandIn => (ctx, look, theme, code) => {
  const kit = new Kit(look, theme, code, anchor);
  const mesh = new THREE.Mesh(kit.geo(geometry()), kit.basic(colour, 0.95, { side: THREE.DoubleSide, depthTest: false }));
  mesh.renderOrder = 10;
  mesh.visible = false;
  kit.group.add(mesh);
  const apply = (state: MetaState) => {
    const id = state[which] ?? null;
    const kind = id ? ctx.kindOf(id) : null;
    const at = id && kind && kind !== 'tier' && !(which === 'hover' && id === state.focus) ? ctx.worldOf(id, nodesOf(state)) : null;
    mesh.visible = !!at;
    if (at) mesh.position.set(...at);
  };
  return kit.handle(onChange(apply, (s) => [s.nodes, s.hover, s.focus]));
};

export const STAND_INS = {
  voidBackdrop, farStarfield, nebulaVeils, shootingStar,
  discDust, galaxyFog, ambientGlow, rimGlow,
  tierPlate, meanderBorder, sigilRing: sigilRingStandIn,
  authorityRings, orbitHalos, centreBoundary, galaxyCentre,
  clusterCartouche, constellationArc,
  toolStar, needGlyph,
  clusterIcon: sharedIcon('L4.1', (ctx) => ctx.cartouches[30]!.world),
  tierIcon: sharedIcon('L2.1', (ctx) => polar(ctx.wedges[5]!.mid, 330, 0)),
  freeNote,
  implemented: overlay(() => flat(new THREE.RingGeometry(0.05, 0.064, 16)), (n) => n.status === 1),
  raised,
  catalogued: overlay(() => flat(new THREE.PlaneGeometry(0.028, 0.028)), (n) => n.status === 0, { y: () => 0.003, colour: 'metaStandInDim' }),
  faint: overlay(() => flat(new THREE.RingGeometry(0.03, 0.036, 8)), (n) => n.status === 0, { y: () => 0.002, colour: 'metaStandInDim', opacity: 0.6 }),
  retired: overlay(() => crossGeometry(0.11), (n) => n.status === 2, { colour: 'metaStandInLine' }),
  inAttention: overlay(() => flat(new THREE.RingGeometry(0.07, 0.085, 4, 1, Math.PI / 4)), (n) => n.status === 1 && n.live === 3, { colour: 'metaStandInLit', standing: true }),
  active: overlay(() => new THREE.TorusGeometry(0.075, 0.006, 4, 24).rotateX(1.1), (n) => n.status === 1 && n.live === 1, { standing: true }),
  idle: overlay(() => flat(new THREE.RingGeometry(0.09, 0.1, 24)), (n) => n.status === 1 && n.live === 2, { opacity: 0.6, standing: true }),
  serveArcs, focusBeams, constellationRibbons,
  hoverReticle: pointer(() => flat(new THREE.RingGeometry(0.1, 0.118, 4, 1, Math.PI / 4)), 'hover', 'metaStandInLit', polar(-0.4, 470, 0.2)),
  focusHalo: pointer(() => flat(new THREE.RingGeometry(0.13, 0.15, 32)), 'focus', 'metaStandInLit', polar(-0.2, 520, 0.2)),
} satisfies Record<string, StandIn>;
