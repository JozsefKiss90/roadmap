/**
 * THROWAWAY (spec revision 2, stage S0): the drawings of the direction frame. Each replaces one
 * composition entry's drawing on the SAME map (the layout's radii, wedge angles and bands), in the
 * new language: black void over a far ground grid (D8), a dark translucent platform, segmented ice
 * rings, wedge spokes, a graduated tier dial with amber vector numerals, a flat rim band and bracket
 * arcs (D14). The gem keeps its factory and is re-balanced to obsidian (D7). Stars, needs, notes,
 * liveness, relations and targeting keep their real factories. Removed entries draw nothing (D2).
 *
 * Only the test-only fragment `#direction=s0` reaches this file. Nothing here is an asset version;
 * S2 onward rebuild these drawings properly inside their own factories.
 *
 * Since S1 (ticket 32) the helpers live in the kit (src/assets/kit/: ink, voxel, pixel, crystal,
 * particles; src/look/rng.ts and the crystal GLSL in src/look/glsl.ts) and the colours are the
 * palette's D6 roles, so the frame renders as it did with none of its own.
 */
import * as THREE from 'three';
import type { AssetHandle, SharedLook } from '../contract.ts';
import type { MetaContext } from '../meta/context.ts';
import { CENTRE_RADIUS, RADII, polar } from '../layout/index.ts';
import { arcProps, cartoucheProps } from '../assets/l4-cluster-cartouche/compose.ts';
import { SCENE_THEME } from '../look/levels.ts';
import { PALETTE } from '../look/palette.ts';
import { Ink, inkHandle } from '../assets/kit/ink.ts';
import { cubeEdges, voxels, type Voxel } from '../assets/kit/voxel.ts';
import { pixelCircle } from '../assets/kit/pixel.ts';
import { crystalHull, crystalPasses, crystalPoints, crystalSpecks } from '../assets/kit/crystal.ts';
import { pointSet, ringParticles } from '../assets/kit/particles.ts';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/** The direction frame's colours: the palette's D6 roles (ticket 32), in the scene theme. */
const C = PALETTE[SCENE_THEME];

type Drawing = (ctx: MetaContext, look: SharedLook) => AssetHandle;
const deg = THREE.MathUtils.degToRad;

/** The S0 handle of a set of inks and extra objects (the kit's inkHandle). */
const handleOf = inkHandle;

