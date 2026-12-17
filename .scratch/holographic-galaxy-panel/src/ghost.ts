/**
 * Ghost mode: a free-flying camera for close-ups anywhere in the galaxy, with no orbit, distance or tilt
 * limits and no collisions.
 *
 *   G (or the panel's Ghost key)   enter / leave       #ghost=on   start in ghost mode once the reveal rests
 *   W A S D                        fly / strafe        Q E         down / up (world vertical)
 *   mouse (captured) or drag       look                arrows      look, without the mouse
 *   Shift                          4x faster           Alt         4x slower
 *   wheel                          flying speed        Esc         free the mouse, then a second Esc leaves
 *
 * The panel keeps running as it is: its tick still renders, and `ghostApply` (called from the effects
 * override just before each render) puts the ghost camera back over anything the orbit controls, a
 * focus flight or a reset did to the camera in that tick. Leaving restores the orbit camera as it was.
 * While ghost is on the canvas's own pointer and wheel input (orbit, picking, hover, lean) is withheld,
 * the page's keys that would move the camera (R, Esc) are taken, and the idle drift is held off.
 */
import * as THREE from 'three';
import type { Panel } from '@proto/meta/panel.ts';

const ghost = { on: false, pos: new THREE.Vector3(), yaw: 0, pitch: 0 };
const euler = new THREE.Euler(0, 0, 0, 'YXZ');

/** Puts the ghost camera in place before a render; does nothing when ghost mode is off. */
export function ghostApply(camera: THREE.Camera): void {
  if (!ghost.on) return;
  camera.position.copy(ghost.pos);
  camera.quaternion.setFromEuler(euler.set(ghost.pitch, ghost.yaw, 0, 'YXZ'));
  camera.updateMatrixWorld();
}

const LOOK = 0.0022; // radians per pixel of mouse movement
const TURN = 1.6; // radians per second on the arrow keys
const PITCH_MAX = Math.PI / 2 - 0.01;
const SPEED = { start: 2, min: 0.05, max: 40, step: 1.2 }; // world units per second
const KEYS = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyQ', 'KeyE', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ShiftLeft', 'ShiftRight', 'AltLeft', 'AltRight']);

