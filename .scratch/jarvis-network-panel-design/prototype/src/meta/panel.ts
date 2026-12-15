/**
 * The meta prototype's scene: vanilla three.js, no React. It composes the registry (compose.ts) into
 * the network panel and carries over the Jarvis prototype's galaxy behaviour (galaxy.js): orbit drag
 * and zoom limits, screen-space picking, tier hover, focus and camera flights, the reveal, the pointer
 * lean, the tier and notes labels clamped inside the panel, the focus label and the hover card.
 *
 * Every asset gets the same per-frame state (MetaState: the contract's AssetState plus `reveal`):
 * reduced, tier, hover (a node or tier id), focus (a node or tier id), isolate and nodes, encoded as
 * the existing galaxy module's sceneState().
 */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import type { SharedLook, Theme } from '../contract.ts';
import { insideCentre, polar, RADII, type Vec3 } from '../layout/index.ts';
import { look } from '../look/index.ts';
import { composeScene, type ComposedPart, type MetaState } from './compose.ts';
import { tierMarkers } from './tier-pyramids.ts';
import type { MetaContext, Nodes } from './context.ts';
import { createEffects, effectApproved, type Effects } from './effects.ts';
import { REVEAL_MS } from '../effects/l9-reveal-sequence/timeline.ts';
import { createDrift, DRIFT_DEG_PER_S, FLIGHT_MS, IDLE_MS, flightProgress, floatGroupOf, floatLift, orbitAt, type Orbit } from './motion.ts';

export interface PanelCallbacks {
  onFocus(id: string): void;
  labelOf(id: string): string;
  hoverHtml(id: string): string;
  labelHtml(id: string): string;
  theme: Theme;
  approve: readonly string[];
}

export interface Panel {
  update(next: { nodes: Nodes; focus: string }): void;
  setTheme(theme: Theme): void;
  /** L9.7: the theme the scene is painted in now: the page's light theme once L9.7 is on, else the look's scene theme. */
  sceneTheme(): Theme;
  reset(): void;
  /** Ticket 16: the live legend's hovered and isolated entries (legend-match.ts keys), passed to every asset as hover and isolate. */
  setLegend(selection: { hover: string | null; isolate: string | null }): void;
  /** Calls `done` once the load reveal has ended at rest (at once if it already has, or under reduced motion). */
  whenAtRest(done: () => void): void;
  /** Internals the read-only test hook measures. */
  inner: PanelInner;
}

export interface PanelInner {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  controls: OrbitControls;
  world: THREE.Group;
  parts: ComposedPart[];
  ctx: MetaContext;
  current(): { focus: string; hover: string | null; tierHover: string | null; nodes: Nodes; reveal: number; tweening: boolean; revealing: boolean; frames: number };
  pick(x: number, y: number): string | null;
  toScreen(world: Vec3, background?: boolean): [number, number, number];
  labels(): { id: string; el: HTMLElement }[];
  hoverCard: HTMLElement;
  tags(): { code: string; el: HTMLElement }[];
  /** The effect composer and the effects tier (ticket 17). */
  effects: Effects;
  /** The reveal, flights and idle drift as they run (ticket 18). */
  motion(): MotionReport;
}

/** What the panel's motion is doing (ticket 18): read-only, for the test hook. Times are performance.now() ms. */
export interface MotionReport {
  reveal: { sequence: boolean; ms: number; startedAt: number | null; restAt: number | null; revealing: boolean };
  flight: { approved: boolean; ms: number; tweening: boolean; flights: number };
  drift: { approved: boolean; on: boolean; idleMs: number; testDelay: boolean; degPerS: number; drifting: boolean; yaw: number; startsAt: number | null };
  /** L9.6: whether the legend's kinds float, and each floating part's lift from rest now (world units). */
  float: { approved: boolean; on: boolean; lifts: { code: string; group: string; lift: number }[] };
  /** L9.7: whether the scene may follow a light page theme, the theme it is painted in now, and the page's. */
  scene: { approved: boolean; theme: Theme; page: Theme };
}

const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
/** The rest camera (spec D1: frozen): distance and polar angle about the disc centre. Read by the hook for the rest-camera measures. */
export const HOME = { dist: 16.6, polar: 0.9 };

/** Whether this browser can give a WebGL context at all; asked before three.js tries (and logs). */
export function hasWebGL(): boolean {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}