// ---------- L0.1: black void over the far ground grid (D8) ----------
const voidGround: Drawing = () => {
  const material = new THREE.ShaderMaterial({
    name: 'direction-s0:void-ground',
    side: THREE.BackSide, depthTest: false, depthWrite: false, toneMapped: false,
    uniforms: {
      uVoid: { value: new THREE.Color(C.spaceVoid) }, uFar: { value: new THREE.Color(C.spaceGridFar) }, uNear: { value: new THREE.Color(C.spaceGridNear) },
      uH: { value: 9 }, uCell: { value: 1.6 }, uNearT: { value: 12 }, uFarT: { value: 46 }, uAlpha: { value: 1 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorld;
      void main() { vWorld = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0); }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uVoid, uFar, uNear;
      uniform float uH, uCell, uNearT, uFarT, uAlpha;
      varying vec3 vWorld;
      void main() {
        vec3 d = normalize(vWorld - cameraPosition);
        vec3 c = uVoid;
        float t = (-uH - cameraPosition.y) / min(d.y, -1e-4);
        vec2 p = (cameraPosition.xz + d.xz * t) / uCell;
        vec2 w = fwidth(p);
        vec2 g = abs(fract(p - 0.5) - 0.5) / max(w, vec2(1e-5));
        float line = 1.0 - min(min(g.x, g.y), 1.0);
        float near = 1.0 - smoothstep(uNearT, uFarT, t);
        float dense = 1.0 - smoothstep(0.22, 0.45, max(w.x, w.y));   // the D10 floor: no moire
        float below = smoothstep(-0.02, -0.12, d.y);
        c += mix(uFar, uNear, near) * line * near * dense * below * uAlpha;
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(90, 64, 32), material);
  mesh.name = 'direction-s0:void';
  mesh.renderOrder = -1000;
  mesh.frustumCulled = false;
  const group = new THREE.Group();
  group.add(mesh);
  return { group, update() {}, dispose() { mesh.geometry.dispose(); material.dispose(); } };
};

// ---------- L1.3: the platform, a dark translucent plane with a faint map grid ----------
const platform: Drawing = (ctx) => {
  const geometry = new THREE.RingGeometry(0.7, 5.1, 256, 1).rotateX(-Math.PI / 2);
  const material = new THREE.MeshBasicMaterial({ color: new THREE.Color(C.platformFace), transparent: true, opacity: 0.74, depthWrite: false, toneMapped: false });
  const face = new THREE.Mesh(geometry, material);
  face.position.y = -0.24;
  face.renderOrder = -10;
  face.name = 'direction-s0:platform';
  const grid = new Ink(C.structureDim);
  for (const r of RADII.guideRings) grid.arc(r, 0, Math.PI * 2, -0.235, 1, 0.1);
  return handleOf('direction-s0:platform', [grid], [face], () => { geometry.dispose(); material.dispose(); });
};

// ---------- L3.1: the authority rings as bands of flat violet voxel tiles, more rows nearer the centre ----------
const rings: Drawing = (ctx) => {
  const rows: [number, number, number][] = [[160, 3, 1], [280, 2, 0.8], [360, 1, 0.62]]; // r, tile rows, strength
  const size = 0.05, pitch = 0.066, list: Voxel[] = [];
  const gaps = ctx.wedges.map((w) => w.a0);
  for (const [r, n, strength] of rows) {
    for (let row = 0; row < n; row += 1) {
      const rr = r * 0.01 + (row - (n - 1) / 2) * pitch;
      const count = Math.floor((Math.PI * 2 * rr) / pitch), step = (Math.PI * 2) / count;
      for (let k = 0; k < count; k += 1) {
        const a = (k + 0.5) * step;
        if (gaps.some((g) => Math.abs(Math.atan2(Math.sin(a - g), Math.cos(a - g))) * rr < pitch * 0.9)) continue; // the spokes pass through
        const [x, , z] = polar(a, rr * 100, 0);
        list.push({ at: [x, size * 0.15 + 0.002, z], size: size * (0.7 + 0.3 * strength), colour: row === Math.floor(n / 2) ? C.authorityCore : C.authorityEdge, yaw: -a, yScale: 0.3 });
      }
    }
  }
  const tiles = voxels('direction-s0:authority-tiles', list, 0.9);
  return handleOf('direction-s0:rings', [], [tiles.mesh], tiles.dispose);
};

// ---------- L3.3: the centre boundary ----------
const centre: Drawing = () => {
  const dim = new Ink(C.structureDim);
  dim.arc(CENTRE_RADIUS, 0, Math.PI * 2, 0.002, 1, 0.55);
  for (let k = 0; k < 4; k += 1) dim.radial(deg(45 + 90 * k), CENTRE_RADIUS - 8, CENTRE_RADIUS + 8, 0.002, 1, 0.6);
  return handleOf('direction-s0:centre', [dim]);
};

// ---------- L4.2: bracket arcs round each cluster's band ----------
const brackets: Drawing = (ctx) => {
  const ice = new Ink(C.tileHot, 0.8);
  for (const b of arcProps(ctx).bands) {
    ice.arc(b.r0, b.a0, b.a1, 0.003, 1, 0.26);
    ice.arc(b.r1, b.a0, b.a1, 0.003, 1, 0.26);
    for (const a of [b.a0, b.a1]) {
      ice.radial(a, b.r0, Math.min(b.r0 + 8, b.r1), 0.003, 1, 0.42);
      ice.radial(a, Math.max(b.r1 - 8, b.r0), b.r1, 0.003, 1, 0.42);
    }
  }
  return handleOf('direction-s0:brackets', [ice]);
};

// ---------- L4.1: holographic obsidian crystals, vertical, two-pass translucent ----------
const crystals: Drawing = (ctx) => {
  const { lit } = cartoucheProps(ctx);
  const litSet = new Set(lit);
  const group = new THREE.Group();
  group.name = 'direction-s0:crystals';
  const edgesLit = new Ink(C.crystalEdge, 0.9), edgesDim = new Ink(C.crystalEdgeUnlit), pads = new Ink(C.crystalEdge);
  const parts: Record<'lit' | 'dim', THREE.BufferGeometry[]> = { lit: [], dim: [] };
  const nodes: number[] = [], specks: number[] = [];
  for (const c of ctx.cartouches) {
    const on = litSet.has(c.id), h = on ? 0.52 : 0.34, w = on ? 0.095 : 0.065;
    const pts = crystalPoints(c.id, h, w);
    const g = crystalHull(pts);
    const [x, , z] = c.world, y = 0.03;
    g.translate(x, y, z);
    parts[on ? 'lit' : 'dim'].push(g.clone().deleteAttribute('normal').deleteAttribute('uv'));
    const e = new THREE.EdgesGeometry(g, 1).getAttribute('position');
    for (let i = 0; i < e.count; i += 2) {
      (on ? edgesLit : edgesDim).seg([e.getX(i), e.getY(i), e.getZ(i)], [e.getX(i + 1), e.getY(i + 1), e.getZ(i + 1)], on ? 1.25 : 1, on ? 0.75 : 0.6, on ? 0.06 : 0.03);
    }
    if (on) {
      pts.forEach((p) => nodes.push(p.x + x, p.y + y, p.z + z));
      for (const [sx, sy, sz] of crystalSpecks(c.id, h, w)) specks.push(x + sx, y + sy, z + sz);
      // the projector pad under a lit crystal: two concentric rings on the floor
      for (const pr of [0.085, 0.12]) for (let k = 0; k < 32; k += 1) {
        const a0 = (k / 32) * Math.PI * 2, a1 = ((k + 1) / 32) * Math.PI * 2;
        pads.seg([x + Math.cos(a0) * pr, 0.004, z + Math.sin(a0) * pr], [x + Math.cos(a1) * pr, 0.004, z + Math.sin(a1) * pr], 1, pr < 0.1 ? 0.6 : 0.3);
      }
    }
    g.dispose();
  }
  const materials: THREE.Material[] = [], geometries: THREE.BufferGeometry[] = [];
  (['lit', 'dim'] as const).forEach((k) => {
    if (!parts[k].length) return;
    const geometry = mergeGeometries(parts[k]);
    parts[k].forEach((g) => g.dispose());
    geometries.push(geometry);
    const passes = crystalPasses(geometry, { name: `direction-s0:crystal:${k}`, interior: C.crystalInterior, tint: C.crystalTint, tintScale: k === 'lit' ? 1 : 0.55 });
    materials.push(...passes.materials);
    group.add(...passes.meshes);
  });
  const sets: { dispose(): void }[] = [];
  const dots = (positions: number[], colour: string, sizePx: number, opacity: number) => {
    const set = pointSet(positions, { colour, sizePx, opacity, renderOrder: 7 });
    sets.push(set);
    return set.points;
  };
  const inner = handleOf('direction-s0:crystal-lines', [edgesDim, edgesLit, pads]);
  group.add(inner.group, dots(specks, C.crystalSpeck, 1.5, 0.7), dots(nodes, C.crystalNode, 2, 0.85));
  return { group, update() {}, dispose() { inner.dispose(); sets.forEach((d) => d.dispose()); geometries.forEach((g) => g.dispose()); materials.forEach((m) => m.dispose()); } };
};

// ---------- L5.1 (and the states it carries): tools as voxels ----------
const toolVoxels: Drawing = (ctx) => {
  const els = ctx.elements(ctx.sceneNodes('mock', 'dim', '')).filter((e) => e.kind === 'tool');
  const lit: Voxel[] = [], dim: Voxel[] = [];
  for (const e of els) {
    const on = ctx.status(e.id, 'mock') === 'implemented';
    (on ? lit : dim).push({ at: e.world, size: on ? 0.075 : 0.026, colour: on ? C.voxelLit : C.voxelCatalogued, yaw: Math.atan2(e.world[0], e.world[2]) });
  }
  const edges = new Ink(C.voxelEdge, 1.2);
  lit.forEach((v) => cubeEdges(edges, v, 1.25, 0.95));
  const a = voxels('direction-s0:tools-lit', lit), b = voxels('direction-s0:tools-catalogued', dim, 0.85);
  return handleOf('direction-s0:tools', [edges], [b.mesh, a.mesh], () => { a.dispose(); b.dispose(); });
};

// ---------- L5.2: needs as wire octahedra ----------
const needWires: Drawing = (ctx) => {
  const ink = new Ink(C.needWire);
  for (const e of ctx.elements(ctx.sceneNodes('mock', 'dim', '')).filter((x) => x.kind === 'need')) {
    const [x, y, z] = e.world, s = 0.035;
    const top = [x, y + s * 1.4, z], bottom = [x, y - s * 1.4, z];
    const ring = [[x + s, y, z], [x, y, z + s], [x - s, y, z], [x, y, z - s]];
    ring.forEach((p, i) => { ink.seg(p, ring[(i + 1) % 4], 1, 0.9); ink.seg(p, top, 1, 0.9); ink.seg(p, bottom, 1, 0.9); });
  }
  return handleOf('direction-s0:needs', [ink]);
};

// ---------- L1.4 extra: each tier's implemented count as a Tetris-like stack of blocks at the rim ----------
const tierStacks: Drawing = (ctx) => {
  const tierOf = new Map(ctx.cartouches.map((c) => [c.id, c.tier]));
  const count = new Map<string, number>();
  for (const t of ctx.data.tools) if (ctx.status(t.id, 'mock') === 'implemented') {
    const tier = tierOf.get(t.cluster);
    if (tier) count.set(tier, (count.get(tier) ?? 0) + 1);
  }
  const size = 0.075, list: Voxel[] = [], edges = new Ink(C.voxelEdge, 1.1);
  for (const w of ctx.wedges.filter((x) => !x.notes)) {
    const n = count.get(w.id) ?? 0;
    for (let k = 0; k < n; k += 1) {
      const column = Math.floor(k / 6), row = k % 6;
      const a = w.mid + (column - 0.5) * (size * 1.08) / (RADII.halos[0] * 0.01 + 0.2);
      const [x, , z] = polar(a, RIM_STACK_R, 0);
      const v = { at: [x, size * (row + 0.5) * 1.04, z], size, colour: C.voxelLit, yaw: -a };
      list.push(v);
      cubeEdges(edges, v, 1, 0.55);
    }
  }
  const blocks = voxels('direction-s0:tier-stacks', list);
  return handleOf('direction-s0:tier-stacks', [edges], [blocks.mesh], blocks.dispose);
};
const RIM_STACK_R = RADII.halos[0] + 10;

// ---------- pixel-stepped outline: the centre ----------
const pixelOutlines: Drawing = () => {
  const ink = new Ink(C.pixelLine);
  pixelCircle(ink, CENTRE_RADIUS * 0.01 - 0.04, 0.06, 0.003, 1, 0.75);
  return handleOf('direction-s0:pixel-outlines', [ink]);
};

// ---------- L3.4: the centre as a translucent voxel ziggurat ----------
const centreCore: Drawing = () => {
  const s = 0.07, list: Voxel[] = [], edges = new Ink(C.crystalEdge, 1.2);
  [[5, 0], [3, 1], [1, 2]].forEach(([n, level]) => {
    for (let i = 0; i < n; i += 1) for (let j = 0; j < n; j += 1) {
      const v = { at: [(i - (n - 1) / 2) * s, s * (level + 0.5), (j - (n - 1) / 2) * s], size: s * 0.96, colour: C.crystalTint };
      list.push(v);
      cubeEdges(edges, v, 1, level === 2 ? 0.95 : 0.45);
    }
  });
  const blocks = voxels('direction-s0:centre-core', list, 0.55);
  return handleOf('direction-s0:centre-core', [edges], [blocks.mesh], blocks.dispose);
};


// ---------- L2.2 (pass 3): wedge spokes as runs of flat voxel tiles ----------
const tileSpokes: Drawing = (ctx) => {
  const list: Voxel[] = [];
  const step = 0.13, r0 = (CENTRE_RADIUS + 14) * 0.01, r1 = (RADII.plateOuter - 8) * 0.01;
  for (const w of ctx.wedges) {
    let k = 0;
    for (let r = r0; r <= r1; r += step, k += 1) {
      const hot = k % 5 === 0;
      const [x, , z] = polar(w.a0, r * 100, 0);
      list.push({ at: [x, 0.006, z], size: hot ? 0.04 : 0.028, colour: hot ? C.tileHot : C.tileBase, yaw: -w.a0, yScale: 0.3 }); // a flat tile
    }
  }
  const tiles = voxels('direction-s0:spoke-tiles', list);
  return handleOf('direction-s0:spokes', [], [tiles.mesh], tiles.dispose);
};

// ---------- L2.3 (pass 3): the dial as a block bar, one segment per tier, lit by its implemented share ----------
const blockDial: Drawing = (ctx) => {
  const tierOf = new Map(ctx.cartouches.map((c) => [c.id, c.tier]));
  const total = new Map<string, number>(), done = new Map<string, number>();
  for (const t of ctx.data.tools) {
    const tier = tierOf.get(t.cluster);
    if (!tier) continue;
    total.set(tier, (total.get(tier) ?? 0) + 1);
    if (ctx.status(t.id, 'mock') === 'implemented') done.set(tier, (done.get(tier) ?? 0) + 1);
  }
  const list: Voxel[] = [], edges = new Ink(C.tileHot, 1.1);
  const r = RADII.sigilRing, size = 0.05, pitch = (size * 1.35) / (r * 0.01);
  for (const w of ctx.wedges.filter((x) => !x.notes)) {
    const n = Math.floor((w.a1 - w.a0 - 2 * pitch) / pitch);
    const share = (done.get(w.id) ?? 0) / Math.max(1, total.get(w.id) ?? 1);
    const on = Math.max((done.get(w.id) ?? 0) > 0 ? 1 : 0, Math.round(n * Math.min(1, share * 6))); // ×6: the mock's shares are small
    for (let k = 0; k < n; k += 1) {
      const a = w.a0 + pitch * (k + 1.5), lit = k < on;
      const [x, , z] = polar(a, r, 0);
      const v = { at: [x, lit ? size * 0.35 : size * 0.15, z], size: lit ? size : size * 0.8, colour: lit ? C.voxelLit : C.barOff, yaw: -a };
      list.push(v);
      if (lit && k === on - 1) cubeEdges(edges, v, 1, 0.8);
    }
  }
  const blocks = voxels('direction-s0:dial-blocks', list);
  return handleOf('direction-s0:dial', [edges], [blocks.mesh], blocks.dispose);
};

// ---------- L1.4 + L3.2: the orbit halo, a ring of floating particles only ----------
const orbitHalo: Drawing = () => {
  const sets = ringParticles({ seed: 'orbit-halo', count: 1400, inner: RADII.halos[0] + 4, outer: RADII.halos[1] + 6, y: 0.03, jitterY: 0.02 });
  const made = [pointSet(sets.small, { colour: C.orbitSpeck, sizePx: 1.5, opacity: 0.45 }), pointSet(sets.mid, { colour: C.orbitSpeck, sizePx: 2.5, opacity: 0.7 }), pointSet(sets.big, { colour: C.orbitSpeck, sizePx: 4, opacity: 0.95 })];
  return handleOf('direction-s0:orbit-halo', [], made.map((m) => m.points), () => made.forEach((m) => m.dispose()));
};

/** Several drawings as one entry's handle. */
const together = (...drawings: Drawing[]): Drawing => (ctx, look) => {
  const handles = drawings.map((d) => d(ctx, look));
  const group = new THREE.Group();
  handles.forEach((h) => group.add(h.group));
  return { group, update() {}, dispose() { handles.forEach((h) => h.dispose()); } };
};

/** The direction's drawings by composition code; null draws nothing (owner: no relation threads). The D2 removals are out of the composition itself since S1. */
export const DIRECTION_S0: Readonly<Record<string, Drawing | null>> = {
  'L0.1': voidGround,
  'L0.4': null, // the signal packet is an event 20 to 40 s apart: not in a still
  'L1.3': together(platform, pixelOutlines),
  'L1.4': together(orbitHalo, tierStacks),
  'L2.2': tileSpokes,
  'L2.3': blockDial,
  'L3.1': rings,
  'L3.2': null, // the orbit halo (L1.4 in this frame) replaces both scan rings
  'L3.3': centre,
  'L3.4': centreCore,
  'L4.1': crystals,
  'L4.2': brackets,
  'L5.1': toolVoxels,
  'L5.2': needWires,
  'L7.1': null, // owner: no relation threads at rest (focus beams, L7.2, still show a focus's links)
};