export function installGhost(host: HTMLElement, panel: Panel): void {
  const { camera, controls, renderer } = panel.inner;
  const el = renderer.domElement;
  const invalidate = () => controls.dispatchEvent({ type: 'change' });
  const held = new Set<string>();
  const vel = new THREE.Vector3();
  let speed = SPEED.start;
  let saved: { pos: THREE.Vector3; quat: THREE.Quaternion; target: THREE.Vector3; near: number; update: typeof controls.update } | null = null;
  let frame = 0, last = 0, lastHold = 0;
  let drag: { x: number; y: number } | null = null;

  // ---------- the key and the help strip ----------
  const key = document.createElement('button');
  key.type = 'button';
  key.className = 'holo-ghost-key';
  key.title = 'Ghost mode: fly the camera anywhere (G)';
  key.textContent = 'Ghost · G';
  key.setAttribute('aria-pressed', 'false');
  key.addEventListener('click', () => set(!ghost.on, true));
  host.appendChild(key);
  const help = document.createElement('div');
  help.className = 'holo-ghost-help';
  help.setAttribute('aria-live', 'polite');
  host.appendChild(help);
  const locked = () => document.pointerLockElement === el;
  const paintHelp = () => {
    help.innerHTML = `<b>GHOST</b><span>W A S D fly</span><span>Q E down / up</span><span>Shift fast · Alt slow</span>`
      + `<span>wheel speed ×${(speed / SPEED.start).toFixed(2)}</span>`
      + `<span>${locked() ? 'mouse look · Esc frees the mouse' : 'click to capture the mouse · drag or arrows look · Esc leaves'}</span><span>G leaves</span>`;
  };

  function lock() {
    try { Promise.resolve(el.requestPointerLock()).catch(() => {}); } catch { /* no pointer lock: drag to look */ }
  }

  function set(on: boolean, gesture: boolean) {
    if (on === ghost.on) return;
    if (on) {
      saved = { pos: camera.position.clone(), quat: camera.quaternion.clone(), target: controls.target.clone(), near: camera.near, update: controls.update };
      euler.setFromQuaternion(camera.quaternion, 'YXZ');
      ghost.pos.copy(camera.position);
      ghost.yaw = euler.y;
      ghost.pitch = euler.x;
      ghost.on = true;
      vel.set(0, 0, 0);
      controls.enabled = false;
      controls.update = () => false; // the orbit would clamp the distance and turn the camera back to its target
      camera.near = 0.01; // close enough to look into a crystal
      camera.updateProjectionMatrix();
      if (gesture) lock();
      last = performance.now();
      frame = requestAnimationFrame(step);
    } else if (saved) {
      ghost.on = false;
      cancelAnimationFrame(frame);
      held.clear();
      drag = null;
      if (locked()) document.exitPointerLock();
      controls.update = saved.update;
      controls.enabled = true;
      camera.position.copy(saved.pos);
      camera.quaternion.copy(saved.quat);
      controls.target.copy(saved.target);
      camera.near = saved.near;
      camera.updateProjectionMatrix();
      controls.update();
      saved = null;
    }
    host.classList.toggle('holo-ghost', ghost.on);
    key.classList.toggle('on', ghost.on);
    key.setAttribute('aria-pressed', String(ghost.on));
    document.documentElement.dataset.ghost = ghost.on ? 'on' : 'off';
    paintHelp();
    invalidate();
  }

  const forward = new THREE.Vector3(), right = new THREE.Vector3(), wish = new THREE.Vector3();
  function step(now: number) {
    frame = requestAnimationFrame(step);
    const dt = Math.max(0, Math.min((now - last) / 1000, 0.1));
    last = now;
    let moved = false;
    const turnX = (held.has('ArrowLeft') ? 1 : 0) - (held.has('ArrowRight') ? 1 : 0);
    const turnY = (held.has('ArrowUp') ? 1 : 0) - (held.has('ArrowDown') ? 1 : 0);
    if (turnX || turnY) { look((-turnX * TURN * dt) / LOOK, (-turnY * TURN * dt) / LOOK); moved = true; }
    euler.set(ghost.pitch, ghost.yaw, 0, 'YXZ');
    forward.set(0, 0, -1).applyEuler(euler);
    right.set(Math.cos(ghost.yaw), 0, -Math.sin(ghost.yaw));
    wish.set(0, 0, 0);
    if (held.has('KeyW')) wish.add(forward);
    if (held.has('KeyS')) wish.sub(forward);
    if (held.has('KeyD')) wish.add(right);
    if (held.has('KeyA')) wish.sub(right);
    if (held.has('KeyE')) wish.y += 1;
    if (held.has('KeyQ')) wish.y -= 1;
    const boost = (held.has('ShiftLeft') || held.has('ShiftRight') ? 4 : 1) / (held.has('AltLeft') || held.has('AltRight') ? 4 : 1);
    if (wish.lengthSq() > 0) wish.normalize().multiplyScalar(speed * boost);
    vel.lerp(wish, 1 - Math.exp(-dt * 10)); // eases in and out instead of snapping
    if (vel.lengthSq() > 1e-8) { ghost.pos.addScaledVector(vel, dt); moved = true; } else vel.set(0, 0, 0);
    // the idle drift would turn the disc under a still ghost: tell the panel there was input now and then
    if (now - lastHold > 2000) { lastHold = now; window.dispatchEvent(new Event('wheel')); }
    if (moved) invalidate();
  }

  function look(dx: number, dy: number) {
    ghost.yaw -= dx * LOOK;
    ghost.pitch = Math.max(-PITCH_MAX, Math.min(PITCH_MAX, ghost.pitch - dy * LOOK));
    invalidate();
  }

  // ---------- input: the canvas's own handlers get nothing while ghost is on ----------
  const ours = (e: Event) => ghost.on && (e.target === el || locked());
  window.addEventListener('pointerdown', (e) => {
    if (!ours(e)) return;
    e.stopPropagation();
    if (!locked()) { drag = { x: e.clientX, y: e.clientY }; lock(); }
  }, true);
  window.addEventListener('pointermove', (e) => {
    if (!ghost.on) return;
    if (locked()) { e.stopPropagation(); look(e.movementX, e.movementY); return; }
    if (drag) { e.stopPropagation(); look(e.clientX - drag.x, e.clientY - drag.y); drag = { x: e.clientX, y: e.clientY }; return; }
    if (e.target === el) e.stopPropagation();
  }, true);
  window.addEventListener('pointerup', (e) => { if (!ghost.on) return; if (drag || ours(e)) e.stopPropagation(); drag = null; }, true);
  for (const type of ['click', 'dblclick', 'contextmenu'] as const) window.addEventListener(type, (e) => { if (ours(e)) { e.stopPropagation(); e.preventDefault(); } }, true);
  window.addEventListener('wheel', (e) => {
    if (!ours(e) || !(e instanceof WheelEvent)) return;
    e.stopPropagation();
    e.preventDefault();
    speed = Math.max(SPEED.min, Math.min(SPEED.max, speed * (e.deltaY < 0 ? SPEED.step : 1 / SPEED.step)));
    paintHelp();
  }, { capture: true, passive: false });
  window.addEventListener('keydown', (e) => {
    const typing = (e.target as Element | null)?.closest?.('input,textarea,select,[contenteditable]');
    if (typing || e.metaKey || e.ctrlKey) return;
    if (e.code === 'KeyG' && !e.altKey && !e.repeat) { e.preventDefault(); e.stopPropagation(); set(!ghost.on, true); return; }
    if (!ghost.on) return;
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); if (!locked()) set(false, true); return; }
    if (KEYS.has(e.code) || e.code === 'KeyR') { e.preventDefault(); e.stopPropagation(); held.add(e.code); }
  }, true);
  window.addEventListener('keyup', (e) => { if (ghost.on && held.delete(e.code)) e.stopPropagation(); }, true);
  window.addEventListener('blur', () => held.clear());
  document.addEventListener('pointerlockchange', () => { drag = null; paintHelp(); });

  // The capture hook: enters ghost mode and stands the camera at `from`, looking at `at` (world units).
  // `pyramids()` gives the tier pyramids' world centres and `crystals()` the cluster crystals' feet, to frame a close-up.
  (window as unknown as { holoGhost: unknown }).holoGhost = {
    place(from: THREE.Vector3Tuple, at: THREE.Vector3Tuple) {
      set(true, false);
      ghost.pos.set(...from);
      const d = new THREE.Vector3(...at).sub(ghost.pos).normalize();
      ghost.yaw = Math.atan2(-d.x, -d.z);
      ghost.pitch = Math.asin(THREE.MathUtils.clamp(d.y, -1, 1));
      invalidate();
    },
    pyramids(): THREE.Vector3Tuple[] {
      const group = panel.inner.scene.getObjectByName('tier-pyramids');
      return (group?.children ?? []).map((p) => p.getWorldPosition(new THREE.Vector3()).toArray());
    },
    /** Each cluster crystal's foot (world units), its id and whether it is lit, read from its pick proxy. */
    crystals(): { id: string; lit: boolean; at: THREE.Vector3Tuple }[] {
      const proxy = panel.inner.scene.getObjectByName('cluster-cartouches');
      if (!(proxy instanceof THREE.InstancedMesh)) return [];
      const ids = proxy.userData.ids as string[], lit = new Set(proxy.userData.lit as string[]), m = new THREE.Matrix4();
      return ids.map((id, i) => {
        proxy.getMatrixAt(i, m);
        const at = new THREE.Vector3().setFromMatrixPosition(m).applyMatrix4(proxy.matrixWorld);
        return { id, lit: lit.has(id), at: at.toArray() };
      });
    },
  };

  document.documentElement.dataset.ghost = 'off';
  if (new URLSearchParams(location.hash.slice(1)).get('ghost') === 'on') panel.whenAtRest(() => set(true, false));
}