export function createPanel(host: HTMLElement, ctx: MetaContext, cb: PanelCallbacks): Panel | null {
  if (!hasWebGL()) return null;
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, premultipliedAlpha: true, powerPreference: 'high-performance' });
  } catch {
    return null;
  }
  const dpr = Math.min(devicePixelRatio || 1, 2);
  renderer.setPixelRatio(dpr);
  renderer.setClearColor(0, 0); // the page shows through: its glow and scan lines
  renderer.toneMapping = THREE.NoToneMapping;
  host.appendChild(renderer.domElement);
  renderer.domElement.setAttribute('aria-hidden', 'true');

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 200);
  camera.position.setFromSphericalCoords(HOME.dist, HOME.polar, 0);
  const controls = new OrbitControls(camera, renderer.domElement);
  Object.assign(controls, { enableDamping: true, dampingFactor: 0.09, rotateSpeed: 0.55, zoomSpeed: 0.7, enablePan: false,
    minDistance: 6, maxDistance: 21, minPolarAngle: 0.18, maxPolarAngle: 1.2 });

  const world = new THREE.Group();
  world.name = 'world';
  scene.add(world);

  // ---------- the composition: every 3D asset, real or stand-in ----------
  let theme = cb.theme;
  // L9.7 light-scene: once approved (or named by the override) the scene follows a light page theme and
  // paints the light palette; otherwise it keeps the look's scene theme in both (spec D11, owner decision O5).
  // The parts and the effects are handed this look, so what reads look.sceneTheme later reads the live one.
  const lightScene = effectApproved('L9.7', cb.approve);
  const sceneThemeOf = (page: Theme): Theme => (lightScene ? page : look.sceneTheme);
  const sceneLook: SharedLook = { ...look, sceneTheme: sceneThemeOf(theme) };
  const parts = composeScene(ctx, sceneLook, { theme, approve: cb.approve });
  for (const part of parts) (part.background ? scene : world).add(part.handle.group);
  const animated = parts.some((p) => p.mode === 'real' && p.record.animated);
  const pickables = parts.flatMap((p) => p.handle.pick ?? []);
  const markers = tierMarkers(ctx);

  // ---------- HTML overlay: tier labels, focus label, hover card, stand-in tags ----------
  const tagLayer = document.createElement('div');
  tagLayer.className = 'si-tags';
  tagLayer.setAttribute('aria-hidden', 'true');
  host.appendChild(tagLayer);
  const overlay = document.createElement('div');
  overlay.className = 'g-labels';
  host.appendChild(overlay);
  const labels = ctx.wedges.map((w) => {
    const b = document.createElement('button');
    b.className = 'g-label g-late';
    b.type = 'button';
    b.innerHTML = cb.labelHtml(w.id);
    b.dataset.wedge = w.id;
    if (w.notes) { b.disabled = true; b.style.cursor = 'default'; } else b.dataset.focus = w.id;
    b.addEventListener('pointerenter', () => setTierHover(w.notes ? null : w.id));
    b.addEventListener('pointerleave', () => setTierHover(null));
    b.addEventListener('focus', () => setTierHover(w.notes ? null : w.id));
    b.addEventListener('blur', () => setTierHover(null));
    overlay.appendChild(b);
    const name = b.querySelector('.nm');
    const full = ctx.data.tiers.find(t => t.id === w.id)?.label;
    return { id: w.id, el: b as HTMLElement, name, full, short: name?.textContent,
      p: polar(w.mid, w.notes ? RADII.notesLabel : RADII.tierLabel, 0), w: 0 };
  });
  const focusLabel = document.createElement('div');
  focusLabel.className = 'g-focus';
  overlay.appendChild(focusLabel);
  const tags = parts.filter((p) => p.handle.group.userData.standIn).map((p) => {
    const el = document.createElement('span');
    el.className = 'si-tag';
    el.textContent = p.handle.group.userData.tag.text;
    el.dataset.code = p.record.code;
    tagLayer.appendChild(el);
    return { code: p.record.code, el, anchor: p.handle.group.userData.tag.anchor as Vec3, background: p.background, w: 0 };
  });
  const hoverCard = document.createElement('div');
  hoverCard.className = 'g-hover hud';
  hoverCard.setAttribute('role', 'tooltip');
  host.appendChild(hoverCard);

  // ---------- state ----------
  let nodes: Nodes = {};
  let hoverId: string | null = null, tierHover: string | null = null, focusId = '';
  let first = true, frame = 0, frames = 0, revealT0 = -1, revealMs = 0, reveal = 0;
  let tween: { t0: number; dur: number; apply: (k: number) => void } | null = null;
  // ticket 18: L9.3 extends the reveal and L9.5 adds the idle drift once approved (or named by a test
  // build's override); until then the carried-over reveal runs and the disc never drifts. L9.4's
  // flights are the carried-over orbit tween either way.
  const motionOn = { reveal: effectApproved('L9.3', cb.approve), flight: effectApproved('L9.4', cb.approve), drift: effectApproved('L9.5', cb.approve), float: effectApproved('L9.6', cb.approve) };
  // L9.6: the legend's kinds float, each kind's parts together (motion.ts); every other part holds still
  const floaters = parts.flatMap((part) => { const group = floatGroupOf(part.record.code); return group ? [{ part, group, rest: part.handle.group.position.y }] : []; });
  // TEST ONLY: a test build (one with an approval override) takes `#idle-ms=<ms>` to shorten the drift's
  // 20 s wait, so a check need not sit through it; the shipped page never reads it.
  const testIdle = cb.approve.length ? Number(new URLSearchParams(location.hash.slice(1)).get('idle-ms')) : NaN;
  const drift = createDrift(Number.isFinite(testIdle) && testIdle > 0 ? { idleMs: testIdle } : {});
  let driftWake = 0, restAt: number | null = null, revealStart: number | null = null, flights = 0;
  const atRest: (() => void)[] = [];
  const lean = { x: 0, y: 0, tx: 0, ty: 0 };
  const clock = new THREE.Clock();
  const proj = new THREE.Vector3();

  const invalidate = () => { if (!frame) frame = requestAnimationFrame(tick); };
  const worldOf = (id: string) => ctx.worldOf(id, nodes);
  // the effects tier and the composer (ticket 17: effects.ts)
  const fx = createEffects({ renderer, scene, camera, look: sceneLook, approve: cb.approve });
  fx.onChange(invalidate);
  let asked = false; // the last frame asked for this one: the frame interval is measured only then
  let legend: { hover: string | null; isolate: string | null } = { hover: null, isolate: null }; // ticket 16
  const metaState = (): MetaState => ({ reduced: reduced(), tier: fx.tier, hover: legend.hover ?? hoverId ?? tierHover, focus: focusId || null, isolate: legend.isolate, nodes, reveal, revealSequence: motionOn.reveal });

  function update(next: { nodes: Nodes; focus: string }) {
    nodes = next.nodes;
    labels.forEach((l) => {
      const selected = next.focus === l.id;
      l.el.classList.toggle('on', selected);
      if (l.name && l.full && l.short && next.focus !== focusId) {
        l.name.textContent = selected ? l.full : l.short;
        l.w = 0;
      }
    });
    if (next.focus !== focusId || first) {
      focusId = next.focus;
      flyTo(focusId, first);
    }
    if (first) startReveal();
    first = false;
    invalidate();
  }

  // Flights tween the camera's orbit (radius, polar, azimuth) about a moving target, so the camera
  // swings round the disc instead of cutting through it. A node is approached; a tier turns the dial
  // until its wedge faces the camera. (galaxy.js flyTo; ticket 18: the orbit maths in motion.ts, and
  // aimed at where the idle drift has turned the disc.)
  function flyTo(id: string, instant: boolean) {
    const wedge = ctx.wedges.find((w) => w.id === id && !w.notes);
    const p = id && !wedge ? worldOf(id) : null;
    // the drift's turn now, not as last drawn: the input that asked for the flight has already stopped
    // the drift, a frame's turn past the drawn disc, and the disc settles there once the flight ends
    // (ticket 40: on a slow renderer that frame put the wedge 0.09° off)
    const yaw = driftLive() ? drift.yaw(performance.now()) : world.rotation.y;
    world.rotation.y = yaw;
    const off = new THREE.Spherical().setFromVector3(camera.position.clone().sub(controls.target));
    const from: Orbit = { radius: off.radius, phi: off.phi, theta: off.theta };
    let target = new THREE.Vector3(), to: Orbit = { radius: HOME.dist, phi: HOME.polar, theta: off.theta };
    if (wedge) to.theta = Math.atan2(Math.sin(wedge.mid), -Math.cos(wedge.mid)) + yaw;
    else if (p) { target = new THREE.Vector3(p[0] * 0.75, 0, p[2] * 0.75).applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw); to = { radius: Math.min(off.radius, 13), phi: Math.min(off.phi, 0.95), theta: off.theta }; }
    const fromT = controls.target.clone();
    const s = new THREE.Spherical();
    const apply = (k: number) => {
      const o = orbitAt(from, to, k);
      controls.target.lerpVectors(fromT, target, k);
      camera.position.setFromSpherical(s.set(o.radius, o.phi, o.theta)).add(controls.target);
    };
    if (instant || reduced()) { tween = null; apply(1); controls.update(); return; }
    flights += 1;
    drift.touch(performance.now()); // the disc holds still while the camera flies
    tween = { t0: performance.now(), dur: FLIGHT_MS, apply };
  }

  function startReveal() {
    if (reduced()) { reveal = 1; rested(performance.now()); return; }
    reveal = 0;
    revealT0 = -2; // armed: the clock starts once the first frame is drawn (its shaders compiled), so no part of it is lost
  }

  /** The reveal has ended at rest: the ready signal may follow, and the drift's quiet time starts. */
  function rested(now: number) {
    restAt = now;
    drift.touch(now);
    atRest.splice(0).forEach((done) => done());
  }

  /** Any input: the drift stops where it is and waits its full delay again. */
  function touched() {
    drift.touch(performance.now());
    if (driftWake) { clearTimeout(driftWake); driftWake = 0; }
    invalidate();
  }
  const driftLive = () => motionOn.drift && !reduced() && restAt !== null;

  function setTierHover(id: string | null) {
    if (tierHover === id) return;
    tierHover = id;
    labels.forEach((l) => l.el.classList.toggle('hot', l.id === id)); // ticket 15: the chip lifts with its tier
    invalidate();
  }

  // ---------- frame ----------
  function tick(now: number) {
    const started = performance.now();
    frame = 0;
    frames += 1;
    const dt = Math.min(clock.getDelta(), 0.1);
    let busy = controls.update();
    if (revealT0 === -2) busy = true;
    else if (revealT0 >= 0) {
      // the reveal's clock: wall time, but a long frame (a shader compiling) counts at most 100 ms, so no phase is skipped
      const at = performance.now();
      revealMs += Math.min(at - revealT0, 100);
      revealT0 = at;
      const t = revealMs / (motionOn.reveal ? REVEAL_MS.sequence : REVEAL_MS.carried);
      reveal = Math.min(1, Math.max(0, t));
      if (t >= 1) { revealT0 = -1; reveal = 1; rested(performance.now()); } else busy = true;
    }
    if (tween) {
      const k = flightProgress(now - tween.t0, tween.dur);
      tween.apply(k);
      if (k >= 1) { tween = null; drift.touch(performance.now()); } // a flight's end restarts the quiet time
      busy = true;
    }
    // L9.5: after the quiet time the disc turns slowly about its axis; until then, wake for it
    if (driftLive() && !tween) {
      const at = performance.now();
      world.rotation.y = drift.yaw(at);
      if (drift.drifting(at)) busy = true;
      else if (!driftWake) driftWake = window.setTimeout(() => { driftWake = 0; invalidate(); }, Math.max(0, drift.startsAt() - at) + 5);
    }
    if (motionOn.float && floaters.length) {
      const still = reduced(), at = performance.now() / 1000;
      for (const f of floaters) f.part.handle.group.position.y = f.rest + (still ? 0 : floatLift(f.group, at));
      if (!still) busy = true;
    }
    if (!reduced()) {
      lean.x += (lean.tx - lean.x) * 0.08;
      lean.y += (lean.ty - lean.y) * 0.08;
      world.rotation.x = lean.y * 0.03;
      world.rotation.z = -lean.x * 0.03;
      if (Math.abs(lean.tx - lean.x) + Math.abs(lean.ty - lean.y) > 0.0005) busy = true;
    }
    const state = metaState();
    for (const part of parts) { part.handle.update(dt, state); fx.received(part.record.code, state.tier); }
    // an asset mid-transient (the L8.1 snap, the L1.4 and L2.3 tier light settling) asks for frames through its handle's busy()
    if (parts.some((p) => p.handle.busy?.())) busy = true;
    fx.render(dt);
    if (revealT0 === -2) { revealT0 = revealStart = performance.now(); revealMs = 0; }
    placeOverlay();
    fx.sample(started, performance.now(), asked);
    asked = busy || (animated && !state.reduced);
    if (asked) invalidate();
  }

  function toScreen(v: Vec3, background = false): [number, number, number] {
    proj.set(...v);
    if (!background) { world.updateMatrixWorld(); proj.applyMatrix4(world.matrixWorld); }
    proj.project(camera);
    const w = renderer.domElement.clientWidth, h = renderer.domElement.clientHeight;
    return [((proj.x + 1) / 2) * w, ((1 - proj.y) / 2) * h, proj.z];
  }

  function placeOverlay() {
    // tier labels and tags stay whole inside the panel: clamp each to the edges
    const W = renderer.domElement.clientWidth, H = renderer.domElement.clientHeight;
    labels.forEach((l) => {
      const [x, y] = toScreen(l.p), half = (l.w ||= l.el.offsetWidth) / 2;
      const cx = Math.max(half + 6, Math.min(W - half - 6, x));
      const cy = Math.max(6, Math.min(H - 26, y - 10));
      l.el.style.transform = `translate(${(cx - half).toFixed(1)}px, ${cy.toFixed(1)}px)`;
    });
    tags.forEach((t) => {
      const [x, y] = toScreen(t.anchor, t.background), half = (t.w ||= t.el.offsetWidth) / 2;
      const cx = Math.max(half + 4, Math.min(W - half - 4, x)), cy = Math.max(4, Math.min(H - 18, y - 7));
      t.el.style.transform = `translate(${(cx - half).toFixed(1)}px, ${cy.toFixed(1)}px)`;
    });
    const fp = focusId && ctx.kindOf(focusId) && ctx.kindOf(focusId) !== 'tier' ? worldOf(focusId) : null;
    if (fp) {
      const [x, y] = toScreen(fp);
      focusLabel.textContent = cb.labelOf(focusId);
      const fw = focusLabel.offsetWidth;
      const fx = Math.min(W - fw - 6, x + 18);
      focusLabel.style.transform = `translate(${fx.toFixed(1)}px, ${(y - 12).toFixed(1)}px)`;
      focusLabel.classList.add('show');
    } else focusLabel.classList.remove('show');
  }

  // ---------- picking: screen-space nearest node (as galaxy.js), then the assets' pick targets ----------
  const ray = new THREE.Raycaster();
  function pick(cx: number, cy: number): string | null {
    let best: string | null = null, bd = 12 * 12;
    const consider = (id: string, at: Vec3, faint: boolean) => {
      if (insideCentre(at)) return;
      const [x, y] = toScreen(at);
      const dd = ((x - cx) ** 2 + (y - cy) ** 2) * (faint ? 1.8 : 1); // drawn marks win over faint stars
      if (dd < bd) { bd = dd; best = id; }
    };
    for (const e of ctx.elements(nodes)) {
      const n = nodes[e.id];
      if (n?.hidden) continue;
      consider(e.id, e.world, e.kind === 'tool' && (n?.status ?? 0) === 0);
    }
    for (const c of ctx.cartouches) consider(c.id, c.world, false);
    // Sample the projected spine so even a zoomed-in tip selects its tier.
    for (const marker of markers) {
      const [x, y, depth] = toScreen(marker.foot);
      if (depth < -1 || depth > 1) continue;
      const [tx, ty] = toScreen(marker.tip);
      const dx = tx - x, dy = ty - y;
      const t = Math.max(0, Math.min(1, ((cx - x) * dx + (cy - y) * dy) / (dx * dx + dy * dy || 1)));
      const dd = (cx - x - t * dx) ** 2 + (cy - y - t * dy) ** 2;
      if (dd < bd) { bd = dd; best = marker.id; }
    }
    if (best) return best;
    const el = renderer.domElement;
    ray.setFromCamera(new THREE.Vector2((cx / el.clientWidth) * 2 - 1, -((cy / el.clientHeight) * 2 - 1)), camera);
    for (const hit of ray.intersectObjects(pickables, false)) {
      if (insideCentre([hit.point.x, hit.point.y, hit.point.z])) continue;
      const data = hit.object.userData as { id?: string; ids?: string[] };
      const id = data.id ?? (hit.instanceId !== undefined ? data.ids?.[hit.instanceId] : undefined);
      if (id && ctx.kindOf(id)) return id;
    }
    return null;
  }

  const el = renderer.domElement;
  let down: { x: number; y: number } | null = null;
  el.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY }; el.classList.add('dragging'); hideHover(); });
  window.addEventListener('pointerup', (e) => {
    el.classList.remove('dragging');
    if (!down) return;
    const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y) > 4;
    down = null;
    if (moved || e.target !== el) return;
    const r = el.getBoundingClientRect();
    cb.onFocus(pick(e.clientX - r.left, e.clientY - r.top) || '');
  });
  el.addEventListener('pointermove', (e) => {
    const r = el.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    lean.tx = (x / r.width) * 2 - 1;
    lean.ty = (y / r.height) * 2 - 1;
    invalidate();
    if (down) return;
    const id = pick(x, y), isPoint = !!id && ctx.kindOf(id) !== 'tier';
    el.classList.toggle('pointing', !!id);
    hoverId = isPoint ? id : null;
    if (!isPoint) setTierHover(id); else setTierHover(null);
    if (isPoint) {
      hoverCard.innerHTML = cb.hoverHtml(id!);
      const hw = hoverCard.offsetWidth, hh = hoverCard.offsetHeight;
      const hx = x + 18 + hw > r.width ? x - 18 - hw : x + 18, hy = Math.max(8, Math.min(r.height - hh - 8, y - hh / 2));
      hoverCard.style.transform = `translate(${Math.max(8, hx)}px, ${hy}px)`;
      hoverCard.classList.add('show');
    } else hideHover();
  });
  el.addEventListener('pointerleave', () => { hideHover(); hoverId = null; setTierHover(null); lean.tx = 0; lean.ty = 0; invalidate(); });
  function hideHover() { hoverCard.classList.remove('show'); }
  controls.addEventListener('change', invalidate);
  // ticket 18: pointer, wheel and key input anywhere on the page stops the idle drift
  for (const type of ['pointerdown', 'pointermove', 'wheel', 'keydown'] as const) window.addEventListener(type, touched, { capture: true, passive: true });

  const ro = new ResizeObserver(() => {
    const w = host.clientWidth, h = host.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    fx.setSize(w, h);
    camera.aspect = w / h;
    // fit the disc: a narrow panel widens the field of view rather than cropping the rim
    camera.fov = w / h < 1.15 ? 30 * Math.pow(1.15 / (w / h), 0.75) : 30;
    labels.forEach((l) => (l.w = 0));
    tags.forEach((t) => (t.w = 0));
    camera.updateProjectionMatrix();
    invalidate();
  });
  ro.observe(host);

  return {
    update,
    setTheme(next: Theme) {
      if (next === theme) return;
      theme = next;
      // the page changed theme; the scene keeps the look's scene theme (spec D11, owner decision O5), unless L9.7 is on
      sceneLook.sceneTheme = sceneThemeOf(next);
      parts.forEach((p) => p.handle.setTheme?.(sceneLook.sceneTheme));
      fx.setSceneTheme(sceneLook.sceneTheme);
      invalidate();
    },
    sceneTheme: () => sceneLook.sceneTheme,
    reset() { flyTo('', false); invalidate(); },
    setLegend(selection) { legend = { ...selection }; invalidate(); },
    whenAtRest(done: () => void) { if (restAt !== null) done(); else atRest.push(done); },
    inner: {
      renderer, scene, camera, controls, world, parts, ctx, hoverCard, effects: fx,
      current: () => ({ focus: focusId, hover: hoverId, tierHover, nodes, reveal, tweening: !!tween, revealing: revealT0 !== -1, frames }),
      pick,
      toScreen,
      labels: () => labels.map((l) => ({ id: l.id, el: l.el })),
      tags: () => tags.map((t) => ({ code: t.code, el: t.el })),
      motion: () => {
        const now = performance.now();
        return {
          reveal: { sequence: motionOn.reveal, ms: motionOn.reveal ? REVEAL_MS.sequence : REVEAL_MS.carried, startedAt: revealStart, restAt, revealing: revealT0 !== -1 },
          flight: { approved: motionOn.flight, ms: FLIGHT_MS, tweening: !!tween, flights },
          drift: {
            approved: motionOn.drift, on: driftLive(), idleMs: drift.idleMs, testDelay: drift.idleMs !== IDLE_MS, degPerS: DRIFT_DEG_PER_S,
            drifting: driftLive() && !tween && drift.drifting(now), yaw: world.rotation.y, startsAt: driftLive() ? drift.startsAt() : null,
          },
          scene: { approved: lightScene, theme: sceneLook.sceneTheme, page: theme },
          float: {
            approved: motionOn.float, on: motionOn.float && !reduced() && floaters.length > 0,
            lifts: floaters.map((f) => ({ code: f.part.record.code, group: f.group, lift: f.part.handle.group.position.y - f.rest })),
          },
        };
      },
    },
  };
}
