/**
 * L8.2 focus-halo: the existing focus ring, restyled. A segmented ivory ring lying on the plane round
 * the focused star, need, note or cluster cartouche, with a neon Greek-key tick in every gap, turning
 * slowly about the focus. It follows the target: each frame it sits at the focus's world place, so it
 * stays on the focus while the camera flies. A tier focus has no halo (as the original's ring: a tier
 * is marked by its plate and label).
 *
 * Under reduced motion it does not turn. One draw call: ring and ticks are one mesh, coloured per
 * vertex from the shared look (`focusHalo` ivory, `focusHaloAccent` neon). Pure three.js, no DOM.
 * `group.userData.probe()` reports what it draws (read through `metaPanel.probe('L8.2')`).
 */
import * as THREE from 'three';
import type { AssetFactory, Theme } from '../../contract.ts';
import type { Vec3 } from '../../layout/index.ts';
import type { HoverReticleProps, TargetKind } from '../l8-hover-reticle/factory.ts';

export type FocusHaloProps = HoverReticleProps;

/** The halo's radius in world units, by the focused element's kind. Tiers get none. */
export const RADIUS: Record<Exclude<TargetKind, 'tier'>, number> = { tool: 0.17, need: 0.18, note: 0.17, cluster: 0.27 };
/** The slow turn, in radians a second (about 35 seconds a turn). */
export const TURN = 0.18;
const SEGMENTS = 8;
const GAP = THREE.MathUtils.degToRad(13);
const RING = { inner: 0.955, outer: 1.035 };
const KEY_WIDTH = 0.026;
const OPACITY: Record<Theme, number> = { dark: 0.92, light: 1 };

type Tone = 'ring' | 'accent';

/** The ring's arcs and the Greek-key ticks, flat on the plane, radius 1; each vertex tagged ring or accent. */
function haloGeometry(): { geometry: THREE.BufferGeometry; tones: Tone[] } {
  const pos: number[] = [], index: number[] = [], tones: Tone[] = [];
  const quad = (p: [number, number][], tone: Tone) => {
    const base = pos.length / 3;
    p.forEach(([x, z]) => { pos.push(x, 0, z); tones.push(tone); });
    index.push(base, base + 1, base + 2, base, base + 2, base + 3);
  };
  const at = (r: number, a: number): [number, number] => [r * Math.cos(a), r * Math.sin(a)];
  const step = (Math.PI * 2) / SEGMENTS;
  for (let s = 0; s < SEGMENTS; s++) {
    // an arc of the ring, between two gaps
    const a0 = s * step + GAP / 2, a1 = (s + 1) * step - GAP / 2, n = 10;
    for (let i = 0; i < n; i++) {
      const b0 = a0 + ((a1 - a0) * i) / n, b1 = a0 + ((a1 - a0) * (i + 1)) / n;
      quad([at(RING.inner, b0), at(RING.outer, b0), at(RING.outer, b1), at(RING.inner, b1)], 'ring');
    }
    // a Greek-key tick in the gap after it: out, along, back in, and a short hook
    const g = (s + 1) * step, u = (r: number, v: number): [number, number] => [r * Math.cos(g) - v * Math.sin(g), r * Math.sin(g) + v * Math.cos(g)];
    const path: [number, number][] = [[0.99, -0.03], [1.17, -0.03], [1.17, 0.06], [1.09, 0.06], [1.09, 0.015]];
    for (let i = 0; i < path.length - 1; i++) {
      const [r0, v0] = path[i]!, [r1, v1] = path[i + 1]!;
      const dr = r1 - r0, dv = v1 - v0, len = Math.hypot(dr, dv), w = KEY_WIDTH / 2;
      const nr = (-dv / len) * w, nv = (dr / len) * w, er = (dr / len) * w, ev = (dv / len) * w; // normal and end caps
      quad([u(r0 - er + nr, v0 - ev + nv), u(r1 + er + nr, v1 + ev + nv), u(r1 + er - nr, v1 + ev - nv), u(r0 - er - nr, v0 - ev - nv)], 'accent');
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(new Array(pos.length).fill(1), 3));
  geometry.setIndex(index);
  return { geometry, tones };
}

export const createFocusHalo: AssetFactory<FocusHaloProps> = (props, look) => {
  const { geometry, tones } = haloGeometry();
  const material = new THREE.MeshBasicMaterial({
    name: 'focus-halo', vertexColors: true, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, toneMapped: false,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'focus-halo:ring';
  mesh.renderOrder = 19;
  mesh.visible = false;
  mesh.layers.set(look.layers.base);
  const group = new THREE.Group();
  group.name = 'l8-focus-halo';
  group.add(mesh);

  let id: string | null = null, kind: string | null = null, angle = 0;

  const setTheme = (theme: Theme) => {
    const colour = geometry.getAttribute('color') as THREE.BufferAttribute;
    const ring = look.colour(theme, 'focusHalo'), accent = look.colour(theme, 'focusHaloAccent');
    tones.forEach((tone, i) => { const c = tone === 'ring' ? ring : accent; colour.setXYZ(i, c.r, c.g, c.b); });
    colour.needsUpdate = true;
    material.opacity = OPACITY[theme];
  };
  setTheme(props.theme);

  group.userData.probe = () => ({
    id, kind, visible: mesh.visible, angle,
    at: [mesh.position.x, mesh.position.y, mesh.position.z] as Vec3,
    radius: mesh.scale.x,
  });

  return {
    group,
    update(dt, state) {
      // the turn is a clock of its own: it keeps time while hidden, so a new focus picks it up mid-turn
      if (!state.reduced) {
        angle = (angle + dt * TURN) % (Math.PI * 2);
        mesh.rotation.y = angle;
      }
      const next = state.focus ?? null;
      const found = next ? props.locate(next, state.nodes) : null;
      const radius = found ? RADIUS[found.kind as keyof typeof RADIUS] : undefined;
      if (!found || radius === undefined) {
        id = null; kind = null;
        mesh.visible = false;
        return;
      }
      id = next; kind = found.kind;
      mesh.position.set(...found.at);
      mesh.scale.setScalar(radius);
      mesh.visible = true;
    },
    setTheme,
    dispose() {
      group.remove(mesh);
      geometry.dispose();
      material.dispose();
    },
  };
};
